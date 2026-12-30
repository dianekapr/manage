function cell(value) {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  // Stop spreadsheets from treating user text as a formula.
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** columns: [[header, (row) => value]] */
export const toCsv = (columns, rows) =>
  [columns.map(([h]) => cell(h)), ...rows.map((row) => columns.map(([, get]) => cell(get(row))))]
    .map((line) => line.join(","))
    .join("\r\n");

export function sendCsv(res, name, columns, rows) {
  res.set("Content-Disposition", `attachment; filename="${name}.csv"`);
  res.type("text/csv").send(`\uFEFF${toCsv(columns, rows)}`);
}
