import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listUsers } from "@/lib/repo";
import { SignInPicker } from "@/components/SignInPicker";

export const metadata: Metadata = { title: "Sign in" };

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/documents");
  const users = await listUsers(await getDb());

  return (
    <main className="signin">
      <div className="signin-card">
        <p className="wordmark" style={{ margin: "0 0 1.25rem", pointerEvents: "none" }}>
          <span className="wordmark-glyph" aria-hidden>
            F
          </span>
          Folio <span>Docs</span>
        </p>
        <h1 style={{ fontSize: "1.625rem", margin: "0 0 0.4rem" }}>Pick an account to continue</h1>
        <p className="lede" style={{ margin: 0 }}>
          Three seeded accounts, no passwords — so you can test sharing from both sides.
        </p>
        <SignInPicker users={users} />
      </div>
      <p className="signin-hint">
        Tip: open a second browser profile or a private window to be signed in as two people at
        once.
      </p>
    </main>
  );
}
