import { createHash } from "crypto";
import { Types } from "mongoose";
import sanitizeHtml from "sanitize-html";

import { Listing } from "@/models/Listing";
import { AnalysisResult } from "@/models/AnalysisResult";
import { calcMedian, keywordFrequencyBulk, normalizeLocation } from "./listing-utils";
import { detectFsbo, fsboConfidence } from "./fsbo";
import { calculateOpportunity } from "./opportunity-score";
import type { ScrapedListing } from "./scraper";

export type AnalyzerFilters = {
  filterUrl: string;
  rawFilters?: Record<string, unknown>;
};

export type AnalyzerOptions = {
  persist?: boolean;
  userId: Types.ObjectId | string;
  analysisId?: Types.ObjectId | string;
};

export type AnalyzedListing = {
  title: string;
  price: number;
  area: number | null;
  pricePerSqm: number | null;
  fsbo: boolean;
  fsboConfidence: number;
  opportunityScore: number;
  isOpportunity: boolean;
  location: {
    city?: string | null;
    district?: string | null;
    neighborhood?: string | null;
    raw: string;
  };
  description: string | null;
  postedAt: string | null;
  url: string;
  sellerType?: "fsbo" | "agent" | "unknown";
};

export type AnalysisMetrics = {
  avgPrice: number;
  avgPricePerSqm: number;
  fsboRate: number;
  opportunityRate: number;
  keywordFrequency: Record<string, number>;
  trend: Array<{ date: string; average: number }>;
  priceDistribution: Array<{ bucket: string; count: number }>;
  regionalDensity: Array<{ label: string; count: number }>;
  totalListings: number;
  fsboCount: number;
  opportunityCount: number;
};

export type AnalysisPayload = {
  listings: AnalyzedListing[];
  metrics: AnalysisMetrics;
  analysisId?: string;
};

export async function analyzeListings(
  scraped: ScrapedListing[],
  filters: AnalyzerFilters,
  options: AnalyzerOptions
): Promise<AnalysisPayload> {
  const start = Date.now();
  const normalizedListings = scraped.map((item) => enrichListing(item));

  const metrics = computeMetrics(normalizedListings);

  let persistedAnalysisId: Types.ObjectId | null = null;

  if (options.persist) {
    const filterHash = hash(filters.filterUrl);
    const source = resolveSource(filters.filterUrl);
    const baseSet = {
      filters: {
        ...filters.rawFilters,
        filterHash,
      },
      metrics,
      durationMs: Date.now() - start,
      source,
      suspiciousCount: metrics.opportunityCount,
    };

    if (options.analysisId) {
      persistedAnalysisId = new Types.ObjectId(options.analysisId);
      await AnalysisResult.findByIdAndUpdate(options.analysisId, {
        $set: baseSet,
      });
    } else {
      const analysis = await AnalysisResult.create({
        userId: options.userId,
        filterUrl: filters.filterUrl,
        ...baseSet,
        status: "completed",
        progress: 100,
        stage: "Tamamlandı",
        startedAt: new Date(),
        completedAt: new Date(),
        aiSummary: null,
        aiNextActions: [],
        aiGeneratedAt: null,
        aiUsed: false,
      });
      persistedAnalysisId = analysis._id;
    }

    if (persistedAnalysisId) {
      const listingDocs = normalizedListings.map((listing) => ({
        userId: options.userId,
        analysisId: persistedAnalysisId,
        title: listing.title,
        description: listing.description ?? "",
        price: listing.price,
        area: listing.area,
        pricePerSqm: listing.pricePerSqm,
        location: listing.location.raw,
        city: listing.location.city,
        district: listing.location.district,
        neighborhood: listing.location.neighborhood,
        fsbo: listing.fsbo,
        fsboConfidence: listing.fsboConfidence,
        opportunityScore: listing.opportunityScore,
        postedAt: listing.postedAt ? new Date(listing.postedAt) : null,
        sourceUrl: listing.url,
        source,
        importedVia: "extension",
        keywords: Object.keys(metrics.keywordFrequency),
        filterHash,
      }));

      await Listing.insertMany(listingDocs, { ordered: false }).catch(() => {
        // uniq constraint yok; duplicate olursa yut
      });
    }
  }

  return {
    listings: normalizedListings,
    metrics,
    analysisId: persistedAnalysisId?.toString(),
  };
}

