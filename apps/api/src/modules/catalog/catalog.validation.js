import { z } from "zod";
import { dayOrNull, id, idOrNull, listQuery, text, textOrNull } from "../../utils/schema.js";

export const CARD_TYPES = ["ALBUM", "POB", "LUCKY_DRAW", "BROADCAST", "MD", "OTHER"];

export const memberSchema = z.object({
  name: text,
  isActive: z.boolean().default(true),
  unitIds: z.array(id).max(30).default([]),
});
export const unitSchema = z.object({ name: text });
export const eraSchema = z.object({ name: text, unitId: idOrNull, releaseDate: dayOrNull });
export const variantSchema = z.object({
  memberId: idOrNull,
  unitId: idOrNull,
  eraId: id,
  cardType: z.enum(CARD_TYPES),
  name: text,
  description: textOrNull,
});
export const variantQuery = listQuery.extend({
  memberId: z.string().optional(),
  unitId: z.string().optional(),
  eraId: z.string().optional(),
  cardType: z.enum(CARD_TYPES).optional(),
});
