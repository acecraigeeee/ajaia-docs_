import sanitizeHtml from "sanitize-html";

/**
 * The document model is sanitised HTML. Every write path (editor autosave and
 * file import) funnels through this allow-list, so the database can never hold
 * markup the reader is not expected to render.
 */
const ALLOWED_TAGS = [
  "p", "br", "h1", "h2", "h3",
  "strong", "b", "em", "i", "u", "s",
  "ul", "ol", "li",
  "blockquote", "code", "pre", "a", "hr",
];

export function sanitizeDocumentHtml(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: { a: ["href", "title"] },
    allowedSchemes: ["http", "https", "mailto"],
    // Anything not on the list is dropped along with its contents when it is a
    // script-like container, otherwise only the tag itself is unwrapped.
    nonTextTags: ["style", "script", "textarea", "option", "noscript"],
    transformTags: {
      // Normalise legacy/self-closing variants onto the tags the editor uses.
      b: "strong",
      i: "em",
      h4: "h3",
      h5: "h3",
      h6: "h3",
    },
  }).trim();
}

/**
 * Plain-text projection, used for list previews and empty-document checks.
 *
 * Block boundaries become spaces first: stripping tags naively would turn
 * "<h1>Title</h1><p>Body</p>" into "TitleBody".
 */
export function htmlToPlainText(html: string): string {
  const spaced = html.replace(/<\/(p|h1|h2|h3|li|blockquote|pre|div)>|<br\s*\/?>/gi, " ");
  return sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
}

export function isEmptyDocument(html: string): boolean {
  return htmlToPlainText(html).length === 0;
}
