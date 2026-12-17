type DecimalLike = { toString(): string } | number | string | null | undefined;

export function formatMoney(value: DecimalLike, currency = "USD"): string {
  if (value === null || value === undefined) return "—";
  const n = Number(value.toString());
  return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 2 }).format(n);
}

/** Validates a money string: positive, at most 2 decimals. Returns the normalised string. */
export function parseMoney(value: string): string | null {
  if (!/^\d{1,16}(\.\d{1,2})?$/.test(value)) return null;
  return value;
}
