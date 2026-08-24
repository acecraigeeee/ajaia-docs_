import { z } from "zod";

export const MAX_TITLE_LENGTH = 200;
export const MAX_CONTENT_BYTES = 1_000_000; // ~1 MB of HTML per document

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1).max(MAX_TITLE_LENGTH).optional(),
});

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1, "Give the document a name.").max(MAX_TITLE_LENGTH).optional(),
    contentHtml: z.string().max(MAX_CONTENT_BYTES, "This document is too large to save.").optional(),
  })
  .refine((v) => v.title !== undefined || v.contentHtml !== undefined, {
    message: "Nothing to update.",
  });

export const shareSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  role: z.enum(["editor", "viewer"]),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

/** Turns a ZodError into a single human-readable sentence for the UI. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "That request was not valid.";
}
