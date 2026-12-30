import { describe, expect, it } from "vitest";
import { checkAuthForm, friendlyAuthError, routeFor, safeNext } from "./auth-rules";

describe("friendlyAuthError", () => {
  it("explains a wrong password", () => {
    expect(friendlyAuthError({ code: "invalid_credentials", status: 400 })).toBe("That email or password isn't right.");
  });
  it("explains an email that is taken", () => {
    expect(friendlyAuthError({ code: "user_already_exists", status: 422 })).toMatch(/already an account/);
    expect(friendlyAuthError({ code: "email_exists" })).toMatch(/already an account/);
  });
  it("explains a short password, rate limits and a lost connection", () => {
    expect(friendlyAuthError({ code: "weak_password" })).toMatch(/at least 8/);
    expect(friendlyAuthError({ status: 429 })).toMatch(/Too many tries/);
    expect(friendlyAuthError({ name: "AuthRetryableFetchError", status: 0 })).toMatch(/connection/);
  });
  it("never shows raw technical text", () => {
    expect(friendlyAuthError({ message: "Database error saving new user" })).toBe(
      "Something went wrong. Please try again.",
    );
  });
});

describe("checkAuthForm", () => {
  it("needs a name, a valid email and 8 characters to sign up", () => {
    expect(checkAuthForm("up", { name: " ", email: "a@b.co", password: "12345678" })).toMatch(/name/);
    expect(checkAuthForm("up", { name: "Ada", email: "nope", password: "12345678" })).toMatch(/valid email/);
    expect(checkAuthForm("up", { name: "Ada", email: "a@b.co", password: "1234567" })).toMatch(/at least 8/);
    expect(checkAuthForm("up", { name: "Ada", email: "a@b.co", password: "12345678" })).toBeNull();
  });
  it("only needs an email and a password to sign in", () => {
    expect(checkAuthForm("in", { email: "a@b.co", password: "" })).toMatch(/password/);
    expect(checkAuthForm("in", { email: "a@b.co", password: "short" })).toBeNull();
  });
});

describe("safeNext", () => {
  it("allows only paths on this site", () => {
    expect(safeNext("/calendar?view=week")).toBe("/calendar?view=week");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext("/\t/evil.example")).toBe("/");
    expect(safeNext("/\n/evil.example")).toBe("/");
    expect(safeNext("/\t\\evil.example")).toBe("/");
    expect(safeNext("javascript:alert(1)")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});

describe("routeFor", () => {
  const out = { signedIn: false, onboarded: false };
  const fresh = { signedIn: true, onboarded: false };
  const done = { signedIn: true, onboarded: true };

  it("sends signed-out visitors to Sign in, remembering where they were going", () => {
    expect(routeFor("/", out)).toBe("/sign-in");
    expect(routeFor("/calendar", out)).toBe("/sign-in?next=%2Fcalendar");
    expect(routeFor("/join/k7m2q9xd4p", out)).toBe("/sign-in?next=%2Fjoin%2Fk7m2q9xd4p");
    expect(routeFor("/welcome", out)).toBe("/sign-in?next=%2Fwelcome");
  });
  it("lets signed-out visitors see Sign in, Forgot password and the callback", () => {
    expect(routeFor("/sign-in", out)).toBeNull();
    expect(routeFor("/sign-in?next=%2Fcalendar", out)).toBeNull();
    expect(routeFor("/forgot-password", out)).toBeNull();
    expect(routeFor("/auth/callback?code=x", out)).toBeNull();
  });
  it("sends new users through Welcome first", () => {
    expect(routeFor("/", fresh)).toBe("/welcome");
    expect(routeFor("/friends", fresh)).toBe("/welcome?next=%2Ffriends");
    expect(routeFor("/welcome", fresh)).toBeNull();
    expect(routeFor("/reset-password", fresh)).toBeNull();
  });
  it("lets onboarded users in, and keeps them out of Sign in and Welcome", () => {
    expect(routeFor("/", done)).toBeNull();
    expect(routeFor("/tasks/1/focus", done)).toBeNull();
    expect(routeFor("/sign-in", done)).toBe("/");
    expect(routeFor("/welcome", done)).toBe("/");
  });
  it("opens /dev only while developing", () => {
    expect(routeFor("/dev/ui", out, { devPagesOpen: true })).toBeNull();
    expect(routeFor("/dev/ui", out)).toBe("/sign-in?next=%2Fdev%2Fui");
  });
  it("does not treat look-alike paths as public", () => {
    expect(routeFor("/sign-in-later", out)).toBe("/sign-in?next=%2Fsign-in-later");
  });
});
