import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardActions } from "@/components/DashboardActions";
import { SignInPicker } from "@/components/SignInPicker";

const push = vi.fn();
const replace = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, refresh }),
}));

beforeEach(() => {
  push.mockClear();
  replace.mockClear();
  refresh.mockClear();
});

describe("DashboardActions", () => {
  it("states the supported file types in the UI, as the brief requires", () => {
    render(<DashboardActions />);
    expect(screen.getByText(/\.txt, \.md, \.markdown, \.docx/)).toBeInTheDocument();
    expect(screen.getByText(/max 2 MB/i)).toBeInTheDocument();
  });

  it("creates a blank document and opens it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ document: { id: "doc_new" } }), { status: 201 })),
    );
    const user = userEvent.setup();
    render(<DashboardActions />);

    await user.click(screen.getByRole("button", { name: "New document" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/documents/doc_new"));
  });

  it("uploads a chosen file as multipart form data and opens the result", async () => {
    let sentForm: FormData | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        sentForm = init?.body as FormData;
        return new Response(JSON.stringify({ document: { id: "doc_imported" }, mode: "created" }), {
          status: 201,
        });
      }),
    );
    const user = userEvent.setup();
    const { container } = render(<DashboardActions />);

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.accept).toBe(".txt,.md,.markdown,.docx");

    await user.upload(input, new File(["# Notes"], "notes.md", { type: "text/markdown" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/documents/doc_imported"));
    expect((sentForm as unknown as FormData).get("file")).toBeInstanceOf(File);
  });

  it("shows the server's rejection message for an unsupported file", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ error: ".csv is not supported. Upload a .txt, .md or .docx file." }),
            { status: 400 },
          ),
      ),
    );
    const { container } = render(<DashboardActions />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;

    // `accept` filters the native picker, so userEvent.upload would drop this
    // file before the handler ever runs. Dispatch directly to exercise the
    // path a user reaches by choosing "All files" in the picker.
    fireEvent.change(input, {
      target: { files: [new File(["a,b"], "data.csv", { type: "text/csv" })] },
    });

    expect(await screen.findByText(/\.csv is not supported/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("SignInPicker", () => {
  const users = [
    { id: "usr_ava", email: "ava@folio.test", name: "Ava Mercado" },
    { id: "usr_noah", email: "noah@folio.test", name: "Noah Reyes" },
  ];

  it("signs in as the chosen seeded account", async () => {
    let body: unknown;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        body = JSON.parse(init?.body as string);
        return new Response(JSON.stringify({ user: users[1] }), { status: 200 });
      }),
    );
    const user = userEvent.setup();
    render(<SignInPicker users={users} />);

    await user.click(screen.getByText("Noah Reyes"));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/documents"));
    expect(body).toEqual({ email: "noah@folio.test" });
  });

  it("reports a failed sign in instead of hanging", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "No demo account." }), { status: 404 })),
    );
    const user = userEvent.setup();
    render(<SignInPicker users={users} />);

    await user.click(screen.getByText("Ava Mercado"));
    expect(await screen.findByText("No demo account.")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
