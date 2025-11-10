const FSBO_KEYWORDS = [
  "sahibinden",
  "sahipten",
  "emlakçı aramasın",
  "araç takası yok",
  "komisyonsuz",
  "portföy değildir",
  "sahibinden satılık",
  "yetkili değil",
];

export function detectFsbo(text: string) {
  const normalized = normalize(text);
  return FSBO_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

export function fsboConfidence(text: string) {
  const normalized = normalize(text);
  const matches = FSBO_KEYWORDS.filter((keyword) =>
    normalized.includes(keyword)
  );
  if (!matches.length) {
    return 0;
  }

  const ratio = matches.length / FSBO_KEYWORDS.length;
  return Math.min(1, ratio + (normalized.includes("sahibinden") ? 0.4 : 0));
}

function normalize(value: string) {
  return (value ?? "").toLowerCase().replace(/\s+/g, " ").trim();
}

