// Very large and very small numbers in words and powers of ten.
const rounded = (value, digits) => Number(value.toPrecision(digits));

// 1,400, then 570 million, 1.3 trillion.
export function large(value) {
  const [size, word] = [[1e12, " trillion"], [1e9, " billion"], [1e6, " million"], [1, ""]].find(([limit]) => value >= 0.9995 * limit) ?? [1, ""];
  return `${rounded(value / size, 2).toLocaleString("en-US")}${word}`;
}

// 1.7 × 10⁵⁴ and 2.8 × 10⁻²¹
export function power(value) {
  const [digits, ten] = value.toExponential(1).split("e");
  return `${digits} × 10${ten.replace("+", "").replace(/./g, (sign) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[sign] ?? "⁻")}`;
}
