import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { createUser, request, resetDatabase, startTestServer, stopTestServer } from "./helpers.ts";

before(startTestServer);
after(stopTestServer);
beforeEach(resetDatabase);

const newAccount = { email: "Mya.Mya@Example.test", password: "Password@123", name: "Mya Mya", phone: "+95 9 1234 5678" };

describe("auth", () => {
  test("register creates a guest account and returns a session", async () => {
    const res = await request("POST", "/auth/register", { body: newAccount });
    assert.equal(res.status, 201);
    assert.equal(typeof res.body.accessToken, "string");
    assert.equal(typeof res.body.refreshToken, "string");
    assert.equal(res.body.user.email, "mya.mya@example.test");
    assert.equal(res.body.user.role, "GUEST");
    assert.equal(res.body.user.passwordHash, undefined);
  });

  test("register rejects a duplicate email regardless of case", async () => {
    await request("POST", "/auth/register", { body: newAccount });
    const res = await request("POST", "/auth/register", { body: { ...newAccount, email: "mya.mya@example.test" } });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "EMAIL_EXISTS");
  });

  test("register validates the request body", async () => {
    const res = await request("POST", "/auth/register", { body: { email: "not-an-email", password: "short", name: "A" } });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  });

  test("login succeeds with the right password and fails otherwise", async () => {
    await request("POST", "/auth/register", { body: newAccount });
    const ok = await request("POST", "/auth/login", { body: { email: newAccount.email, password: newAccount.password } });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.name, "Mya Mya");

    const wrong = await request("POST", "/auth/login", { body: { email: newAccount.email, password: "WrongPassword1" } });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.error.code, "INVALID_CREDENTIALS");
  });

  test("me requires a valid access token", async () => {
    assert.equal((await request("GET", "/auth/me")).status, 401);
    assert.equal((await request("GET", "/auth/me", { token: "garbage" })).status, 401);

    const session = await request("POST", "/auth/register", { body: newAccount });
    const me = await request("GET", "/auth/me", { token: session.body.accessToken });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.id, session.body.user.id);
  });

  test("refresh rotates the refresh token and rejects reuse", async () => {
    const session = await request("POST", "/auth/register", { body: newAccount });
    const refreshed = await request("POST", "/auth/refresh", { body: { refreshToken: session.body.refreshToken } });
    assert.equal(refreshed.status, 200);
    assert.notEqual(refreshed.body.refreshToken, session.body.refreshToken);

    const reused = await request("POST", "/auth/refresh", { body: { refreshToken: session.body.refreshToken } });
    assert.equal(reused.status, 401);
    assert.equal(reused.body.error.code, "INVALID_REFRESH_TOKEN");
  });

  test("logout revokes the given refresh token", async () => {
    const session = await request("POST", "/auth/register", { body: newAccount });
    const logout = await request("POST", "/auth/logout", { token: session.body.accessToken, body: { refreshToken: session.body.refreshToken } });
    assert.equal(logout.status, 204);
    const refreshed = await request("POST", "/auth/refresh", { body: { refreshToken: session.body.refreshToken } });
    assert.equal(refreshed.status, 401);
  });

  test("a guest can become an owner, but an owner cannot do it again", async () => {
    const guest = await createUser("GUEST");
    const res = await request("POST", "/auth/become-owner", { token: guest.accessToken });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, "OWNER");

    const again = await request("POST", "/auth/become-owner", { token: res.body.accessToken });
    assert.equal(again.status, 403);
  });

  test("a deactivated user is locked out", async () => {
    const admin = await createUser("ADMIN");
    const guest = await createUser("GUEST");
    const deactivate = await request("PATCH", `/admin/users/${guest.id}`, { token: admin.accessToken, body: { isActive: false } });
    assert.equal(deactivate.status, 200);

    const me = await request("GET", "/auth/me", { token: guest.accessToken });
    assert.equal(me.status, 401);
    assert.equal(me.body.error.code, "INACTIVE_ACCOUNT");
    const login = await request("POST", "/auth/login", { body: { email: guest.email, password: guest.password } });
    assert.equal(login.status, 401);
  });
});
