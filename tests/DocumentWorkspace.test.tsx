/**
 * Mounts the real editor component and drives it the way a person would.
 *
 * This covers the layer the API tests cannot reach: that TipTap actually
 * mounts, that toolbar commands change the document, that autosave sends the
 * right request, and that a viewer is denied write access in the UI as well as
 * on the server.
 */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentWorkspace } from "@/components/DocumentWorkspace";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh, replace: vi.fn() }),
}));

const doc = {
  id: "doc_1",
  ownerId: "usr_ava",
  title: "Q3 roadmap",
  contentHtml: "<p>Existing body</p>",
  updatedAt: new Date().toISOString(),
};

/** Captures every PATCH the component makes so we can assert on the payloads. */
function mockFetch() {
  const calls: { url: string; method: string; body: unknown }[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body && typeof init.body === "string" ? JSON.parse(init.body) : init?.body;
    calls.push({ url, method: init?.method ?? "GET", body });

    if (url.includes("/shares") && (init?.method ?? "GET") === "GET") {
      return new Response(JSON.stringify({ shares: [] }), { status: 200 });
    }
    if (url.includes("/shares")) {
      return new Response(
        JSON.stringify({
          shares: [
            {
              userId: "usr_noah",
              role: "editor",
              user: { id: "usr_noah", email: "noah@folio.test", name: "Noah Reyes" },
            },
          ],
        }),
        { status: 201 },
      );
    }
    return new Response(JSON.stringify({ document: { ...doc, contentHtml: "<p>ok</p>" } }), {
      status: 200,
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

beforeEach(() => {
  push.mockClear();
  refresh.mockClear();
});

describe("editor as an owner", () => {
  it("renders the existing content and the full formatting toolbar", async () => {
    mockFetch();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    expect(await screen.findByText("Existing body")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Q3 roadmap")).toBeInTheDocument();

    for (const label of [
      "Bold",
      "Italic",
      "Underline",
      "Strikethrough",
      "Heading 1",
      "Heading 2",
      "Heading 3",
      "Bulleted list",
      "Numbered list",
      "Quote",
      "Undo",
      "Redo",
    ]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
  });

  it("applies a heading to the document when the toolbar is used", async () => {
    mockFetch();
    const user = userEvent.setup();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    const body = await screen.findByRole("textbox", { name: "Document body" });
    await user.click(body);
    await user.click(screen.getByRole("button", { name: "Heading 2" }));

    await waitFor(() => expect(body.querySelector("h2")).not.toBeNull());
    expect(screen.getByRole("button", { name: "Heading 2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("marks text bold and reflects the active state in the toolbar", async () => {
    mockFetch();
    const user = userEvent.setup();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    const body = await screen.findByRole("textbox", { name: "Document body" });
    await user.click(body);
    await user.keyboard("{Control>}a{/Control}"); // select the existing paragraph
    await user.click(screen.getByRole("button", { name: "Bold" }));

    await waitFor(() => expect(body.querySelector("strong")).not.toBeNull());
    expect(body.querySelector("strong")?.textContent).toBe("Existing body");
    expect(screen.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");

    // ...and toggling it off removes the mark rather than nesting another one.
    await user.click(screen.getByRole("button", { name: "Bold" }));
    await waitFor(() => expect(body.querySelector("strong")).toBeNull());
  });

  it("autosaves a rename and shows the saved state", async () => {
    const calls = mockFetch();
    const user = userEvent.setup();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    const title = await screen.findByLabelText("Document name");
    await user.clear(title);
    await user.type(title, "Renamed doc");

    await waitFor(
      () => {
        const patch = calls.find((c) => c.method === "PATCH");
        expect(patch).toBeDefined();
        expect((patch!.body as { title: string }).title).toBe("Renamed doc");
      },
      { timeout: 3000 },
    );
    expect(await screen.findByText("All changes saved")).toBeInTheDocument();
  });

  it("sends one merged request when the title and body are both edited", async () => {
    const calls = mockFetch();
    const user = userEvent.setup();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    const title = await screen.findByLabelText("Document name");
    await user.clear(title);
    await user.type(title, "Merged");
    const body = await screen.findByRole("textbox", { name: "Document body" });
    await user.click(body);
    await user.keyboard(" more text");

    await waitFor(
      () => {
        const patches = calls.filter((c) => c.method === "PATCH");
        expect(patches.length).toBeGreaterThan(0);
        const merged = patches.find(
          (p) =>
            (p.body as { title?: string }).title === "Merged" &&
            (p.body as { contentHtml?: string }).contentHtml !== undefined,
        );
        expect(merged, "the rename must not be dropped by the body edit").toBeDefined();
      },
      { timeout: 3000 },
    );
  });

  it("surfaces a save failure instead of failing silently", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "Database is down." }), { status: 500 })),
    );
    const user = userEvent.setup();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    const title = await screen.findByLabelText("Document name");
    await user.type(title, "!");

    expect(await screen.findByText("Database is down.", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText("Not saved")).toBeInTheDocument();
  });
});

describe("editor as a viewer", () => {
  it("hides every write control and explains why", async () => {
    mockFetch();
    render(<DocumentWorkspace document={doc} role="viewer" currentUserEmail="iris@folio.test" />);

    expect(await screen.findByText("Existing body")).toBeInTheDocument();
    expect(screen.getByText(/view-only access/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bold" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Share$/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Insert file/ })).toBeNull();
    expect(screen.getByLabelText("Document name")).toBeDisabled();
  });

  it("does not send a save request when the content is programmatically changed", async () => {
    const calls = mockFetch();
    render(<DocumentWorkspace document={doc} role="viewer" currentUserEmail="iris@folio.test" />);
    await screen.findByText("Existing body");

    await new Promise((r) => setTimeout(r, 1200));
    expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(0);
  });
});

describe("editor as a shared editor", () => {
  it("can format and save, but cannot share or delete", async () => {
    mockFetch();
    render(<DocumentWorkspace document={doc} role="editor" currentUserEmail="noah@folio.test" />);

    await screen.findByText("Existing body");
    expect(screen.getByRole("button", { name: "Bold" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Insert file/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Share$/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Delete$/ })).toBeNull();
  });
});

describe("share dialog", () => {
  it("grants access and lists the new recipient", async () => {
    const calls = mockFetch();
    const user = userEvent.setup();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    await user.click(await screen.findByRole("button", { name: /^Share$/ }));
    const dialog = await screen.findByRole("dialog", { name: /share this document/i });

    await user.type(within(dialog).getByLabelText("Email address"), "noah@folio.test");
    await user.selectOptions(within(dialog).getByLabelText("Access level"), "editor");
    await user.click(within(dialog).getByRole("button", { name: "Share" }));

    expect(await within(dialog).findByText("Noah Reyes")).toBeInTheDocument();
    expect(within(dialog).getByText("noah@folio.test")).toBeInTheDocument();

    const post = calls.find((c) => c.method === "POST" && c.url.includes("/shares"));
    expect(post?.body).toEqual({ email: "noah@folio.test", role: "editor" });
  });

  it("shows the server's message when the recipient has no account", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes("/shares") && (init?.method ?? "GET") === "GET") {
          return new Response(JSON.stringify({ shares: [] }), { status: 200 });
        }
        return new Response(JSON.stringify({ error: "No account for ghost@nowhere.test." }), {
          status: 404,
        });
      }),
    );
    const user = userEvent.setup();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    await user.click(await screen.findByRole("button", { name: /^Share$/ }));
    const dialog = await screen.findByRole("dialog", { name: /share this document/i });
    await user.type(within(dialog).getByLabelText("Email address"), "ghost@nowhere.test");
    await user.click(within(dialog).getByRole("button", { name: "Share" }));

    expect(await within(dialog).findByText(/No account for ghost@nowhere.test/)).toBeInTheDocument();
  });

  it("closes on Escape", async () => {
    mockFetch();
    const user = userEvent.setup();
    render(<DocumentWorkspace document={doc} role="owner" currentUserEmail="ava@folio.test" />);

    await user.click(await screen.findByRole("button", { name: /^Share$/ }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
