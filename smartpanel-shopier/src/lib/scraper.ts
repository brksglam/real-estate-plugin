import type { Browser, BrowserContext, Cookie, Page } from "playwright";
import { chromium } from "playwright";

export type ScrapedListing = {
  title: string;
  price: number;
  area: number | null;
  pricePerSqm: number | null;
  location: {
    city?: string | null;
    district?: string | null;
    neighborhood?: string | null;
    raw: string;
  };
  url: string;
  description: string | null;
  postedAt: string | null;
  gallery?: string[];
  sellerType?: "fsbo" | "agent" | "unknown";
};

export type ScrapeOptions = {
  pageLimit?: number;
  delayBetweenPagesMs?: number;
  cookies?: Cookie[];
  timeoutMs?: number;
};

const DEFAULT_PAGE_LIMIT = 2;
const DEFAULT_DELAY = 1200;
const MIN_REQUEST_DELAY_MS = 5000;

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Safari/605.1.15",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
];

let lastRequestTimestamp = 0;

export async function scrapeListingsFromFilter(
  filterUrl: string,
  options: ScrapeOptions = {}
): Promise<ScrapedListing[]> {
  validateUrl(filterUrl);

  const pageLimit = options.pageLimit ?? DEFAULT_PAGE_LIMIT;
  const delayMs = options.delayBetweenPagesMs ?? DEFAULT_DELAY;
  const timeout = options.timeoutMs ?? 25_000;

  const browser = await chromium.launch({
    headless: true,
  });

  try {
    const indices = Array.from({ length: pageLimit }, (_, index) => index);
    const results = await Promise.all(
      indices.map((pageIndex) =>
        scrapePage(browser, filterUrl, pageIndex, {
          cookies: options.cookies,
          timeout,
          delayMs,
        })
      )
    );
    return deduplicateListings(results.flat());
  } finally {
    await browser.close();
  }
}

type ScrapePageOptions = {
  cookies?: Cookie[];
  timeout: number;
  delayMs: number;
};