function enrichListing(item: ScrapedListing): AnalyzedListing {
  const fsbo = item.sellerType === "fsbo" || detectFsbo(item.description ?? "");
  const fsboScore = fsboConfidence(item.description ?? "");
  const locationLabel = item.location?.raw ?? "";
  const sanitizedDescription = sanitizeHtml(item.description ?? "", {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();

  return {
    title: sanitizeHtml(item.title ?? "", {
      allowedTags: [],
      allowedAttributes: {},
    }).trim() || "İsimsiz ilan",
    price: item.price,
    area: item.area,
    pricePerSqm: item.pricePerSqm,
    fsbo,
    fsboConfidence: fsboScore,
    opportunityScore: 0,
    isOpportunity: false,
    location: {
      city: item.location?.city ?? null,
      district: item.location?.district ?? null,
      neighborhood: item.location?.neighborhood ?? null,
      raw: locationLabel,
    },
    description: sanitizedDescription,
    postedAt: normalizePostedDate(item.postedAt),
    url: item.url,
    sellerType: item.sellerType,
  };
}

function computeMetrics(listings: AnalyzedListing[]): AnalysisMetrics {
  const total = listings.length;
  const avgPrice =
    total > 0
      ? Math.round(
          listings.reduce((sum, listing) => sum + listing.price, 0) / total
        )
      : 0;

  const pricePerSqmValues = listings
    .map((listing) => listing.pricePerSqm)
    .filter((value): value is number => value != null);
  const avgPricePerSqm =
    pricePerSqmValues.length > 0
      ? Math.round(
          pricePerSqmValues.reduce((sum, value) => sum + value, 0) /
            pricePerSqmValues.length
        )
      : 0;

  const fsboCount = listings.filter((listing) => listing.fsbo).length;
  const fsboRate = total > 0 ? Number((fsboCount / total).toFixed(2)) : 0;

  const opportunityResults = listings.map((listing) =>
    calculateOpportunity(listing.price, avgPrice)
  );

  listings.forEach((listing, index) => {
    const opportunity = opportunityResults[index];
    listing.isOpportunity = opportunity.isOpportunity;
    listing.opportunityScore = opportunity.score;
  });

  const opportunityCount = opportunityResults.filter(
    (result) => result.isOpportunity
  ).length;
  const opportunityRate =
    total > 0 ? Number((opportunityCount / total).toFixed(2)) : 0;

  const keywordFrequency = keywordFrequencyBulk(
    listings.map((listing) => listing.description)
  );

  const trend = buildTrend(listings);
  const priceDistribution = buildDistribution(listings);
  const regionalDensity = buildRegionalDensity(listings);

  return {
    avgPrice,
    avgPricePerSqm,
    fsboRate,
    opportunityRate,
    keywordFrequency,
    trend,
    priceDistribution,
    regionalDensity,
    totalListings: total,
    fsboCount,
    opportunityCount,
  };
}

function buildTrend(listings: AnalyzedListing[]) {
  const map = new Map<string, number[]>();
  listings.forEach((listing) => {
    if (!listing.postedAt) return;
    const bucket = listing.postedAt.slice(0, 10);
    if (!bucket) return;
    const existing = map.get(bucket) ?? [];
    existing.push(listing.price);
    map.set(bucket, existing);
  });

  return Array.from(map.entries())
    .map(([date, values]) => ({
      date,
      average:
        values.length > 0
          ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length)
          : 0,
    }))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(-30);
}

function buildDistribution(listings: AnalyzedListing[]) {
  const prices = listings.map((listing) => listing.price).sort((a, b) => a - b);
  if (!prices.length) {
    return [];
  }

  const median = calcMedian(prices);
  const min = prices[0];
  const max = prices[prices.length - 1];
  const step = Math.max(1, Math.round((max - min) / 5));

  const buckets: Array<{ bucket: string; count: number }> = [];

  for (let value = min; value <= max; value += step) {
    const upper = value + step;
    const label = `${formatCurrency(value)} - ${formatCurrency(upper)}`;
    const count = prices.filter((price) => price >= value && price < upper)
      .length;
    buckets.push({ bucket: label, count });
  }

  buckets.push({
    bucket: `>= ${formatCurrency(max)}`,
    count: prices.filter((price) => price >= max).length,
  });

  return buckets.map((bucket) =>
    bucket.count === 0 && bucket.bucket.includes(`${formatCurrency(median)}`)
      ? { ...bucket, count: 1 }
      : bucket
  );
}

function buildRegionalDensity(listings: AnalyzedListing[]) {
  const map = new Map<string, number>();
  listings.forEach((listing) => {
    const label = normalizeLocation(
      [listing.location.city, listing.location.district]
        .filter(Boolean)
        .join(" / ") || listing.location.raw
    );
    map.set(label, (map.get(label) ?? 0) + 1);
  });

  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

function normalizePostedDate(label: string | null) {
  if (!label) return null;
  const normalized = label.toLowerCase();
  const now = new Date();

  if (normalized.includes("bugün")) {
    return now.toISOString();
  }

  if (normalized.includes("dün")) {
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    return yesterday.toISOString();
  }

  const match = normalized.match(
    /(\d{1,2})\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s*(\d{4})?/
  );

  if (match) {
    const day = Number(match[1]);
    const month = monthToNumber(match[2]);
    const year = match[3] ? Number(match[3]) : now.getFullYear();
    if (!Number.isNaN(day) && !Number.isNaN(month)) {
      const date = new Date(year, month, day);
      return date.toISOString();
    }
  }

  return null;
}

function monthToNumber(month: string) {
  const months = [
    "ocak",
    "şubat",
    "mart",
    "nisan",
    "mayıs",
    "haziran",
    "temmuz",
    "ağustos",
    "eylül",
    "ekim",
    "kasım",
    "aralık",
  ];
  return months.indexOf(month);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value);
}

function hash(value: string) {
  return createHash("sha1").update(value).digest("hex");
}

export function resolveSource(url: string): "sahibinden" | "hepsiemlak" {
  const hostname = new URL(url).hostname;
  if (hostname.includes("sahibinden")) {
    return "sahibinden";
  }
  if (hostname.includes("hepsiemlak")) {
    return "hepsiemlak";
  }
  return "sahibinden";
}
