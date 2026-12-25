import { describe, expect, it } from "vitest";
import type { SystemEntry } from "../shared/systemDocs";
import {
  foundationLabel,
  foundationTitle,
  groupComponents,
  guideTitle,
  INTERNAL_GROUP,
  sortGuides,
  listFoundations,
  menuGroupOf,
  OTHER_GROUP,
  parseSystemPreviewPath,
  systemNavSections,
} from "../shared/systemMenu";

function entry(name: string, group = "", internal = false): SystemEntry {
  return { name, hasDoc: true, group, internal };
}

const COMPONENTS = [
  entry("Button"),
  entry("Input", "forms"),
  entry("Select", "forms"),
  entry("Table", "data"),
  entry("TableRow", "data", true),
  entry("MenuItem", "", true),
];

describe("groupComponents", () => {
  it("keeps top-level components ungrouped, groups folders and puts internal parts last", () => {
    expect(groupComponents(COMPONENTS)).toEqual({
      ungrouped: [entry("Button")],
      groups: [
        { label: "data", items: [entry("Table", "data")] },
        { label: "forms", items: [entry("Input", "forms"), entry("Select", "forms")] },
        { label: INTERNAL_GROUP, items: [entry("TableRow", "data", true), entry("MenuItem", "", true)] },
      ],
    });
  });

  it("orders groups and items by the components menu, with Other last", () => {
    const order = { groups: ["Forms", "Data"], items: ["Select", "Input", "Table"] };
    const components = [entry("Input", "Forms"), entry("Stray", OTHER_GROUP), entry("Table", "Data"), entry("Select", "Forms")];
    expect(groupComponents(components, order)).toEqual({
      ungrouped: [],
      groups: [
        { label: "Forms", items: [entry("Select", "Forms"), entry("Input", "Forms")] },
        { label: "Data", items: [entry("Table", "Data")] },
        { label: OTHER_GROUP, items: [entry("Stray", OTHER_GROUP)] },
      ],
    });
  });

  it("puts an internal part the menu lists into its group, next to its parent", () => {
    const order = { groups: ["Selection"], items: ["Dropdown", "DropdownOptions", "Radio"] };
    const components = [entry("Radio", "Selection"), entry("DropdownOptions", "Selection", true), entry("Dropdown", "Selection"), entry("Stray", OTHER_GROUP, true)];
    expect(groupComponents(components, order)).toEqual({
      ungrouped: [],
      groups: [
        { label: "Selection", items: [entry("Dropdown", "Selection"), entry("DropdownOptions", "Selection", true), entry("Radio", "Selection")] },
        { label: INTERNAL_GROUP, items: [entry("Stray", OTHER_GROUP, true)] },
      ],
    });
    expect(menuGroupOf(components, "DropdownOptions", order)).toBe("Selection");
    expect(menuGroupOf(components, "Stray", order)).toBe(INTERNAL_GROUP);
  });

  it("leaves a flat system flat", () => {
    expect(groupComponents([entry("Button"), entry("Card")])).toEqual({ ungrouped: [entry("Button"), entry("Card")], groups: [] });
  });
});

describe("menuGroupOf", () => {
  it("finds the group of the open component", () => {
    expect(menuGroupOf(COMPONENTS, "Select")).toBe("forms");
    expect(menuGroupOf(COMPONENTS, "TableRow")).toBe(INTERNAL_GROUP);
    expect(menuGroupOf(COMPONENTS, "Button")).toBe("");
    expect(menuGroupOf(COMPONENTS, "Missing")).toBe("");
  });
});

