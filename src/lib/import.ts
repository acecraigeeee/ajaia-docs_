import { marked } from "marked";
import { sanitizeDocumentHtml } from "./sanitize";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".markdown", ".docx"] as const;

/** Thrown for user-fixable problems; API routes map this to a 400. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

export interface UploadInput {
  filename: string;
  size: number;
  bytes: Buffer;
}

export interface ImportedDocument {
  title: string;
  html: string;
}

export function extensionOf(filename: string): string {
  const i = filename.lastIndexOf(".");
  return i === -1 ? "" : filename.slice(i).toLowerCase();
}

/** "Q3 planning notes.docx" -> "Q3 planning notes" */
export function titleFromFilename(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? filename;
  const ext = extensionOf(base);
  const stem = (ext ? base.slice(0, -ext.length) : base).trim();
  return stem.length > 0 ? stem.slice(0, 120) : "Untitled document";
}

function plainTextToHtml(text: string): string {
  const paragraphs = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return "<p></p>";

  return paragraphs
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Converts an uploaded file into the app's document model (sanitised HTML).
 *
 * Supported: .txt, .md/.markdown, .docx. Anything else is rejected loudly
 * rather than silently imported as garbage text.
 */
export async function convertUpload(upload: UploadInput): Promise<ImportedDocument> {
  if (upload.size > MAX_UPLOAD_BYTES) {
    throw new ImportError(
      `That file is ${(upload.size / 1024 / 1024).toFixed(1)} MB. The limit is 2 MB.`,
    );
  }
  if (upload.size === 0) {
    throw new ImportError("That file is empty.");
  }

  const ext = extensionOf(upload.filename);
  let rawHtml: string;

  switch (ext) {
    case ".md":
    case ".markdown":
      rawHtml = await marked.parse(upload.bytes.toString("utf8"), { async: true });
      break;
    case ".txt":
      rawHtml = plainTextToHtml(upload.bytes.toString("utf8"));
      break;
    case ".docx": {
      // mammoth maps Word styles onto semantic HTML, which the sanitiser then
      // narrows to the tags this editor understands.
      const mammoth = await import("mammoth");
      const result = await mammoth.convertToHtml({ buffer: upload.bytes });
      rawHtml = result.value;
      break;
    }
    default:
      throw new ImportError(
        `${ext || "That file type"} is not supported. Upload a .txt, .md or .docx file.`,
      );
  }

  const html = sanitizeDocumentHtml(rawHtml);
  return {
    title: titleFromFilename(upload.filename),
    html: html.length > 0 ? html : "<p></p>",
  };
}
