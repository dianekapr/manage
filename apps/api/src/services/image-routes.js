import { Router } from "express";
import multer from "multer";
import { getSettings } from "../modules/settings/settings.service.js";
import { AppError } from "../utils/errors.js";
import { db } from "./db.js";
import { removeImage, resolveImage, saveImage } from "./image-store.js";
import { audit, found } from "./records.js";

async function receiveFile(req, res, next) {
  const { maxUploadMb } = await getSettings();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxUploadMb * 1024 * 1024, files: 1, fields: 0 },
  }).single("image");
  upload(req, res, next);
}

/** Stores the new file first, then the reference; the old file goes last. */
async function replaceImage(model, id, field, newName, userId) {
  try {
    const previous = await db.$transaction(async (tx) => {
      const record = found(await tx[model].findUnique({ where: { id } }));
      await tx[model].update({ where: { id }, data: { [field]: newName } });
      await audit(tx, userId, "IMAGE", model, id, { [field]: record[field] }, { [field]: newName });
      return record[field];
    });
    await removeImage(previous);
  } catch (error) {
    await removeImage(newName);
    throw error;
  }
}

/** GET, PUT and DELETE for one image column. Mount under a route with :id. */
export function imageRoutes({ model, field }) {
  const router = Router({ mergeParams: true });
  const column = (req) => {
    const name = field(req.params);
    if (!name) throw new AppError(404, "NOT_FOUND", "Image not found");
    return name;
  };

  router.get("/", async (req, res, next) => {
    const record = found(await db[model].findUnique({ where: { id: req.params.id } }));
    const name = record[column(req)];
    if (!name) throw new AppError(404, "NOT_FOUND", "Image not found");
    res.set("Cache-Control", "private, no-cache");
    res.sendFile(resolveImage(name), { cacheControl: false }, (err) => {
      if (err && !res.headersSent) next(new AppError(404, "NOT_FOUND", "Image not found"));
    });
  });

  router.put("/", receiveFile, async (req, res) => {
    const target = column(req);
    if (!req.file) throw new AppError(400, "BAD_UPLOAD", "Choose an image to upload");
    const name = await saveImage(req.file.buffer);
    await replaceImage(model, req.params.id, target, name, req.session.userId);
    res.json({ data: { ok: true } });
  });

  router.delete("/", async (req, res) => {
    await replaceImage(model, req.params.id, column(req), null, req.session.userId);
    res.json({ data: { ok: true } });
  });
  return router;
}
