import { z } from "zod";
import { countOrNull, day, id, moneyOrNull, text, textOrNull } from "../../utils/schema.js";

export const observationSchema = z
  .object({
    cardVariantId: id,
    observedOn: day,
    sourceName: text,
    meanPrice: moneyOrNull,
    medianPrice: moneyOrNull,
    lowestPrice: moneyOrNull,
    comparableListingCount: countOrNull,
    wishedByCount: countOrNull,
    notes: textOrNull,
  })
  .refine((o) => [o.meanPrice, o.medianPrice, o.lowestPrice, o.wishedByCount].some((v) => v !== null), {
    path: ["meanPrice"],
    message: "Enter at least one price or the wished-by count",
  });
