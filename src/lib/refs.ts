// Reference number formats from the spec: "INF 0001/27", "PUR 0001/27", "PUR 0001/27-L1-03".

/** At least 4 digits; grows to 5+ after 9,999 in a year. */
export function formatRef(prefix: string, seq: number, year: number): string {
  return `${prefix} ${String(seq).padStart(4, "0")}/${String(year % 100).padStart(2, "0")}`;
}

export function formatEntryRef(purchaseRef: string, level: number, entryNo: number): string {
  return `${purchaseRef}-L${level}-${String(entryNo).padStart(2, "0")}`;
}
