import { execFileSync } from "node:child_process";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { config } from "../src/config.js";
import { db } from "../src/services/db.js";
import { hashPassword } from "../src/utils/password.js";

const ORIGIN = "http://localhost:3200";
const owner = { email: "owner@example.com", password: "correct-horse-battery" };
let app;

beforeEach(async () => {
  await db.auditLog.deleteMany();
  await db.user.deleteMany();
  await db.user.create({
    data: { email: owner.email, passwordHash: await hashPassword(owner.password) },
  });
  app = createApp(); // fresh login rate limiter
});
afterAll(() => db.$disconnect());

const login = (body = owner, agent = request.agent(app)) =>
  agent.post("/api/auth/login").set("Origin", ORIGIN).send(body);

describe("authentication", () => {
  it("sets an HttpOnly cookie and stores only a hash of the token", async () => {
    const res = await login();
    expect(res.status).toBe(200);
    const cookie = res.headers["set-cookie"][0];
    expect(cookie).toMatch(/psm_session=.+HttpOnly.+SameSite=Lax/);
    const token = cookie.match(/psm_session=([^;]+)/)[1];
    const [session] = await db.session.findMany();
    expect(session.tokenHash).not.toBe(token);
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const wrong = await login({ ...owner, password: "nope" });
    const unknown = await login({ email: "who@example.com", password: "nope" });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it("rejects a missing or foreign origin", async () => {
    const none = await request(app).post("/api/auth/login").send(owner);
    const foreign = await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://evil.example")
      .send(owner);
    expect([none.status, foreign.status]).toEqual([403, 403]);
  });

  it("validates input and hides parser details", async () => {
    expect((await login({ email: "x" })).body.error.code).toBe("VALIDATION");
    const broken = await request(app)
      .post("/api/auth/login")
      .set("Origin", ORIGIN)
      .set("Content-Type", "application/json")
      .send("{oops");
    expect(broken.status).toBe(400);
  });

  it("protects every other API route", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/inventory")).status).toBe(401);
    const agent = request.agent(app);
    await login(owner, agent);
    expect((await agent.get("/api/finance")).status).toBe(404);
  });

  it("requires the CSRF token to log out, then invalidates the session", async () => {
    const agent = request.agent(app);
    const res = await login(owner, agent);
    const cookie = res.headers["set-cookie"][0].split(";")[0];
    const post = () => agent.post("/api/auth/logout").set("Origin", ORIGIN);
    expect((await post()).status).toBe(403);
    expect((await post().set("x-csrf-token", res.body.data.csrfToken)).status).toBe(200);
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(401);
  });

  it("refuses an expired session", async () => {
    const agent = request.agent(app);
    await login(owner, agent);
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("rate limits repeated failed logins", async () => {
    for (let i = 0; i < 10; i++) await login({ ...owner, password: "nope" });
    expect((await login()).status).toBe(429);
  });
});

describe("owner setup script", () => {
  const run = (input) =>
    execFileSync("node", ["apps/api/src/cli/create-owner.js"], { input, stdio: "pipe" });

  it("creates one owner and refuses a second", async () => {
    await db.user.deleteMany();
    expect(() => run("a@example.com\nabcd\n")).toThrow();
    run("a@example.com\na-long-enough-password\n");
    expect(() => run("b@example.com\na-long-enough-password\n")).toThrow(/already exists/);
    expect(await db.user.count()).toBe(1);
  });
});

describe("first owner setup", () => {
  const setup = (body) => request(app).post("/api/auth/setup").set("Origin", ORIGIN).send(body);
  const needed = async () => (await request(app).get("/api/auth/setup")).body.data.needed;

  it("is closed once an owner exists", async () => {
    expect(await needed()).toBe(false);
    expect((await setup({ email: "second@example.com", password: "another-long-password" })).status).toBe(403);
    expect(await db.user.count()).toBe(1);
  });

  it("creates exactly one owner and signs them in", async () => {
    await db.auditLog.deleteMany();
    await db.user.deleteMany();
    expect(await needed()).toBe(true);
    expect((await setup({ ...owner, password: "abcd" })).status).toBe(400);
    const results = await Promise.all([setup(owner), setup({ ...owner, email: "other@example.com" })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
    expect(results.find((r) => r.status === 200).headers["set-cookie"][0]).toContain("psm_session=");
    expect(await db.user.count()).toBe(1);
  });

  it("is closed in production", async () => {
    await db.auditLog.deleteMany();
    await db.user.deleteMany();
    config.env = "production";
    try {
      expect(await needed()).toBe(false);
      expect((await setup(owner)).status).toBe(403);
    } finally {
      config.env = "test";
    }
  });
});
