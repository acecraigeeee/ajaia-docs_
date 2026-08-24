import { NextResponse } from "next/server";
import { SESSION_COOKIE, signSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { findUserByEmail } from "@/lib/repo";
import { loginSchema } from "@/lib/validation";
import { errorResponse } from "../../_helpers";

export async function POST(request: Request) {
  try {
    const { email } = loginSchema.parse(await request.json());
    const user = await findUserByEmail(await getDb(), email);
    if (!user) {
      return NextResponse.json(
        { error: "No demo account with that email. Pick one of the seeded users." },
        { status: 404 },
      );
    }

    const response = NextResponse.json({ user });
    response.cookies.set(SESSION_COOKIE, signSession(user.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