describe("listFoundations", () => {
  it("lists every page file alphabetically", () => {
    expect(listFoundations(["typography.vue", "colors.vue", "notes.md", "colors.md"])).toEqual([
      { slug: "colors", label: "Colors" },
      { slug: "typography", label: "Typography" },
    ]);
  });

  it("shows the pages the order lists first, in its order", () => {
    expect(listFoundations(["colors.vue", "icons.vue"], ["icons", "missing", "colors"])).toEqual([
      { slug: "icons", label: "Icons" },
      { slug: "colors", label: "Colors" },
    ]);
  });

  it("adds pages the order does not list after it, alphabetically", () => {
    expect(listFoundations(["spacing.vue", "colors.vue", "icons.vue"], ["colors"]).map((page) => page.slug))
      .toEqual(["colors", "icons", "spacing"]);
  });

  it("lists a page's subpages right after it", () => {
    expect(listFoundations(["colors.standalone.vue", "icons.vue", "colors.vue", "colors.status.vue", "colors.md"], ["colors", "icons"])).toEqual([
      { slug: "colors", label: "Colors" },
      { slug: "colors.standalone", label: "Standalone", parent: "colors" },
      { slug: "colors.status", label: "Status", parent: "colors" },
      { slug: "icons", label: "Icons" },
    ]);
  });

  it("titles a subpage with its page", () => {
    expect(foundationTitle("colors.status")).toBe("Colors / Status");
    expect(foundationTitle("text-styles")).toBe("Text styles");
  });

  it("has no pages of its own", () => {
    expect(listFoundations([])).toEqual([]);
  });

  it("labels a file name as words", () => {
    expect(foundationLabel("brand_palette")).toBe("Brand palette");
  });
});

describe("sortGuides", () => {
  const guide = (slug: string, title: string) => ({ slug, file: `system/${slug}.md`, title });

  it("puts RULES first, then the order, then the rest by title, each page followed by its subpages", () => {
    const guides = [
      guide("WRITING.labels", "Labels"),
      guide("VOICE", "Voice"),
      guide("WRITING", "Writing"),
      guide("WRITING.errors", "Errors"),
      guide("RULES", "Rules"),
      guide("ACCESSIBILITY", "Accessibility"),
    ];
    expect(sortGuides(guides, ["WRITING", "WRITING.errors"]).map((item) => [item.slug, item.parent])).toEqual([
      ["RULES", undefined],
      ["WRITING", undefined],
      ["WRITING.errors", "WRITING"],
      ["WRITING.labels", "WRITING"],
      ["ACCESSIBILITY", undefined],
      ["VOICE", undefined],
    ]);
  });
});

describe("guideTitle", () => {
  it("takes the first heading of any level", () => {
    expect(guideTitle("Intro\n\n## Voice and tone ##\n\n# Later\n", "VOICE.md")).toBe("Voice and tone");
  });

  it("falls back to the file name", () => {
    expect(guideTitle("No heading\n", "VOICE.md")).toBe("VOICE");
  });
});

describe("parseSystemPreviewPath", () => {
  it("reads a component's examples", () => {
    expect(parseSystemPreviewPath(["examples", "Button"])).toEqual({ kind: "examples", name: "Button" });
  });

  it("reads a foundation page", () => {
    expect(parseSystemPreviewPath(["foundations", "colors"])).toEqual({ kind: "foundation", slug: "colors" });
  });

  it("rejects anything else", () => {
    for (const segments of [[], ["Button"], ["examples"], ["guides", "RULES"]]) {
      expect(parseSystemPreviewPath(segments)).toBeNull();
    }
  });
});

describe("systemNavSections", () => {
  it("puts foundations and rules in their own sections", () => {
    expect(systemNavSections({
      foundations: [{ slug: "colors", label: "Colors" }, { slug: "colors.status", label: "Status", parent: "colors" }],
      guides: [{ slug: "RULES", file: "system/RULES.md", title: "Design system rules" }],
      components: [],
    })).toEqual([
      { label: "Foundations", items: [
        { label: "Colors", to: "/system/foundations/colors", expandable: "colors" },
        { label: "Status", to: "/system/foundations/colors.status", child: true, parent: "colors" },
      ] },
      { label: "Rules", items: [{ label: "Design system rules", to: "/system/guides/RULES" }] },
    ]);
  });

  it("keeps the sections when they are empty", () => {
    expect(systemNavSections({ foundations: [], guides: [], components: [] }).map((section) => section.items)).toEqual([[], []]);
  });
});
