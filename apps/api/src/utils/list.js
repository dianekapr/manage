/** `sort` is "key" or "-key"; only keys in `sorts` are accepted. */
export function orderBy(sort, sorts, fallback) {
  const value = sort ?? fallback;
  const desc = value.startsWith("-");
  const build = sorts[desc ? value.slice(1) : value] ?? sorts[fallback.replace("-", "")];
  return [build(desc ? "desc" : "asc"), { id: "asc" }];
}

export async function paginate(model, { page, pageSize }, args) {
  const [data, total] = await Promise.all([
    model.findMany({ ...args, skip: (page - 1) * pageSize, take: pageSize }),
    model.count({ where: args.where }),
  ]);
  return { data, meta: { page, pageSize, total } };
}

export const contains = (value) => ({ contains: value, mode: "insensitive" });
