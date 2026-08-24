"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { initials } from "@/lib/initials";

export function TopBar({ userName }: { userName: string }) {
  const router = useRouter();

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/documents" className="wordmark">
          <span className="wordmark-glyph" aria-hidden>
            F
          </span>
          Folio <span>Docs</span>
        </Link>
        <div style={{ flex: 1 }} />
        <span className="user-chip">
          <span className="avatar avatar-sm" aria-hidden>
            {initials(userName)}
          </span>
          {userName}
        </span>
        <button className="btn btn-quiet" onClick={signOut}>
          Sign out
        </button>
      </div>
    </header>
  );
}
