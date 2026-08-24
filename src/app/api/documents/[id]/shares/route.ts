import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canManageShares } from "@/lib/permissions";
import {
  findUserByEmail,
  getDocumentWithRole,
  listSharesForDocument,
  removeShare,
  upsertShare,
} from "@/lib/repo";
import { shareSchema } from "@/lib/validation";
import { errorResponse, forbidden, notFound } from "../../../_helpers";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const found = await getDocumentWithRole(db, id, user.id);
    if (!found) return notFound();
    if (!canManageShares(found.role)) return forbidden("Only the owner can see who has access.");
    return NextResponse.json({ shares: await listSharesForDocument(db, id) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { email, role } = shareSchema.parse(await request.json());

    const db = await getDb();
    const found = await getDocumentWithRole(db, id, user.id);
    if (!found) return notFound();
    if (!canManageShares(found.role)) return forbidden("Only the owner can share this document.");

    const recipient = await findUserByEmail(db, email);
    if (!recipient) {
      return NextResponse.json(
        { error: `No account for ${email}. Use one of the seeded demo accounts.` },
        { status: 404 },
      );
    }
    if (recipient.id === found.document.ownerId) {
      return NextResponse.json(
        { error: "That person already owns this document." },
        { status: 400 },
      );
    }

    await upsertShare(db, id, recipient.id, role);
    return NextResponse.json({ shares: await listSharesForDocument(db, id) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const userId = new URL(request.url).searchParams.get("userId");
    if (!userId) {
      return NextResponse.json({ error: "Say whose access to remove." }, { status: 400 });
    }

    const db = await getDb();
    const found = await getDocumentWithRole(db, id, user.id);
    if (!found) return notFound();
    if (!canManageShares(found.role)) return forbidden("Only the owner can change access.");

    await removeShare(db, id, userId);
    return NextResponse.json({ shares: await listSharesForDocument(db, id) });
  } catch (error) {
    return errorResponse(error);
  }
}
