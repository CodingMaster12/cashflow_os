/** Money stays text on this side. Nothing here does arithmetic. */

/** "24,000" or "$24,000.5" becomes "24000.50". Anything unclear returns null. */
export function readMoney(input: string): string | null {
  const t = input.trim().replace(/[−–]/g, "-").replace(/^(-?)\s*\$\s*/, "$1");
  const m = /^(-?)(\d{1,3}(?:,\d{3})+|\d{1,12})(?:\.(\d{0,2}))?$/.exec(t);
  if (!m) return null;
  const whole = m[2].replace(/,/g, "").replace(/^0+(?=\d)/, "");
  if (whole.length > 12) return null;
  const cents = (m[3] ?? "").padEnd(2, "0");
  return `${m[1] && !/^0+$/.test(whole + cents) ? "-" : ""}${whole}.${cents}`;
}

/** "24000.00" becomes "$24,000". Cents show only when there are some. */
export function showMoney(value: string, { plain = false } = {}): string {
  const [whole, cents = "00"] = value.replace("-", "").split(".");
  const text = whole.replace(/\B(?=(\d{3})+$)/g, ",") + (cents === "00" ? "" : `.${cents}`);
  return plain ? (value.startsWith("-") ? "-" : "") + text : (value.startsWith("-") ? "−" : "") + "$" + text;
}
