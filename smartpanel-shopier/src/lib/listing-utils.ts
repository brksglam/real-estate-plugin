const STOP_WORDS = new Set([
  "ve",
  "ile",
  "bir",
  "olan",
  "olan",
  "daire",
  "satılık",
  "kiralık",
  "arsa",
  "ev",
  "için",
  "çok",
  "gibi",
  "bu",
  "ile",
  "metre",
  "metrekare",
  "konut",
  "emlak",
  "lüks",
  "kombili",
  "acil",
]);

export function normalizeLocation(rawLocation?: string | null) {
  if (!rawLocation) return "Bilinmiyor";
  return rawLocation
    .split(/[\\/,-]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(" / ")
    .trim() || "Bilinmiyor";
}

export function calcMedian(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function keywordFrequencyBulk(descriptions: Array<string | null>) {
  const frequency = new Map<string, number>();
  descriptions.forEach((description) => {
    tokenize(description).forEach((token) => {
      frequency.set(token, (frequency.get(token) ?? 0) + 1);
    });
  });

  return Array.from(frequency.entries())
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
    .reduce<Record<string, number>>((acc, [token, count]) => {
      acc[token] = count;
      return acc;
    }, {});
}

function tokenize(text?: string | null) {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-zA-Zığüşöçı0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (token) =>
        token.length > 3 && token.length < 20 && !STOP_WORDS.has(token)
    );
}

