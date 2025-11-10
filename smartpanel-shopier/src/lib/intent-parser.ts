import { AnalysisFilters } from "./analyzer";

const CATEGORY_KEYWORDS: Record<string, string> = {
  arsa: "arsa",
  daire: "daire",
  konut: "daire",
  ofis: "ofis",
  villa: "villa",
  dükkan: "dükkan",
};

const KEYWORD_ALIASES: Record<string, string[]> = {
  luks: ["lüks", "lux"],
  firsat: ["fırsat", "ucuz", "uygun", "değerinin altında"],
  yatirim: ["yatırım", "yatırımlık"],
};

export type IntentFocus = {
  highlightDeals?: boolean;
  onlyFsbo?: boolean;
  excludeFsbo?: boolean;
  category?: string | null;
  keywords?: string[];
};

export type IntentParseResult = {
  intent: string;
  filters: AnalysisFilters;
  focus: IntentFocus;
};

export function parseNaturalLanguageIntent(query: string): IntentParseResult {
  const normalized = (query ?? "").toLowerCase();
  const filters: AnalysisFilters = {};
  const focus: IntentFocus = {};

  if (/\bemlakçı\s+aramasın\b/.test(normalized) || normalized.includes("fsbo dışı")) {
    filters.exclude_fsbo = true;
    focus.excludeFsbo = true;
  }

  if (/\bsahibinden\b/.test(normalized) && !filters.exclude_fsbo) {
    focus.onlyFsbo = true;
  }

  const priceMatches = Array.from(
    normalized.matchAll(
      /(\d+(?:[.,]\d+)?)\s*(milyon|m|bin|k)?\s*(tl|₺)?\s*(?:altı|altında|üstü|üzerinde|arası|civarında)?/g
    )
  );

  priceMatches.forEach((match) => {
    const rawValue = match[1];
    const unit = match[2];
    const modifier = match[0];

    const numeric = parseNumberWithUnit(rawValue, unit);

    if (modifier.includes("alt") || modifier.includes("max") || modifier.includes("üstünde değil")) {
      filters.max_price = Math.min(filters.max_price ?? Number.MAX_SAFE_INTEGER, numeric);
    } else if (modifier.includes("üst") || modifier.includes("min") || modifier.includes("üzerinde")) {
      filters.min_price = Math.max(filters.min_price ?? 0, numeric);
    } else if (!filters.max_price) {
      filters.max_price = numeric;
    }
  });

  Object.entries(CATEGORY_KEYWORDS).forEach(([category, keyword]) => {
    if (normalized.includes(keyword)) {
      filters.category = category;
      focus.category = category;
    }
  });

  const matchedKeywords = new Set<string>();
  Object.entries(KEYWORD_ALIASES).forEach(([canonical, words]) => {
    if (words.some((word) => normalized.includes(word))) {
      matchedKeywords.add(canonical);
    }
  });

  if (matchedKeywords.size > 0) {
    filters.keywords = Array.from(matchedKeywords);
    focus.keywords = Array.from(matchedKeywords);
  }

  if (["fırsat", "ucuz", "uygun"].some((kw) => normalized.includes(kw))) {
    focus.highlightDeals = true;
  }

  if (!filters.min_price && normalized.includes("en az")) {
    filters.min_price = extractNearestNumber(normalized, "en az");
  }

  if (!filters.max_price && normalized.includes("en fazla")) {
    filters.max_price = extractNearestNumber(normalized, "en fazla");
  }

  return {
    intent: query.trim(),
    filters,
    focus,
  };
}

function parseNumberWithUnit(value: string, unit?: string) {
  const numeric = parseFloat(value.replace(",", "."));
  if (!unit) return Math.round(numeric);
  if (unit.startsWith("m")) {
    return Math.round(numeric * 1_000_000);
  }
  if (unit.startsWith("k") || unit.startsWith("b")) {
    return Math.round(numeric * 1_000);
  }
  return Math.round(numeric);
}

function extractNearestNumber(text: string, anchor: string) {
  const anchorIndex = text.indexOf(anchor);
  if (anchorIndex === -1) return 0;
  const snippet = text.slice(anchorIndex, anchorIndex + 40);
  const match = snippet.match(/(\d+(?:[.,]\d+)?)\s*(milyon|m|bin|k)?/);
  if (!match) return 0;
  return parseNumberWithUnit(match[1], match[2]);
}

