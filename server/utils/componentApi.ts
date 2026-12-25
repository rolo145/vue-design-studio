import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { parse as parseScript } from "@babel/parser";
import type { ComponentApi, ComponentProp } from "../../shared/componentApi";
import { readComponentsMenu } from "./system";

// What a component declares, read from its file: props (defineProps with a type or an object, defaults from the
// destructuring or withDefaults, and the comment above each), events (defineEmits) and slots (<slot> in the template).
// The file is the truth, so the component page shows it as it is.

type Node = Record<string, unknown> & { type: string; start?: number; end?: number; leadingComments?: { value: string }[] };

function comment(node: Node): string {
  const text = node.leadingComments?.map((item) => item.value).join("\n") ?? "";
  return text.replace(/^\s*\*+\s?/gm, "").replace(/\s+/g, " ").trim();
}

function walk(node: unknown, visit: (node: Node) => void) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach((item) => walk(item, visit));
    return;
  }
  const typed = node as Node;
  if (typeof typed.type === "string") visit(typed);
  for (const [key, value] of Object.entries(typed)) {
    if (key !== "leadingComments" && key !== "trailingComments" && key !== "loc") walk(value, visit);
  }
}

function calleeName(node: Node): string {
  const callee = node.callee as Node | undefined;
  return callee?.type === "Identifier" ? String(callee.name) : "";
}

// The interfaces and type aliases of a TypeScript text, by name.
function typeDeclarations(code: string, into: Map<string, { node: Node; code: string }>) {
  const ast = parseScript(code, { sourceType: "module", plugins: ["typescript"], attachComment: true });
  walk(ast.program, (node) => {
    if ((node.type === "TSInterfaceDeclaration" || node.type === "TSTypeAliasDeclaration") && (node.id as Node)?.name) {
      into.set(String((node.id as Node).name), { node: (node.type === "TSInterfaceDeclaration" ? node.body : node.typeAnnotation) as Node, code });
    }
  });
  return ast;
}

