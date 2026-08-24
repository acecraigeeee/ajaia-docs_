import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canEdit } from "@/lib/permissions";
import { convertUpload, ImportError, MAX_UPLOAD_BYTES } from "@/lib/import";
import { createDocument, getDocumentWithRole, updateDocument } from "@/lib/repo";
import { errorResponse, forbidden, notFound } from "../_helpers";

/**
 * Import a .txt / .md / .docx file.
 *
 * Without `documentId` the file becomes a new document. With `documentId` the
 * converted content is appended to an existing draft the user can edit.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const form = await request.formData();
    const file = form.get("file");
    const documentId = form.get("documentId");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ImportError("That file is larger than the 2 MB limit.");
    }

    const imported = await convertUpload({
      filename: file.name,
      size: file.size,
      bytes: Buffer.from(await file.arrayBuffer()),
    });

    const db = await getDb();

    if (typeof documentId === "string" && documentId.length > 0) {
      const found = await getDocumentWithRole(db, documentId, user.id);
      if (!found) return notFound();
      if (!canEdit(found.role)) return forbidden("You have view-only access to this document.");

      const merged = `${found.document.contentHtml}${imported.html}`;
      const updated = await updateDocument(db, documentId, { contentHtml: merged });
      return NextResponse.json({ document: updated, mode: "appended" });
    }

    const created = await createDocument(db, user.id, imported.title, imported.html);
    return NextResponse.json({ document: created, mode: "created" }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
