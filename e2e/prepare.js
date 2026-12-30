import { execFileSync } from "node:child_process";
import pg from "pg";
import { OWNER } from "./constants.js";

const url = process.env.DATABASE_URL;
if (!new URL(url).pathname.endsWith("_test")) throw new Error("Refusing a non-test database");

execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "pipe" });
const client = new pg.Client({ connectionString: url });
await client.connect();
const { rows } = await client.query(
  "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'",
);
await client.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} CASCADE`);
await client.end();
execFileSync("node", ["apps/api/src/cli/create-owner.js"], {
  input: `${OWNER.email}\n${OWNER.password}\n`,
});
