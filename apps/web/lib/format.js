const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

/** Amounts arrive as strings; they are only formatted here, never calculated. */
export const formatIDR = (value) => (value === null || value === undefined ? "—" : idr.format(value));
export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "—";
export const dateInput = (value) => (value ? value.slice(0, 10) : "");
export const todayInput = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
export const label = (value) =>
  value ? (["POB", "MD", "X"].includes(value) ? value : value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ")) : "—";
export const cardTitle = (card) =>
  [card.member?.name ?? card.unit?.name ?? "Group", card.era?.name, card.name].filter(Boolean).join(" · ");

export const CARD_TYPES = ["ALBUM", "POB", "LUCKY_DRAW", "BROADCAST", "MD", "OTHER"];
export const CHANNELS = ["SHOPEE", "X", "INSTAGRAM", "DIRECT", "OTHER"];
export const EXPENSE_CATEGORIES = ["PACKAGING", "SHIPPING_SUPPLIES", "MARKETING", "OPERATIONAL", "PLATFORM", "OTHER"];
export const CONDITIONS = ["MINT", "LIKE_NEW", "GOOD", "FAIR", "DAMAGED"];
