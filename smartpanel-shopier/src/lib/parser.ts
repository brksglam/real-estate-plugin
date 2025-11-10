import sanitizeHtml from "sanitize-html";

export type SidepanelListingInput = {
  id?: string;
  title?: string;
  description?: string;
  price?: number | string | null;
  priceText?: string | null;
  currency?: string | null;
  location?: string | null;
  url?: string | null;
  containsNoAgentText?: boolean;
  isFsbo?: boolean;
  contact?: {
    phones?: string[] | null;
    names?: string[] | null;
  } | null;
};

export type NormalizedSidepanelListing = {
  id: string;
  title: string;
  description: string;
  price: number;
  priceText: string;
  currency: string;
  location: string;
  url: string | null;
  containsNoAgentText: boolean;
  isFsbo: boolean;
  contact: {
    phones: string[];
    names: string[];
  };
};

export type SidepanelStatistics = {
  total: number;
  averagePrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  fsboCount: number;
  belowAverageCount: number;
  stdDeviation: number;
  currency: string;
  generatedAt: string;
  fsboRate: number;
  belowAverageRate: number;
};

export type PriceDistributionBucket = {
  from: number;
  to: number;
  count: number;
};

export type LocationInsight = {
  location: string;
  averagePrice: number;
  deviationFromOverall: number;
  listingCount: number;
};

export type SidepanelAnalysis = {
  listings: NormalizedSidepanelListing[];
  stats: SidepanelStatistics;
  distribution: PriceDistributionBucket[];
  locationInsights: LocationInsight[];
};

export function analyzeSidepanelListings(
  listings: SidepanelListingInput[]
): SidepanelAnalysis {
  const normalizedListings = listings.map(normalizeListing).filter(Boolean);
  const prices = normalizedListings
    .map((listing) => listing.price)
    .filter((price) => Number.isFinite(price) && price > 0);

  const currency = resolveCurrency(normalizedListings);
  const averagePrice = calculateAverage(prices);
  const medianPrice = calculateMedian(prices);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const stdDeviation = calculateStdDeviation(prices, averagePrice);
  const belowAverageThreshold = averagePrice > 0 ? averagePrice * 0.8 : 0;
  const belowAverageCount = normalizedListings.filter(
    (listing) => listing.price > 0 && listing.price <= belowAverageThreshold
  ).length;
  const fsboCount = normalizedListings.filter((listing) => listing.isFsbo).length;
  const fsboRate = normalizedListings.length ? fsboCount / normalizedListings.length : 0;
  const belowAverageRate = normalizedListings.length
    ? belowAverageCount / normalizedListings.length
    : 0;

  const stats: SidepanelStatistics = {
    total: normalizedListings.length,
    averagePrice: Math.round(averagePrice),
    medianPrice: Math.round(medianPrice),
    minPrice: Math.round(minPrice),
    maxPrice: Math.round(maxPrice),
    fsboCount,
    belowAverageCount,
    stdDeviation: Math.round(stdDeviation),
    currency,
    generatedAt: new Date().toISOString(),
    fsboRate,
    belowAverageRate,
  };

  const distribution = buildPriceDistribution(prices);
  const locationInsights = buildLocationInsights(normalizedListings, averagePrice);

  return {
    listings: normalizedListings,
    stats,
    distribution,
    locationInsights,
  };
}

export function normalizeListing(
  listing: SidepanelListingInput
): NormalizedSidepanelListing {
  const title = sanitizeText(listing.title, 240);
  const description = sanitizeText(listing.description, 2000);
  const priceText = sanitizeText(listing.priceText, 160);
  const location = sanitizeText(listing.location, 220);
  const id = sanitizeText(listing.id, 120) || createStableId(title, priceText);
  const currency = normalizeCurrency(listing.currency, priceText);
  const price = parsePriceValue(listing.price ?? listing.priceText);
  const url = sanitizeUrl(listing.url);
  const phones = normalizeStringArray(listing.contact?.phones, 18);
  const names = normalizeStringArray(listing.contact?.names, 80);

  const combinedText = `${title} ${description}`;
  const containsNoAgent =
    typeof listing.containsNoAgentText === "boolean"
      ? listing.containsNoAgentText
      : detectNoAgentText(combinedText);
  const fsbo =
    typeof listing.isFsbo === "boolean"
      ? listing.isFsbo
      : detectFsboText(`${combinedText} ${names.join(" ")}`);

  return {
    id,
    title,
    description,
    price,
    priceText,
    currency,
    location,
    url,
    containsNoAgentText: containsNoAgent,
    isFsbo: fsbo,
    contact: {
      phones,
      names,
    },
  };
}

export function sanitizeText(value: unknown, maxLength = 255): string {
  if (!value) {
    return "";
  }
  const cleaned = sanitizeHtml(String(value), { allowedTags: [], allowedAttributes: {} })
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, Math.max(maxLength, 0));
}

