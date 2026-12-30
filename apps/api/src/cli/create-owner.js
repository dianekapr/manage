// Creates the single owner account. Refuses to run if one already exists.
// Interactive in a terminal; also reads "email\npassword\n" from a pipe.
import { createInterface } from "node:readline";
import { text } from "node:stream/consumers";
import { Writable } from "node:stream";
import { z } from "zod";
import { db } from "../services/db.js";
import { hashPassword } from "../utils/password.js";

const MIN_PASSWORD = 12;

async function prompt() {
  if (!process.stdin.isTTY) {
    const [email = "", password = ""] = (await text(process.stdin)).split("\n");
    return { email, password };
  }
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const ask = (question, hidden) =>
    new Promise((resolve) => {
      muted = false;
      rl.question(question, (answer) => {
        if (hidden) process.stdout.write("\n");
        resolve(answer);
      });
      muted = hidden;
    });
  const email = await ask("Owner email: ", false);
  const password = await ask(`Password (min ${MIN_PASSWORD} characters): `, true);
  const repeat = await ask("Repeat password: ", true);
  rl.close();
  if (password !== repeat) throw new Error("Passwords do not match");
  return { email, password };
}

try {
  if ((await db.user.count()) > 0) throw new Error("An owner account already exists");
  const input = await prompt();
  const email = z.email("Invalid email").parse(input.email.trim().toLowerCase());
  if (input.password.length < MIN_PASSWORD) {
    throw new Error(`Password must be at least ${MIN_PASSWORD} characters`);
  }
  await db.user.create({ data: { email, passwordHash: await hashPassword(input.password) } });
  console.log(`Owner account created for ${email}`);
} catch (error) {
  console.error(error.issues?.[0]?.message ?? error.message);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
