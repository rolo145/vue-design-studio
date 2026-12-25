import { Marked } from "marked";

// Markdown from the repository's files (notes, logs, guides, component docs) as HTML for the studio's pages.
// The files are text, not code: HTML written in one is shown as it was typed, and a link or image is kept only
// when its address cannot run a script. A studio page may write the files the agent later reads and acts on,
// so a note copied from elsewhere must not be able to run anything there.

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}

// Text between tags. An entity the author wrote (&amp;, &#39;) stays one.
function escapeText(text: string): string {
  return text.replace(/&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;").replaceAll("'", "&#39;");
}

// http, https, mailto, or an address without a scheme (a path, a query, an anchor).
export function isSafeUrl(url: string): boolean {
  // Browsers drop spaces and control characters from a scheme, and read entities in an attribute.
  const head = url.replace(/[\p{Cc}\s]/gu, "").split(/[/?#]/)[0] ?? "";
  if (head.includes("&")) {
    return false;
  }
  return !head.includes(":") || /^(https?|mailto):/i.test(head);
}

const markdown = new Marked({
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
    // After <pre>, <code>, <kbd> or <script> marked takes the text that follows as HTML already and writes it out as it is.
    // Here that tag was shown as text, so what follows is text too.
    text(token) {
      return "tokens" in token && token.tokens ? this.parser.parseInline(token.tokens) : escapeText(token.text);
    },
    link({ href, tokens }) {
      return isSafeUrl(href) ? false : this.parser.parseInline(tokens);
    },
    image({ href, text }) {
      return isSafeUrl(href) ? false : escapeHtml(text);
    },
  },
});

// headingOffset moves every heading down that many levels, for markdown placed under a heading of the page.
export function renderMarkdown(text: string, headingOffset = 0): string {
  const source = headingOffset ? text.replace(/^(#{1,6})(?= )/gm, (hashes) => "#".repeat(Math.min(6, hashes.length + headingOffset))) : text;
  return markdown.parse(source, { async: false });
}
