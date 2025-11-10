(function () {
  const MESSAGE_TYPE = "smartpanel-scrape";
  const MAX_LISTINGS = 20;
  const HIGHLIGHT_STYLE_ID = "smartpanel-highlight-style";

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== MESSAGE_TYPE) {
      return undefined;
    }

    try {
      const options = sanitizeOptions(message.options);
      const result = scrapeAndFilterListings(options);
      sendResponse({ ok: true, result });
    } catch (error) {
      console.error("[SmartPanel] içerik hatası:", error);
      const messageText =
        error instanceof Error ? error.message : "İlanlar analiz edilemedi.";
      sendResponse({ ok: false, error: messageText });
    }

    return true;
  });

  function sanitizeOptions(rawOptions) {
    const options = rawOptions && typeof rawOptions === "object" ? rawOptions : {};
    return {
      noAgentOnly: Boolean(options.noAgentOnly),
      missingNoAgentOnly: Boolean(options.missingNoAgentOnly),
      highlightDeals: options.highlightDeals !== false,
      collectContacts: options.collectContacts !== false,
      markFsbo: Boolean(options.markFsbo),
      comparePrices: options.comparePrices !== false,
      saveList: Boolean(options.saveList),
    };
  }

  function scrapeAndFilterListings(options) {
    const elements = collectListingElements().slice(0, MAX_LISTINGS);
    if (elements.length === 0) {
      throw new Error("İlan listesi bulunamadı. Lütfen filtrelenmiş bir sayfa açın.");
    }

    const entries = elements
      .map((element) => {
        const listing = extractListingFromElement(element, options.collectContacts);
        if (!listing) return null;
        return { element, listing };
      })
      .filter(Boolean);

    const baseListings = entries.map((entry) => entry.listing);
    const stats = buildStatistics(baseListings, options);

    const enriched = entries.map((entry) => {
      const listing = enrichListing(entry.listing, stats, options);
      entry.listing = listing;
      return listing;
    });

    const filtered = filterListings(enriched, options);
    applyHighlighting(entries, options, filtered);

    const statsWithFiltered = { ...stats, filtered: filtered.length };

    return {
      listings: filtered,
      stats: statsWithFiltered,
    };
  }

  function collectListingElements() {
    const selectors = [
      "[data-testid='searchResults'] article",
      "[data-testid='listing']",
      "[class*='searchResultsItem']",
      "[class*='listing']",
      "[class*='ResultItem']",
      "li[class*='result'], li[class*='Result']",
      "article",
    ];

    const elements = new Set();
    selectors.forEach((selector) => {
      document.querySelectorAll(selector).forEach((element) => {
        if (isListingElement(element)) {
          elements.add(element);
        }
      });
    });

    return Array.from(elements);
  }

  function isListingElement(element) {
    if (!element) return false;
    const text = cleanText(element.textContent || "");
    const hasPrice = /\d{2,3}[\.\s]?\d{3}/.test(text);
    const hasLink = Boolean(
      element.querySelector(
        "a[href*='ilan'], a[href*='sahibinden.com'], a[href*='hepsiemlak.com']"
      )
    );
    return hasPrice && hasLink;
  }

  function extractListingFromElement(element, collectContacts) {
    const title = truncate(cleanText(findFirstText(element, [
      "[data-testid='title']",
      "h3",
      "h2",
      "a[title]",
      "a strong",
      "[class*='title']",
    ])), 220);

    const priceText = truncate(cleanText(findFirstText(element, [
      "[data-testid='price']",
      "[class*='price']",
      "[class*='Price']",
      "strong.price",
      "span.price",
    ])), 120);

    const price = parsePrice(priceText);
    const currency = detectCurrency(priceText);

    const location = truncate(cleanText(findFirstText(element, [
      "[data-testid='address']",
      "[class*='location']",
      "[class*='Location']",
      "[class*='city']",
      "[class*='district']",
    ])), 160);

    const description = truncate(
      cleanText(
        findFirstText(element, [
          "[data-testid='description']",
          "[class*='summary']",
          "[class*='Description']",
          "[class*='detail']",
        ]) || element.getAttribute("data-description") || ""
      ),
      600
    );

    const ownerText = truncate(
      cleanText(
        findFirstText(element, [
          "[data-testid='owner']",
          "[class*='owner']",
          "[class*='seller']",
          "[class*='office']",
        ])
      ),
      160
    );

    const linkElement = element.querySelector("a[href*='ilan']") || element.querySelector("a[href]");
    const url = linkElement ? sanitizeUrl(linkElement.href) : null;
    const listingId = element.getAttribute("data-id") || extractListingId(url);

    const combinedText = `${title} ${description} ${ownerText}`.toLowerCase();
    const containsNoAgentText = detectNoAgent(combinedText);
    const isFsbo = containsNoAgentText || detectFsbo(combinedText);

    const contact = collectContacts ? collectContactInfo(element) : { phones: [], names: [] };

    return {
      id: truncate(listingId || `${Date.now()}-${Math.random()}`, 80),
      title,
      price,
      priceText,
      currency,
      location,
      description,
      url,
      containsNoAgentText,
      ownerText,
      isFsbo,
      contact,
    };
  }

  function enrichListing(listing, stats, options) {
    const result = { ...listing };
    const threshold = stats.averagePrice > 0 ? stats.averagePrice * 0.8 : 0;
    result.belowAverage =
      options.highlightDeals && stats.averagePrice > 0 && listing.price > 0
        ? listing.price <= threshold
        : false;
    result.missingNoAgentText = !listing.containsNoAgentText;
    result.currency = listing.currency || stats.currency || "TL";

    if (options.comparePrices && stats.averagePrice > 0 && listing.price > 0) {
      const diff = listing.price - stats.averagePrice;
      result.priceDifference = diff;
      result.priceDifferencePercent = diff / stats.averagePrice;
    }

    if (!options.collectContacts) {
      result.contact = { phones: [], names: [] };
    }

    if (!options.markFsbo) {
      result.isFsbo = false;
    }

    return result;
  }

  function filterListings(listings, options) {
    let filtered = listings;
    if (options.noAgentOnly && !options.missingNoAgentOnly) {
      filtered = filtered.filter((listing) => listing.containsNoAgentText);
    } else if (options.missingNoAgentOnly && !options.noAgentOnly) {
      filtered = filtered.filter((listing) => !listing.containsNoAgentText);
    }
    return filtered;
  }

  function buildStatistics(listings, options) {
    const prices = listings
      .map((listing) => listing.price)
      .filter((price) => Number.isFinite(price) && price > 0);

    const total = listings.length;
    const fsboCount = listings.filter((listing) => listing.isFsbo).length;
    const currency = listings.find((listing) => listing.currency)?.currency || "TL";

    const averagePrice = prices.length
      ? prices.reduce((sum, price) => sum + price, 0) / prices.length
      : 0;

    const sortedPrices = [...prices].sort((a, b) => a - b);
    const medianPrice = sortedPrices.length
      ? sortedPrices[Math.floor(sortedPrices.length / 2)]
      : 0;

    const minPrice = sortedPrices.length ? sortedPrices[0] : 0;
    const maxPrice = sortedPrices.length ? sortedPrices[sortedPrices.length - 1] : 0;
    const dealCount = options.highlightDeals
      ? listings.filter((listing) => listing.price > 0 && listing.price <= averagePrice * 0.8).length
      : 0;

    const stdDeviation = calculateStdDeviation(prices, averagePrice);
    const fsboRate = total > 0 ? fsboCount / total : 0;
    const dealRate = total > 0 ? dealCount / total : 0;

    return {
      total,
      filtered: total,
      currency,
      averagePrice: Math.round(averagePrice),
      medianPrice: Math.round(medianPrice),
      minPrice: Math.round(minPrice),
      maxPrice: Math.round(maxPrice),
      fsboCount,
      dealCount,
      stdDeviation: Math.round(stdDeviation),
      fsboRate,
      dealRate,
      generatedAt: new Date().toISOString(),
    };
  }

  function calculateStdDeviation(values, mean) {
    if (!values.length || !mean) return 0;
    const variance =
      values.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }

  function findFirstText(element, selectors) {
    for (const selector of selectors) {
      const target = element.querySelector(selector);
      if (target?.textContent) {
        return target.textContent;
      }
    }
    return "";
  }

  function parsePrice(value) {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : 0;
    }
    const digits = (value || "")
      .toString()
      .replace(/[^0-9.,]/g, "")
      .replace(/,(\d{3})/g, "$1")
      .replace(/\.(?=\d{3})/g, "");
    const numeric = Number(digits);
    return Number.isFinite(numeric) ? numeric : 0;
  }

  function detectCurrency(priceText) {
    const text = (priceText || "").toUpperCase();
    if (text.includes("USD") || text.includes("$")) {
      return "USD";
    }
    if (text.includes("EUR") || text.includes("€")) {
      return "EUR";
    }
    return "TL";
  }

  function detectNoAgent(text) {
    if (!text) return false;
    const lower = text.toLowerCase();
    return (
      lower.includes("emlakçı aramasın") ||
      lower.includes("emlakçi aramasın") ||
      lower.includes("emlakçı istemiyorum") ||
      lower.includes("emlakcı aramasın") ||
      lower.includes("sadece sahibinden")
    );
  }

  function detectFsbo(text) {
    if (!text) return false;
    const lower = text.toLowerCase();
    return (
      lower.includes("sahibinden") ||
      lower.includes("fsbo") ||
      lower.includes("mal sahibinden") ||
      lower.includes("ev sahibinden")
    );
  }

  function collectContactInfo(element) {
    const phones = new Set();
    const names = new Set();

    element.querySelectorAll("a[href^='tel']").forEach((anchor) => {
      const href = anchor.getAttribute("href");
      const phone = normalizePhone(href ? href.replace(/^tel:/i, "") : "");
      if (phone) phones.add(phone);
    });

    element
      .querySelectorAll("[data-phone], [data-phone-number], [data-contact-phone], [class*='phone']")
      .forEach((node) => {
        const phone = normalizePhone(node.getAttribute("data-phone") || node.textContent || "");
        if (phone) phones.add(phone);
      });

    element
      .querySelectorAll("[data-owner-name], [data-agent-name], [class*='owner'], [class*='seller']")
      .forEach((node) => {
        const name = truncate(cleanText(node.textContent || ""), 80);
        if (name) names.add(name);
      });

    return {
      phones: Array.from(phones).map(truncatePhone),
      names: Array.from(names),
    };
  }

  function normalizePhone(value) {
    const digits = (value || "").replace(/[^0-9+]/g, "");
    if (digits.length < 7) return "";
    return digits.startsWith("0") && digits.length === 11 ? `+90${digits.slice(1)}` : digits;
  }

  function truncatePhone(phone) {
    return phone.slice(0, 16);
  }

  function extractListingId(url) {
    if (!url) return "";
    const match = url.match(/(\d{6,})/);
    return match ? match[1] : "";
  }

  function sanitizeUrl(url) {
    try {
      const parsed = new URL(url, window.location.origin);
      if (!/^(https?:)$/.test(parsed.protocol)) {
        return null;
      }
      return parsed.href;
    } catch {
      return null;
    }
  }

  function cleanText(value) {
    return (value || "")
      .toString()
      .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function truncate(value, maxLength) {
    if (!value) return "";
    if (value.length <= maxLength) return value;
    return value.slice(0, maxLength - 1) + "…";
  }

  function applyHighlighting(entries, options, filteredListings) {
    ensureHighlightStyles();
    const filteredIds = new Set((filteredListings || []).map((listing) => listing.id));
    const shouldDim = Boolean(options.noAgentOnly || options.missingNoAgentOnly);

    entries.forEach(({ element, listing }) => {
      resetHighlight(element);

      if (shouldDim && !filteredIds.has(listing.id)) {
        element.classList.add("smartpanel-dimmed");
      }

      const badges = [];
      if (listing.containsNoAgentText) {
        badges.push({ text: "Emlakçı aramasın", variant: "success" });
      }
      if (options.markFsbo && listing.isFsbo) {
        badges.push({ text: "FSBO", variant: "success" });
      }
      if (options.highlightDeals && listing.belowAverage) {
        badges.push({ text: "%20 altı", variant: "warning" });
      }
      if (options.missingNoAgentOnly && listing.missingNoAgentText) {
        badges.push({ text: "Arama notu yok", variant: "warning" });
      }

      if (!badges.length && !(shouldDim && filteredIds.has(listing.id))) {
        return;
      }

      const computed = window.getComputedStyle(element);
      if (computed.position === "static") {
        if (!element.dataset.smartpanelOriginalPosition) {
          element.dataset.smartpanelOriginalPosition = element.style.position || "";
        }
        element.style.position = "relative";
      }

      element.classList.add("smartpanel-highlighted");

      if (badges.length) {
        const overlay = document.createElement("div");
        overlay.className = "smartpanel-overlay";
        badges.forEach((badge) => {
          const span = document.createElement("span");
          span.className = `smartpanel-overlay-badge smartpanel-${badge.variant}`;
          span.textContent = sanitizeBadgeText(badge.text);
          overlay.appendChild(span);
        });
        element.appendChild(overlay);
      }
    });
  }

  function ensureHighlightStyles() {
    if (document.getElementById(HIGHLIGHT_STYLE_ID)) {
      return;
    }
    const style = document.createElement("style");
    style.id = HIGHLIGHT_STYLE_ID;
    style.textContent = `
      .smartpanel-highlighted {
        outline: 2px solid rgba(14, 165, 233, 0.9) !important;
        border-radius: 12px !important;
        box-shadow: 0 0 0 2px rgba(14, 165, 233, 0.25) !important;
        transition: outline-color 0.2s ease, box-shadow 0.2s ease;
      }
      .smartpanel-highlighted:hover {
        outline-color: rgba(94, 234, 212, 0.9) !important;
        box-shadow: 0 0 0 2px rgba(94, 234, 212, 0.25) !important;
      }
      .smartpanel-overlay {
        position: absolute;
        top: 8px;
        right: 8px;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        z-index: 2147483647;
        pointer-events: none;
      }
      .smartpanel-overlay-badge {
        background: rgba(15, 23, 42, 0.92);
        color: #38bdf8;
        border: 1px solid rgba(56, 189, 248, 0.6);
        font-size: 11px;
        font-family: "Inter", "Segoe UI", sans-serif;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        padding: 2px 8px;
        border-radius: 999px;
      }
      .smartpanel-overlay-badge.smartpanel-success {
        color: #34d399;
        border-color: rgba(52, 211, 153, 0.6);
      }
      .smartpanel-overlay-badge.smartpanel-warning {
        color: #facc15;
        border-color: rgba(250, 204, 21, 0.6);
      }
      .smartpanel-dimmed {
        opacity: 0.45 !important;
        filter: grayscale(0.7);
      }
    `;
    document.head.appendChild(style);
  }

  function resetHighlight(element) {
    if (!element) return;
    element.classList.remove("smartpanel-highlighted", "smartpanel-dimmed");
    const overlay = element.querySelector(".smartpanel-overlay");
    if (overlay) {
      overlay.remove();
    }
    if (element.dataset.smartpanelOriginalPosition !== undefined) {
      element.style.position = element.dataset.smartpanelOriginalPosition || "";
      delete element.dataset.smartpanelOriginalPosition;
    }
  }

  function sanitizeBadgeText(value) {
    return String(value || "")
      .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
})();
