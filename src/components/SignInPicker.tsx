"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { initials } from "@/lib/initials";
import { AlertIcon } from "./icons";

interface User {
  id: string;
  email: string;
  name: string;
}

export function SignInPicker({ users }: { users: User[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signIn(email: string) {
    setPending(email);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Sign in failed.");
      }
      router.replace("/documents");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
      setPending(null);
    }
  }

  return (
    <div style={{ marginTop: "1.25rem", display: "grid", gap: "0.5rem" }}>
      {error && (
        <p className="notice" style={{ margin: "0 0 0.25rem" }}>
          <AlertIcon />
          {error}
        </p>
      )}
      {users.map((user, index) => (
        <button
          key={user.id}
          className="doc-row rise"
          style={{
            cursor: "pointer",
            textAlign: "left",
            width: "100%",
            animationDelay: `${index * 55}ms`,
          }}
          onClick={() => signIn(user.email)}
          disabled={pending !== null}
        >
          <span className="avatar" aria-hidden>
            {initials(user.name)}
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="doc-title">{user.name}</span>
            <span className="doc-meta" style={{ display: "block" }}>
              {user.email}
            </span>
          </span>
          <span className="doc-meta" style={{ marginTop: 0 }}>
            {pending === user.email ? "Signing in…" : "Continue →"}
          </span>
        </button>
      ))}
    </div>
  );
}
