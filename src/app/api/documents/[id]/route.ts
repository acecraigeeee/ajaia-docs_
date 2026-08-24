import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canDelete, canEdit, canView } from "@/lib/permissions";
import { deleteDocument, getDocumentWithRole, updateDocument } from "@/lib/repo";
import { sanitizeDocumentHtml } from "@/lib/sanitize";
import { updateDocumentSchema } from "@/lib/validation";
import { errorResponse, forbidden, notFound } from "../../_helpers";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const found = await getDocumentWithRole(await getDb(), id, user.id);
    if (!found) return notFound();
    if (!canView(found.role)) return forbidden();
    return NextResponse.json({ document: found.document, role: found.role });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const patch = updateDocumentSchema.parse(await request.json());

    const db = await getDb();
    const found = await getDocumentWithRole(db, id, user.id);
    if (!found) return notFound();
    if (!canEdit(found.role)) {
      return forbidden("You have view-only access to this document.");
    }

    // Never trust client HTML: re-sanitise on the server on every write.
    const updated = await updateDocument(db, id, {
      title: patch.title,
      contentHtml:
        patch.contentHtml === undefined ? undefined : sanitizeDocumentHtml(patch.contentHtml),
    });
    return NextResponse.json({ document: updated });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const found = await getDocumentWithRole(db, id, user.id);
    if (!found) return notFound();
    if (!canDelete(found.role)) return forbidden("Only the owner can delete this document.");

    await deleteDocument(db, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
