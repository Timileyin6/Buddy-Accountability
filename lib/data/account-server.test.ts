import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "./assistant-server";

vi.mock("server-only", () => ({}));
const getUserById = vi.fn();
const deleteUser = vi.fn();
const signInWithPassword = vi.fn();
const updateUserById = vi.fn();
vi.mock("./supabase/admin", () => ({
  adminClient: () => ({ auth: { admin: { getUserById, deleteUser, updateUserById } } }),
  passwordCheckClient: () => ({ auth: { signInWithPassword } }),
}));
vi.mock("./assistant-server", () => ({
  FriendlyError: class extends Error {
    constructor(message: string, readonly status: number) {
      super(message);
    }
  },
}));

import { changeOwnEmail, deleteOwnAccount } from "./account-server";

const me = { userId: "me" } as Session;
const account = (provider: string, email: string | undefined = "ada@example.com") =>
  getUserById.mockResolvedValue({ data: { user: { email, identities: [{ provider }] } }, error: null });

beforeEach(() => {
  vi.clearAllMocks();
  deleteUser.mockResolvedValue({ error: null });
});

describe("deleteOwnAccount", () => {
  it("deletes only the signed-in user, once the password is right", async () => {
    account("email");
    signInWithPassword.mockResolvedValue({ error: null });
    await deleteOwnAccount(me, "secret");
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "ada@example.com", password: "secret" });
    expect(deleteUser).toHaveBeenCalledExactlyOnceWith("me");
  });

  it("deletes nothing when the password is wrong, can't be checked, or is just the email", async () => {
    account("email");
    signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    await expect(deleteOwnAccount(me, "ada@example.com")).rejects.toMatchObject({ status: 403, message: "That password isn't right." });
    signInWithPassword.mockResolvedValue({ error: { status: 0 } });
    await expect(deleteOwnAccount(me, "secret")).rejects.toMatchObject({ status: 503 });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("asks Google-only accounts for their email", async () => {
    account("google");
    await expect(deleteOwnAccount(me, "eve@example.com")).rejects.toMatchObject({ status: 403 });
    expect(deleteUser).not.toHaveBeenCalled();
    await deleteOwnAccount(me, " Ada@example.com ");
    expect(deleteUser).toHaveBeenCalledExactlyOnceWith("me");
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("never accepts an empty email as proof", async () => {
    getUserById.mockResolvedValue({ data: { user: { email: "", identities: [{ provider: "google" }] } }, error: null });
    await expect(deleteOwnAccount(me, " ")).rejects.toMatchObject({ status: 403 });
    expect(deleteUser).not.toHaveBeenCalled();
  });
});

describe("changeOwnEmail", () => {
  const confirmOff = (off: boolean) =>
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ mailer_autoconfirm: off })));

  it("changes the signed-in user's email once the password is right", async () => {
    account("email");
    signInWithPassword.mockResolvedValue({ error: null });
    updateUserById.mockResolvedValue({ error: null });
    confirmOff(true);
    expect(await changeOwnEmail(me, "new@example.com", "secret")).toBe(true);
    expect(updateUserById).toHaveBeenCalledExactlyOnceWith("me", { email: "new@example.com", email_confirm: true });
  });

  it("changes nothing with a wrong password, a Google-only account, or when a link is needed", async () => {
    confirmOff(true);
    account("email");
    signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    await expect(changeOwnEmail(me, "new@example.com", "nope")).rejects.toMatchObject({ status: 403 });
    account("google");
    await expect(changeOwnEmail(me, "new@example.com", "x")).rejects.toMatchObject({ status: 403 });
    account("email");
    signInWithPassword.mockResolvedValue({ error: null });
    confirmOff(false);
    expect(await changeOwnEmail(me, "new@example.com", "secret")).toBe(false);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await changeOwnEmail(me, "new@example.com", "secret")).toBe(false);
    expect(updateUserById).not.toHaveBeenCalled();
  });
});
