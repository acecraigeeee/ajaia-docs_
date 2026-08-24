import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { UnauthorizedError } from "@/lib/auth";
import { ImportError } from "@/lib/import";
import { firstIssue } from "@/lib/validation";

/** Single place that maps thrown errors onto status codes and a stable shape. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: firstIssue(error) }, { status: 400 });
  }
  if (error instanceof ImportError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  console.error("Unhandled API error:", error);
  return NextResponse.json({ error: "Something went wrong on our side." }, { status: 500 });
}

export const forbidden = (message = "You do not have access to this document.") =>
  NextResponse.json({ error: message }, { status: 403 });

export const notFound = (message = "That document no longer exists.") =>
  NextResponse.json({ error: message }, { status: 404 });
