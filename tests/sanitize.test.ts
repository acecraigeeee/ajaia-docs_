import { describe, expect, it } from "vitest";
import { htmlToPlainText, isEmptyDocument, sanitizeDocumentHtml } from "@/lib/sanitize";

describe("sanitizeDocumentHtml", () => {
  it("keeps the formatting the editor produces", () => {
    const html =
      "<h1>Plan</h1><p><strong>Bold</strong> <em>italic</em> <u>underline</u></p><ul><li>one</li></ul>";
    expect(sanitizeDocumentHtml(html)).toBe(html);
  });

  it("removes script tags and their contents", () => {
    const out = sanitizeDocumentHtml("<p>safe</p><script>alert('xss')</script>");
    expect(out).toBe("<p>safe</p>");
    expect(out).not.toContain("alert");
  });

  it("strips event handler attributes", () => {
    expect(sanitizeDocumentHtml('<p onclick="steal()">hi</p>')).toBe("<p>hi</p>");
  });

  it("drops javascript: links but keeps https ones", () => {
    expect(sanitizeDocumentHtml('<a href="javascript:alert(1)">x</a>')).toBe("<a>x</a>");
    expect(sanitizeDocumentHtml('<a href="https://folio.test">x</a>')).toBe(
      '<a href="https://folio.test">x</a>',
    );
  });

  it("normalises legacy tags onto the editor's schema", () => {
    expect(sanitizeDocumentHtml("<b>a</b><i>b</i><h6>c</h6>")).toBe(
      "<strong>a</strong><em>b</em><h3>c</h3>",
    );
  });

  it("unwraps unknown tags instead of losing the text", () => {
    expect(sanitizeDocumentHtml("<div><p>kept</p></div>")).toBe("<p>kept</p>");
  });
});

describe("plain text projection", () => {
  it("collapses markup into a preview string", () => {
    expect(htmlToPlainText("<h1>Title</h1><p>Body   text</p>")).toBe("Title Body text");
  });

  it("treats an empty editor document as empty", () => {
    expect(isEmptyDocument("<p></p>")).toBe(true);
    expect(isEmptyDocument("<p>x</p>")).toBe(false);
  });
});
