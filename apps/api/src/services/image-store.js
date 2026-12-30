import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { config } from "../config.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

const FORMATS = { jpeg: "jpg", png: "png", webp: "webp" };
const badImage = () => new AppError(400, "BAD_IMAGE", "Upload a JPEG, PNG or WebP image");

/** Only files directly inside the image folder can be addressed. */
export function resolveImage(name) {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(name)) throw new AppError(404, "NOT_FOUND", "Image not found");
  return path.join(config.imageDir, name);
}

/** Checks the real content, then re-encodes, which also drops EXIF and GPS data. */
export async function saveImage(buffer) {
  let output;
  let format;
  try {
    const image = sharp(buffer, { limitInputPixels: 50_000_000, failOn: "error" });
    ({ format } = await image.metadata());
    if (!FORMATS[format]) throw badImage();
    output = await image
      .rotate()
      .resize({ width: 3000, height: 3000, fit: "inside", withoutEnlargement: true })
      .toFormat(format, { quality: 90 })
      .toBuffer();
  } catch {
    throw badImage();
  }
  const name = `${randomUUID()}.${FORMATS[format]}`;
  await mkdir(config.imageDir, { recursive: true });
  await writeFile(path.join(config.imageDir, name), output, { flag: "wx" });
  return name;
}

export async function removeImage(name) {
  if (!name) return;
  await unlink(resolveImage(name)).catch((err) => {
    if (err.code !== "ENOENT") logger.warn({ err, name }, "Could not delete image");
  });
}
