import { db } from "../../services/db.js";
import { audit } from "../../services/records.js";
import { settingsSchema } from "./settings.validation.js";

export async function getSettings(client = db) {
  const rows = await client.businessSetting.findMany();
  return settingsSchema.parse(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

export const updateSettings = (userId, values) =>
  db.$transaction(async (tx) => {
    const before = await getSettings(tx);
    for (const [key, value] of Object.entries(values)) {
      await tx.businessSetting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
    }
    await audit(tx, userId, "UPDATE", "BusinessSetting", "all", before, values);
    return values;
  });
