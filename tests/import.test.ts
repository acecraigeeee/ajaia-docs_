import { describe, expect, it } from "vitest";
import { convertUpload, ImportError, titleFromFilename } from "@/lib/import";

const upload = (filename: string, content: string | Buffer) => {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  return { filename, size: bytes.length, bytes };
};

describe("titleFromFilename", () => {
  it("uses the file stem as the document name", () => {
    expect(titleFromFilename("Q3 planning notes.docx")).toBe("Q3 planning notes");
    expect(titleFromFilename("/tmp/uploads/readme.MD")).toBe("readme");
  });

  it("falls back when there is no usable stem", () => {
    expect(titleFromFilename(".md")).toBe("Untitled document");
  });
});

describe("convertUpload", () => {
  it("converts markdown headings and lists", async () => {
    const result = await convertUpload(upload("notes.md", "# Title\n\n- one\n- two\n"));
    expect(result.title).toBe("notes");
    expect(result.html).toContain("<h1>Title</h1>");
    expect(result.html).toContain("<li>one</li>");
  });

  it("turns blank-line separated text into paragraphs", async () => {
    const result = await convertUpload(upload("plain.txt", "First para.\n\nSecond para."));
    expect(result.html).toBe("<p>First para.</p><p>Second para.</p>");
  });

  it("escapes HTML found inside a .txt file", async () => {
    const result = await convertUpload(upload("evil.txt", "<script>alert(1)</script>"));
    expect(result.html).not.toContain("<script>");
    expect(result.html).toContain("alert(1)");
  });

  it("sanitises markdown that embeds raw HTML", async () => {
    const result = await convertUpload(upload("evil.md", "Hello\n\n<img src=x onerror=alert(1)>"));
    expect(result.html).not.toContain("onerror");
    expect(result.html).not.toContain("<img");
  });

  it("rejects unsupported file types with a readable message", async () => {
    await expect(convertUpload(upload("sheet.xlsx", "junk"))).rejects.toThrow(ImportError);
    await expect(convertUpload(upload("sheet.xlsx", "junk"))).rejects.toThrow(/not supported/i);
  });

  it("rejects empty files", async () => {
    await expect(convertUpload(upload("empty.txt", ""))).rejects.toThrow(/empty/i);
  });

  it("rejects files over the size limit", async () => {
    const big = { filename: "big.md", size: 3 * 1024 * 1024, bytes: Buffer.from("#") };
    await expect(convertUpload(big)).rejects.toThrow(/limit is 2 MB/);
  });
});
