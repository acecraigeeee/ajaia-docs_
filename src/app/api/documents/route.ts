import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createDocument, listAccessibleDocuments } from "@/lib/repo";
import { createDocumentSchema } from "@/lib/validation";
import { errorResponse } from "../_helpers";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json(await listAccessibleDocuments(await getDb(), user.id));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json().catch(() => ({}));
    const { title } = createDocumentSchema.parse(body);
    const doc = await createDocument(await getDb(), user.id, title ?? "Untitled document");
    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
