import { describe, expect, it } from "vitest";
import { isSafeUrl, renderMarkdown } from "../shared/markdown";

describe("renderMarkdown", () => {
  it("renders headings, lists, tables and code", () => {
    const html = renderMarkdown("# Title\n\n- one\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n`code`");
    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain("<li>one</li>");
    expect(html).toContain("<table>");
    expect(html).toContain("<code>code</code>");
  });

  it("moves headings down by the offset, to h6 at most", () => {
    expect(renderMarkdown("# One\n\n##### Five", 2)).toContain("<h3>One</h3>");
    expect(renderMarkdown("##### Five", 2)).toContain("<h6>Five</h6>");
  });

  it("shows HTML written in the file as text", () => {
    const html = renderMarkdown("Hello <script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n<iframe src=\"https://example.com\"></iframe>");
    expect(html).not.toMatch(/<(script|img|iframe)/i);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("shows HTML as text after a tag in which marked leaves text as it is", () => {
    for (const tag of ["kbd", "code", "pre", "script", "KBD"]) {
      for (const source of [`x <${tag}><img/src=x onerror=alert(1)>`, `<${tag}>\n\n<img/src=x onerror=alert(1)>`, `x <${tag}>a <b/onclick=alert(1)>c</${tag}> <svg/onload=alert(1)>`]) {
        const html = renderMarkdown(source);
        expect(html, source).not.toMatch(/<(img|b|svg|kbd|code|pre|script)[\s/>]/i);
        expect(html, source).toContain("&lt;");
      }
    }
  });

  it("keeps text and entities as they were", () => {
    expect(renderMarkdown("a < b & c &amp; d &copy; \\<e> it's")).toBe("<p>a &lt; b &amp; c &amp; d &copy; &lt;e&gt; it&#39;s</p>\n");
    expect(renderMarkdown("- loose\n\n- list **bold**")).toContain("<p>list <strong>bold</strong></p>");
  });

  it("keeps ordinary links and images", () => {
    expect(renderMarkdown("[docs](https://example.com/a?b=1&c=2)")).toContain("<a href=\"https://example.com/a?b=1&amp;c=2\">docs</a>");
    expect(renderMarkdown("[log](../log.md#round)")).toContain("<a href=\"../log.md#round\">log</a>");
    expect(renderMarkdown("[mail](mailto:a@example.com)")).toContain("href=\"mailto:a@example.com\"");
    expect(renderMarkdown("![shot](./shot.png)")).toContain("<img src=\"./shot.png\" alt=\"shot\">");
  });

  it("drops a link that would run code and keeps its text", () => {
    for (const href of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "&#106;avascript:alert(1)", "javascript&colon;alert(1)", "java&Tab;script:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:x"]) {
      const html = renderMarkdown(`[click **me**](${href})`);
      expect(html, href).not.toContain("<a");
      expect(html, href).toContain("click <strong>me</strong>");
    }
    expect(renderMarkdown("![shot](javascript:alert(1))")).not.toContain("<img");
    expect(renderMarkdown("<javascript:alert(1)>")).not.toContain("<a");
  });
});

describe("isSafeUrl", () => {
  it("allows http, https, mailto and addresses without a scheme", () => {
    for (const url of ["https://example.com", "http://localhost:3000/system", "mailto:a@example.com", "/system/Button", "notes.md", "#top", "?q=a:b", "a/b:c"]) {
      expect(isSafeUrl(url), url).toBeTruthy();
    }
  });

  it("refuses other schemes, however they are disguised", () => {
    for (const url of ["javascript:alert(1)", " javascript:alert(1)", "java\tscript:alert(1)", "\u0001javascript:alert(1)", "&#x6A;avascript:alert(1)", "data:text/html,x", "file:///etc/passwd"]) {
      expect(isSafeUrl(url), url).toBeFalsy();
    }
  });
});
