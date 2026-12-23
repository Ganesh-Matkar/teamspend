import { describe, expect, it } from "vitest";
import { api, auth, signUp } from "./helpers.js";

describe("auth", () => {
  it("registers a user and never returns the password hash", async () => {
    const res = await api()
      .post("/api/auth/register")
      .send({ name: "Ganesh", email: "Ganesh@Example.com", password: "password123" });
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: "Ganesh", email: "ganesh@example.com" });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("rejects duplicate emails", async () => {
    const body = { name: "A", email: "dup@test.dev", password: "password123" };
    await api().post("/api/auth/register").send(body);
    const res = await api().post("/api/auth/register").send(body);
    expect(res.status).toBe(409);
  });

  it("validates input", async () => {
    const res = await api().post("/api/auth/register").send({ name: "", email: "nope", password: "short" });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details)).toEqual(expect.arrayContaining(["name", "email", "password"]));
  });

  it("logs in with the right password only", async () => {
    const { user } = await signUp();
    const ok = await api().post("/api/auth/login").send({ email: user.email, password: "password123" });
    expect(ok.status).toBe(200);
    const bad = await api().post("/api/auth/login").send({ email: user.email, password: "wrong-password" });
    expect(bad.status).toBe(401);
    const unknown = await api().post("/api/auth/login").send({ email: "ghost@test.dev", password: "password123" });
    expect(unknown.status).toBe(401);
  });

  it("returns the current user for a valid token and 401 otherwise", async () => {
    const { token, user } = await signUp();
    const me = await api().get("/api/auth/me").set(auth(token));
    expect(me.body.user.id).toBe(user.id);
    expect((await api().get("/api/auth/me")).status).toBe(401);
    expect((await api().get("/api/auth/me").set(auth("garbage"))).status).toBe(401);
  });
});
