import { z } from "zod";

const blankToNull = (v) => (v === "" || v === undefined ? null : v);
const rupiah = z
  .union([z.string().trim().regex(/^\d{1,12}$/, "Use whole rupiah, digits only"), z.number().int().min(0).max(999_999_999_999)])
  .transform(Number);

/** Required amount. */
export const money = z.preprocess(blankToNull, rupiah);
/** Amount that defaults to 0. */
export const moneyOrZero = z.preprocess((v) => (v === "" || v === null ? 0 : v), rupiah.default(0));
export const moneyOrNull = z.preprocess(blankToNull, rupiah.nullable());
export const countOrNull = z.preprocess(blankToNull, z.coerce.number().int().min(0).max(1_000_000).nullable());
export const text = z.string().trim().min(1, "Required").max(200);
export const textOrNull = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : (v ?? null)),
  z.string().trim().max(2000).nullable(),
);
export const id = z.string().min(1, "Required").max(64);
export const idOrNull = z.preprocess(blankToNull, id.nullable());
export const day = z.iso.date("Use a date").transform((s) => new Date(s));
export const dayOrNull = z.preprocess(blankToNull, day.nullable());

export const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  sort: z.string().max(40).optional(),
  search: z.string().trim().max(100).optional(),
});
