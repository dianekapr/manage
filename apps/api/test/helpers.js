import request from "supertest";
import { createApp } from "../src/app.js";
import { db } from "../src/services/db.js";
import { hashPassword } from "../src/utils/password.js";

export const ORIGIN = "http://localhost:3200";

/** Empties every application table in the test database. */
export async function resetDb() {
  const tables = await db.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const names = tables.map((t) => `"${t.tablename}"`).join(", ");
  await db.$executeRawUnsafe(`TRUNCATE ${names} CASCADE`);
}

/** Signs in and returns a small client that sends the CSRF token and origin. */
export async function signedIn() {
  const app = createApp();
  const email = "owner@example.com";
  const password = "correct-horse-battery";
  await db.user.create({ data: { email, passwordHash: await hashPassword(password) } });
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/login").set("Origin", ORIGIN).send({ email, password });
  const headers = { Origin: ORIGIN, "x-csrf-token": res.body.data.csrfToken };
  return {
    app,
    get: (url) => agent.get(`/api${url}`),
    post: (url, body) => agent.post(`/api${url}`).set(headers).send(body),
    put: (url, body) => agent.put(`/api${url}`).set(headers).send(body),
    patch: (url, body) => agent.patch(`/api${url}`).set(headers).send(body),
    delete: (url) => agent.delete(`/api${url}`).set(headers),
    upload: (url, buffer, filename = "card.png") =>
      agent.put(`/api${url}`).set(headers).attach("image", buffer, filename),
  };
}

export async function makeCard(api, name = "Version A") {
  const era = await db.era.upsert({
    where: { id: "era-test" },
    create: { id: "era-test", name: "Test Era" },
    update: {},
  });
  const res = await api.post("/catalog/variants", { eraId: era.id, cardType: "ALBUM", name });
  return res.body.data;
}