async function scrapePage(
  browser: Browser,
  filterUrl: string,
  pageIndex: number,
  options: ScrapePageOptions
) {
  const context = await browser.newContext({
    userAgent: pickUserAgent(),
    viewport: { width: 1365, height: 860 },
    locale: "tr-TR",
  });

  let page: Page | null = null;
  try {
    if (options.cookies?.length) {
      await context.addCookies(options.cookies);
    }

    page = await context.newPage();
    page.setDefaultTimeout(options.timeout);

    const pagedUrl = buildPagedUrl(filterUrl, pageIndex);

    await throttleRequests();
    await page.goto(pagedUrl, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");

    const listingChunk = await page.evaluate(scrapeFromDocument);
    listingChunk.forEach((item) => {
      if (item.pricePerSqm === null && item.area && item.price) {
        item.pricePerSqm = Math.round(item.price / item.area);
      }
    });

    await page.waitForTimeout(options.delayMs);

    return listingChunk;
  } finally {
    await page?.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

function validateUrl(url: string) {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.replace(/^www\./, "");
    if (
      hostname !== "sahibinden.com" &&
      hostname !== "hepsiemlak.com"
    ) {
      throw new Error();
    }
  } catch {
    throw new Error("Geçerli bir filtre URL'si girin.");
  }
}

function buildPagedUrl(url: string, pageIndex: number) {
  if (pageIndex === 0) {
    return url;
  }

  const parsed = new URL(url);

  if (parsed.hostname.includes("sahibinden.com")) {
    parsed.searchParams.set("pagingOffset", String(pageIndex));
  } else if (parsed.hostname.includes("hepsiemlak.com")) {
    parsed.searchParams.set("page", String(pageIndex + 1));
  } else {
    parsed.searchParams.set("page", String(pageIndex + 1));
  }

  return parsed.toString();
}

function deduplicateListings(listings: ScrapedListing[]) {
  const seen = new Set<string>();
  return listings.filter((listing) => {
    const key = listing.url ?? `${listing.title}-${listing.price}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function scrapeFromDocument(): ScrapedListing[] {
  const candidates: HTMLElement[] = Array.from(
    document.querySelectorAll<HTMLElement>(
      [
        "table.searchResultsTable tr.searchResultsItem",
        "[class*='listing'], [data-listing-id], article",
      ].join(",")
    )
  );

  if (!candidates.length) {
    return [];
  }

  return candidates
    .map((element) => {
      const link =
        element.querySelector<HTMLAnchorElement>("a[href*='ilan']") ??
        element.querySelector<HTMLAnchorElement>("a[href]");

      const title =
        (link?.textContent ?? element.innerText ?? "").trim() || "İsimsiz ilan";

      const priceText =
        element.querySelector<HTMLElement>("[class*='price']")?.textContent ??
        element.querySelector<HTMLElement>("[data-testid*='price']")?.textContent ??
        "";
      const price = parsePrice(priceText);

      const areaText =
        element.querySelector<HTMLElement>("[class*='squareMeter']")?.textContent ??
        element.querySelector<HTMLElement>("td:nth-child(5)")?.textContent ??
        "";
      const area = parseArea(areaText);

      const locationText =
        element.querySelector<HTMLElement>("[class*='location']")?.textContent ??
        element.querySelector<HTMLElement>("td:nth-child(2)")?.textContent ??
        "";

      const cityDistrict = parseLocation(locationText);

      const description =
        element.querySelector<HTMLElement>("[class*='description']")?.textContent ??
        element.querySelector<HTMLElement>("[data-testid*='description']")?.textContent ??
        null;

      const dateText =
        element.querySelector<HTMLElement>("[class*='date']")?.textContent ??
        element.querySelector<HTMLElement>("td:nth-child(3)")?.textContent ??
        null;

      const sellerLabel =
        element.querySelector<HTMLElement>("[class*='seller']")?.textContent ??
        element.querySelector<HTMLElement>("[class*='store']")?.textContent ??
        null;

      const gallery = Array.from(
        element.querySelectorAll<HTMLImageElement>("img[src]")
      )
        .slice(0, 4)
        .map((img) => img.src);

      const url = link ? new URL(link.href, window.location.origin).toString() : window.location.href;

      return {
        title: title.trim(),
        price,
        area: area ?? null,
        pricePerSqm:
          area && price ? Math.round(price / area) : null,
        location: {
          city: cityDistrict.city,
          district: cityDistrict.district,
          neighborhood: cityDistrict.neighborhood,
          raw: locationText.trim(),
        },
        url,
        description: description?.trim() ?? null,
        postedAt: dateText?.trim() ?? null,
        gallery,
        sellerType: sellerLabel
          ? sellerLabel.toLowerCase().includes("sahibinden")
            ? "fsbo"
            : sellerLabel.toLowerCase().includes("emlak")
              ? "agent"
              : "unknown"
          : "unknown",
      };
    })
    .filter((listing) => listing.price > 0);
}

function parsePrice(raw: string | null) {
  const numeric = (raw ?? "").replace(/[^\d]/g, "");
  const value = Number(numeric);
  return Number.isFinite(value) ? value : 0;
}

function parseArea(raw: string | null) {
  if (!raw) return null;
  const match = raw.match(/(\d{2,4})\s*(m2|m\u00b2|m²)/i) ?? raw.match(/(\d{2,4})/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function parseLocation(raw: string | null) {
  if (!raw) {
    return { city: null, district: null, neighborhood: null };
  }

  const parts = raw
    .replace(/\s+/g, " ")
    .trim()
    .split(/[,-]/)
    .map((part) => part.trim())
    .filter(Boolean);

  return {
    city: parts[0] ?? null,
    district: parts[1] ?? null,
    neighborhood: parts[2] ?? null,
  };
}

function pickUserAgent() {
  const index = Math.floor(Math.random() * USER_AGENTS.length);
  return USER_AGENTS[index];
}

async function throttleRequests() {
  const now = Date.now();
  const elapsed = now - lastRequestTimestamp;
  if (elapsed < MIN_REQUEST_DELAY_MS) {
    await delay(MIN_REQUEST_DELAY_MS - elapsed);
  }
  lastRequestTimestamp = Date.now();
}

function delay(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

