const jakarta = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });

/** The business date in Jakarta, at UTC midnight like stored DATE values. */
export const today = () => new Date(jakarta.format(new Date()));
export const daysSince = (date) => Math.floor((today() - date) / 86_400_000);