export function parsePriceValue(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  const stringValue = String(value ?? "");
  const digits = stringValue
    .replace(/[^0-9.,]/g, "")
    .replace(/,(?=\d{3}(\D|$))/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "");
  const numeric = Number(digits);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function detectNoAgentText(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes("emlakçı aramasın") ||
    lower.includes("emlakci aramasin") ||
    lower.includes("emlakçı istemiyorum") ||
    lower.includes("emlakci istemiyorum") ||
    lower.includes("emlakçı aramayın")
  );
}

export function detectFsboText(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes("sahibinden") ||
    lower.includes("fsbo") ||
    lower.includes("mal sahibinden") ||
    lower.includes("ev sahibinden") ||
    lower.includes("sahibinden satılık")
  );
}

export function sanitizeUrl(value: unknown): string | null {
  if (!value) return null;
  try {
    const url = new URL(String(value));
    if (!["http:", "https:"].includes(url.protocol)) {
      return null;
    }
    return url.toString().slice(0, 2048);
  } catch {
    return null;
  }
}

function normalizeCurrency(currency: unknown, priceText: string): string {
  const normalized = String(currency || "").toUpperCase();
  if (normalized === "USD" || normalized === "EUR") {
    return normalized;
  }
  const upper = priceText.toUpperCase();
  if (upper.includes("USD") || upper.includes("$")) {
    return "USD";
  }
  if (upper.includes("EUR") || upper.includes("€")) {
    return "EUR";
  }
  return "TL";
}

function normalizeStringArray(values: unknown, maxLength: number): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  const seen = new Set<string>();
  values.forEach((value) => {
    const cleaned = sanitizeText(value, maxLength);
    if (cleaned) {
      seen.add(cleaned);
    }
  });
  return Array.from(seen).slice(0, 6);
}

function calculateAverage(values: number[]): number {
  if (!values.length) return 0;
  const total = values.reduce((sum, value) => sum + value, 0);
  return total / values.length;
}

function calculateMedian(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }
  return sorted[middle];
}

function calculateStdDeviation(values: number[], mean: number): number {
  if (!values.length || !mean) return 0;
  const variance =
    values.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

function resolveCurrency(listings: NormalizedSidepanelListing[]): string {
  const counts: Record<string, number> = {};
  listings.forEach((listing) => {
    counts[listing.currency] = (counts[listing.currency] || 0) + 1;
  });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return sorted.length ? sorted[0][0] : "TL";
}

function buildPriceDistribution(values: number[]): PriceDistributionBucket[] {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return [
      {
        from: Math.round(min),
        to: Math.round(max),
        count: values.length,
      },
    ];
  }
  const bucketCount = Math.min(6, Math.max(3, Math.ceil(values.length / 4)));
  const step = Math.max(1, Math.ceil((max - min) / bucketCount));
  const buckets: PriceDistributionBucket[] = [];
  for (let i = 0; i < bucketCount; i += 1) {
    const from = Math.round(min + i * step);
    const to = Math.round(i === bucketCount - 1 ? max : min + (i + 1) * step);
    buckets.push({ from, to, count: 0 });
  }
  values.forEach((value) => {
    const index = Math.min(
      buckets.length - 1,
      Math.floor((value - min) / step)
    );
    buckets[index].count += 1;
  });
  return buckets;
}

function buildLocationInsights(
  listings: NormalizedSidepanelListing[],
  overallAverage: number
): LocationInsight[] {
  const groups = new Map<
    string,
    {
      totalPrice: number;
      count: number;
    }
  >();

  listings.forEach((listing) => {
    if (!listing.location || listing.price <= 0) {
      return;
    }
    const key = normalizeLocation(listing.location);
    if (!key) {
      return;
    }
    const current = groups.get(key) || { totalPrice: 0, count: 0 };
    current.totalPrice += listing.price;
    current.count += 1;
    groups.set(key, current);
  });

  const insights: LocationInsight[] = [];
  groups.forEach((group, location) => {
    if (group.count === 0) {
      return;
    }
    const avg = group.totalPrice / group.count;
    insights.push({
      location,
      averagePrice: Math.round(avg),
      deviationFromOverall: overallAverage > 0 ? Math.round(avg - overallAverage) : 0,
      listingCount: group.count,
    });
  });

  return insights
    .sort((a, b) =>
      b.listingCount - a.listingCount ||
      Math.abs(b.deviationFromOverall) - Math.abs(a.deviationFromOverall)
    )
    .slice(0, 5);
}

function normalizeLocation(value: string): string {
  return value
    .split(/[\/,>-]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(" / ");
}

function createStableId(title: string, priceText: string): string {
  const base = `${title}-${priceText}`.replace(/[^a-z0-9]+/gi, "-");
  return base.slice(0, 64) || `listing-${Date.now()}`;
}
