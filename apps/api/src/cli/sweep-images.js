// Deletes image files that no record refers to (left behind by a crash).
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { config } from "../config.js";
import { db } from "../services/db.js";
import { removeImage } from "../services/image-store.js";

const cards = await db.cardVariant.findMany({ select: { referenceImagePath: true } });
const items = await db.inventoryItem.findMany({ select: { frontImagePath: true, backImagePath: true } });
const used = new Set([...cards, ...items].flatMap((row) => Object.values(row)));

let removed = 0;
for (const name of await readdir(config.imageDir).catch(() => [])) {
  if (!/\.(jpg|png|webp)$/.test(name) || used.has(name)) continue;
  // Leave recent files: an upload may still be in progress.
  if (Date.now() - (await stat(path.join(config.imageDir, name))).mtimeMs < 3_600_000) continue;
  await removeImage(name);
  removed += 1;
}
console.log(`Removed ${removed} unused image file(s)`);
await db.$disconnect();