// `file`: the component's own path, to follow its relative type imports (import type { DropdownProps } from "./dropdown").
export function readComponentApi(source: string, file = ""): Omit<ComponentApi, "name" | "file" | "tags"> {
  // The SFC's blocks: <script setup> and the outer <template> (the last </template> closes it).
  // An attribute may hold ">", as generic="T extends A<B>" does, so quoted values are skipped as a whole.
  const script = /<script\b(?:[^>"']|"[^"]*"|'[^']*')*\bsetup\b(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/script>/.exec(source)?.[1] ?? "";
  const text = (node: Node | undefined, code = script) => node && node.start !== undefined ? code.slice(node.start, node.end) : "";

  const props: ComponentProp[] = [];
  const events: { name: string; arguments: string; description: string }[] = [];
  const defaults = new Map<string, string>();
  const typeAliases = new Map<string, { node: Node; code: string }>();

  if (script) {
    const ast = typeDeclarations(script, typeAliases);

    // Types imported from the component's own files: read the file and its declarations.
    const imported = new Map<string, string>();
    walk(ast.program, (node) => {
      const from = String((node.source as Node)?.value ?? "");
      if (node.type !== "ImportDeclaration" || !from.startsWith(".") || !file) return;
      for (const specifier of (node.specifiers as Node[]) ?? []) {
        imported.set(String((specifier.local as Node)?.name), resolve(dirname(file), from));
      }
    });
    const lookUp = (name: string) => {
      if (!typeAliases.has(name) && imported.has(name)) {
        const base = imported.get(name) as string;
        const path = [base, `${base}.ts`, `${base}.d.ts`, join(base, "index.ts")].find((candidate) => existsSync(candidate) && candidate.endsWith(".ts"));
        if (path) typeDeclarations(readFileSync(path, "utf8"), typeAliases);
      }
      return typeAliases.get(name);
    };

    // A member and the text it comes from (the component, or a file its types are imported from).
    type Member = { node: Node; code: string };
    const typeMembers = (typeNode: Node | undefined, code = script): Member[] => {
      if (!typeNode) return [];
      if (typeNode.type === "TSTypeLiteral" || typeNode.type === "TSInterfaceBody") {
        return ((typeNode.members ?? typeNode.body) as Node[]).map((node) => ({ node, code }));
      }
      if (typeNode.type === "TSTypeReference") {
        const found = lookUp(String((typeNode.typeName as Node)?.name));
        return found ? typeMembers(found.node, found.code) : [];
      }
      if (typeNode.type === "TSIntersectionType") return (typeNode.types as Node[]).flatMap((item) => typeMembers(item, code));
      return [];
    };

    walk(ast.program, (node) => {
      // const { size = "md", … } = defineProps<…>()
      if (node.type === "VariableDeclarator" && (node.id as Node)?.type === "ObjectPattern" && (node.init as Node)?.type === "CallExpression" &&
        calleeName(node.init as Node) === "defineProps") {
        for (const property of ((node.id as Node).properties as Node[]) ?? []) {
          if (property.type === "ObjectProperty" && (property.value as Node)?.type === "AssignmentPattern") {
            defaults.set(String((property.key as Node).name), text((property.value as Node).right as Node));
          }
        }
      }
      if (node.type !== "CallExpression") return;
      const name = calleeName(node);

      if (name === "withDefaults") {
        const [, values] = node.arguments as Node[];
        for (const property of ((values as Node)?.properties as Node[]) ?? []) {
          defaults.set(String((property.key as Node)?.name ?? (property.key as Node)?.value), text(property.value as Node));
        }
      }

      if (name === "defineProps") {
        const typeParameter = ((node.typeParameters as Node)?.params as Node[] | undefined)?.[0];
        for (const { node: member, code } of typeMembers(typeParameter)) {
          if (member.type !== "TSPropertySignature") continue;
          props.push({
            name: String((member.key as Node).name ?? (member.key as Node).value),
            type: text((member.typeAnnotation as Node)?.typeAnnotation as Node, code),
            required: !member.optional,
            default: "",
            description: comment(member),
          });
        }
        const [runtime] = (node.arguments as Node[]) ?? [];
        if (runtime?.type === "ObjectExpression") {
          for (const property of runtime.properties as Node[]) {
            const options = property.value as Node;
            const option = (key: string) => (options.properties as Node[] | undefined)?.find((item) => (item.key as Node)?.name === key);
            props.push({
              name: String((property.key as Node).name ?? (property.key as Node).value),
              type: options.type === "ObjectExpression" ? text(option("type")?.value as Node) : text(options),
              required: text(option("required")?.value as Node) === "true",
              default: options.type === "ObjectExpression" ? text(option("default")?.value as Node) : "",
              description: comment(property),
            });
          }
        }
      }

      // const modelValue = defineModel<T>({ required: true }); defineModel<boolean>("open", { default: false })
      if (name === "defineModel") {
        const [first, second] = (node.arguments as Node[]) ?? [];
        const modelName = first?.type === "StringLiteral" ? String(first.value) : "modelValue";
        const options = (first?.type === "ObjectExpression" ? first : second) as Node | undefined;
        const option = (key: string) => (options?.properties as Node[] | undefined)?.find((item) => (item.key as Node)?.name === key);
        props.push({
          name: modelName,
          type: `${text(((node.typeParameters as Node)?.params as Node[] | undefined)?.[0])} (v-model${modelName === "modelValue" ? "" : `:${modelName}`})`.trim(),
          required: text(option("required")?.value as Node) === "true",
          default: text(option("default")?.value as Node),
          description: comment(node),
        });
      }

      if (name === "defineEmits") {
        const typeParameter = ((node.typeParameters as Node)?.params as Node[] | undefined)?.[0];
        for (const { node: member, code } of typeMembers(typeParameter)) {
          if (member.type === "TSPropertySignature") {
            events.push({ name: String((member.key as Node).name ?? (member.key as Node).value), arguments: text((member.typeAnnotation as Node)?.typeAnnotation as Node, code), description: comment(member) });
          } else if (member.type === "TSCallSignatureDeclaration") {
            const [first, ...rest] = member.parameters as Node[];
            const literal = (((first?.typeAnnotation as Node)?.typeAnnotation as Node)?.literal as Node)?.value;
            if (literal) events.push({ name: String(literal), arguments: rest.map((parameter) => text(parameter, code)).join(", "), description: comment(member) });
          }
        }
        const [runtime] = (node.arguments as Node[]) ?? [];
        if (runtime?.type === "ArrayExpression") {
          for (const element of runtime.elements as Node[]) events.push({ name: String(element.value), arguments: "", description: "" });
        }
      }
    });
  }

  for (const prop of props) prop.default = defaults.get(prop.name) ?? prop.default;

  const start = source.indexOf("<template");
  const template = start === -1 ? "" : source.slice(start, source.lastIndexOf("</template>"));
  const slots = [...new Set([...template.matchAll(/<slot\b([^>]*)>/g)]
    .map(([, attributes]) => /\bname="([^"]+)"/.exec(attributes ?? "")?.[1] ?? "default"))];

  return { props, events, slots };
}

export async function componentApi(root: string, name: string): Promise<ComponentApi | null> {
  const files = (await readdir(join(root, "system/components"), { recursive: true }).catch(() => []))
    .filter((file) => String(file).endsWith(".vue"));
  const file = files.find((item) => basename(String(item), ".vue") === name);
  if (!file) return null;
  const source = await readFile(join(root, "system/components", String(file)), "utf8");
  const tags = (await readComponentsMenu(root))?.tags?.[name] ?? [];
  return { name, file: `system/components/${String(file)}`, tags, ...readComponentApi(source, join(root, "system/components", String(file))) };
}
