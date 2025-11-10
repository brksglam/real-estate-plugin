const DEFAULT_OPTIONS = {
  noAgentOnly: false,
  missingNoAgentOnly: false,
  highlightDeals: true,
  collectContacts: true,
  markFsbo: false,
  comparePrices: true,
  saveList: false,
};

const STORAGE_KEY = "smartpanelSidebarOptions";
const API_ENDPOINT = "https://smartpanel.app/api/sidepanel/analyze";

let currentResults = null;

document.addEventListener("DOMContentLoaded", () => {
  restoreOptions().catch((error) =>
    console.error("SmartPanel options could not be restored", error)
  );
  document.getElementById("analyze").addEventListener("click", handleAnalyze);
  document
    .getElementById("export-csv")
    .addEventListener("click", () => handleExport("csv"));
  document
    .getElementById("export-pdf")
    .addEventListener("click", () => handleExport("pdf"));
});

async function restoreOptions() {
  const stored = await chrome.storage.sync.get(STORAGE_KEY);
  const options = { ...DEFAULT_OPTIONS, ...(stored?.[STORAGE_KEY] || {}) };
  setCheckbox("option-no-agent", options.noAgentOnly);
  setCheckbox("option-no-agent-missing", options.missingNoAgentOnly);
  setCheckbox("option-deals", options.highlightDeals);
  setCheckbox("option-contact", options.collectContacts);
  setCheckbox("option-fsbo", options.markFsbo);
  setCheckbox("option-compare", options.comparePrices);
  setCheckbox("option-save", options.saveList);
}

function getOptionsFromUi() {
  return {
    noAgentOnly: getCheckbox("option-no-agent"),
    missingNoAgentOnly: getCheckbox("option-no-agent-missing"),
    highlightDeals: getCheckbox("option-deals"),
    collectContacts: getCheckbox("option-contact"),
    markFsbo: getCheckbox("option-fsbo"),
    comparePrices: getCheckbox("option-compare"),
    saveList: getCheckbox("option-save"),
  };
}

async function handleAnalyze() {
  const analyzeButton = document.getElementById("analyze");
  setStatus("İlanlar taranıyor...", "loading");
  analyzeButton.disabled = true;

  const options = getOptionsFromUi();
  await chrome.storage.sync.set({ [STORAGE_KEY]: options });

  try {
    const targetTab = await resolveTargetTab();

    if (!targetTab?.id) {
      throw new Error("Analiz edilecek bir ilan sekmesi bulunamadı.");
    }

    const response = await sendScrapeMessage(targetTab.id, options);
    if (!response?.ok) {
      const errorMessage = sanitizeString(response?.error || "Analiz başarısız oldu");
      throw new Error(errorMessage);
    }

    currentResults = response.result;

    renderMetrics(currentResults?.stats || null);
    renderListings(currentResults?.listings || []);

    const total = currentResults?.stats?.total || 0;
    setStatus(`${total} ilan analiz edildi.`, "success");

    if (options.saveList) {
      await sendResultsToApi(currentResults);
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Beklenmeyen bir hata oluştu.";
    console.error("SmartPanel analyze error", error);
    setStatus(message, "error");
  } finally {
    analyzeButton.disabled = false;
  }
}

async function resolveTargetTab() {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
    windowType: "normal",
  });
  if (activeTab && isSupportedListingUrl(activeTab.url)) {
    return activeTab;
  }

  const allTabs = await chrome.tabs.query({ windowType: "normal" });
  return allTabs.find((tab) => isSupportedListingUrl(tab.url));
}

function isSupportedListingUrl(url) {
  if (!url) return false;
  return /https:\/\/(www\.)?(sahibinden|hepsiemlak)\.com\//.test(url);
}

async function sendScrapeMessage(tabId, options) {
  return new Promise((resolve) => {
    try {
      chrome.tabs.sendMessage(
        tabId,
        { type: "smartpanel-scrape", options },
        (response) => {
          const lastError = chrome.runtime.lastError;
          if (lastError) {
            resolve({ ok: false, error: lastError.message });
            return;
          }
          resolve(response);
        }
      );
    } catch (error) {
      resolve({ ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });
}

function setStatus(text, mode) {
  const status = document.getElementById("status");
  const sanitized = sanitizeString(text);
  status.textContent = sanitized;
  status.style.color =
    mode === "success"
      ? "#34d399"
      : mode === "error"
      ? "#f87171"
      : "#94a3b8";
}

function renderMetrics(stats) {
  const card = document.getElementById("metrics-card");
  const container = document.getElementById("metrics");
  container.innerHTML = "";
  if (!stats) {
    card.hidden = true;
    return;
  }
  const entries = [
    { label: "Toplam", value: stats.total },
    { label: "Filtrelenen", value: stats.filtered },
    {
      label: "Ortalama",
      value: formatCurrency(stats.averagePrice, stats.currency),
    },
    {
      label: "Medyan",
      value: formatCurrency(stats.medianPrice, stats.currency),
    },
    {
      label: "Std Sapma",
      value: formatCurrency(stats.stdDeviation, stats.currency),
    },
    {
      label: "FSBO",
      value: formatCountWithRate(stats.fsboCount, stats.fsboRate),
    },
    {
      label: "Fırsat",
      value: formatCountWithRate(stats.dealCount, stats.dealRate),
    },
  ];

  entries.forEach((entry) => {
    const metric = document.createElement("div");
    metric.className = "metric";

    const label = document.createElement("span");
    label.className = "label";
    label.textContent = sanitizeString(entry.label);
    metric.appendChild(label);

    const value = document.createElement("span");
    value.className = "value";
    value.textContent = sanitizeString(String(entry.value ?? "-"));
    metric.appendChild(value);

    container.appendChild(metric);
  });

  card.hidden = false;
}

function renderListings(listings) {
  const card = document.getElementById("results-card");
  const container = document.getElementById("results");
  container.innerHTML = "";

  if (!Array.isArray(listings) || listings.length === 0) {
    card.hidden = true;
    return;
  }

  listings.forEach((listing) => {
    const item = document.createElement("article");
    item.className = "listing";

    const title = document.createElement("strong");
    title.textContent = sanitizeString(listing.title || "Başlıksız ilan");
    item.appendChild(title);

    const price = document.createElement("span");
    price.textContent = formatCurrency(listing.price, listing.currency || "TL");
    item.appendChild(price);

    const location = document.createElement("span");
    location.className = "status";
    location.textContent = sanitizeString(listing.location || "");
    item.appendChild(location);

    if (listing.containsNoAgentText) {
      const badge = createBadge("Emlakçı aramasın", "badge-success");
      item.appendChild(badge);
    }

    if (listing.missingNoAgentText) {
      const badge = createBadge("Arama notu yok", "badge-danger");
      item.appendChild(badge);
    }

    if (listing.isFsbo) {
      const badge = createBadge("FSBO", "badge-success");
      item.appendChild(badge);
    }

    if (listing.belowAverage) {
      const badge = createBadge("%20 altında", "badge-success");
      item.appendChild(badge);
    }

    if (listing.contact && listing.contact.phones?.length) {
      const phone = document.createElement("span");
      phone.className = "status";
      phone.textContent = `Telefon: ${sanitizeString(listing.contact.phones.join(", "))}`;
      item.appendChild(phone);
    }

    if (listing.contact && listing.contact.names?.length) {
      const owner = document.createElement("span");
      owner.className = "status";
      owner.textContent = `İsim: ${sanitizeString(listing.contact.names.join(", "))}`;
      item.appendChild(owner);
    }

    if (listing.url) {
      const link = document.createElement("a");
      link.href = listing.url;
      link.textContent = "İlana git";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "badge";
      item.appendChild(link);
    }

    container.appendChild(item);
  });

  card.hidden = false;
}

function createBadge(text, className) {
  const badge = document.createElement("span");
  badge.className = `badge ${className || ""}`.trim();
  badge.textContent = sanitizeString(text);
  return badge;
}

async function handleExport(type) {
  if (!currentResults || !currentResults.listings?.length) {
    setStatus("Önce analiz gerçekleştirin.", "error");
    return;
  }

  if (type === "csv") {
    const blob = new Blob([createCsv(currentResults)], {
      type: "text/csv;charset=utf-8",
    });
    downloadBlob(blob, `smartpanel-listings-${Date.now()}.csv`);
    setStatus("CSV dosyası hazırlandı.", "success");
  } else if (type === "pdf") {
    const blob = new Blob([createPdf(currentResults)], {
      type: "application/pdf",
    });
    downloadBlob(blob, `smartpanel-listings-${Date.now()}.pdf`);
    setStatus("PDF dosyası hazırlandı.", "success");
  }
}

function createCsv(result) {
  const headers = [
    "id",
    "title",
    "price",
    "currency",
    "location",
    "url",
    "fsbo",
    "no_agent",
    "below_average",
    "phones",
    "names",
  ];
  const lines = [headers.join(",")];
  for (const listing of result.listings) {
    const row = [
      escapeCsv(listing.id || ""),
      escapeCsv(listing.title || ""),
      listing.price ?? "",
      escapeCsv(listing.currency || "TL"),
      escapeCsv(listing.location || ""),
      escapeCsv(listing.url || ""),
      listing.isFsbo ? "1" : "0",
      listing.containsNoAgentText ? "1" : "0",
      listing.belowAverage ? "1" : "0",
      escapeCsv((listing.contact?.phones || []).join(" | ")),
      escapeCsv((listing.contact?.names || []).join(" | ")),
    ];
    lines.push(row.join(","));
  }
  return `\uFEFF${lines.join("\n")}`;
}

function escapeCsv(value) {
  const stringValue = sanitizeString(String(value ?? ""));
  if (stringValue.includes(",") || stringValue.includes("\n") || stringValue.includes('"')) {
    return '"' + stringValue.replace(/"/g, '""') + '"';
  }
  return stringValue;
}

function createPdf(result) {
  const lines = [];
  const stats = result.stats || {};
  const lineLimit = 48;
  const pushLine = (value) => {
    if (lines.length < lineLimit) {
      lines.push(value);
    }
  };

  pushLine("SmartPanel İlan Analizi");
  pushLine(`Toplam ilan: ${stats.total || 0}`);
  pushLine(`Filtrelenen ilan: ${stats.filtered || 0}`);
  pushLine(`Ortalama fiyat: ${formatCurrency(stats.averagePrice, stats.currency)}`);
  pushLine(`Medyan fiyat: ${formatCurrency(stats.medianPrice, stats.currency)}`);
  pushLine(`FSBO sayısı: ${stats.fsboCount || 0}`);
  pushLine(" ");

  for (const listing of result.listings) {
    const block = [];
    block.push(`Başlık: ${sanitizeString(listing.title || "")}`);
    block.push(`Fiyat: ${formatCurrency(listing.price, listing.currency)}`);
    block.push(`Lokasyon: ${sanitizeString(listing.location || "")}`);
    if (listing.containsNoAgentText) {
      block.push("Not: Emlakçı aramasın");
    }
    if (listing.isFsbo) {
      block.push("Not: FSBO");
    }
    if (listing.belowAverage) {
      block.push("Not: Ortalama altında");
    }
    if (listing.contact?.phones?.length) {
      block.push(`Telefon: ${sanitizeString(listing.contact.phones.join(", "))}`);
    }
    if (listing.contact?.names?.length) {
      block.push(`İsim: ${sanitizeString(listing.contact.names.join(", "))}`);
    }
    if (listing.url) {
      block.push(`URL: ${sanitizeString(listing.url)}`);
    }
    block.push(" ");

    if (lines.length + block.length > lineLimit) {
      break;
    }

    block.forEach((line) => pushLine(line));
  }

  return generateSimplePdf(lines);
}

function generateSimplePdf(lines) {
  const header = "%PDF-1.4\n";
  const objects = [];
  const commands = [];
  lines.forEach((line, index) => {
    if (index === 0) {
      commands.push(`${escapePdfString(line)} Tj`);
    } else {
      commands.push("0 -16 Td");
      commands.push(`${escapePdfString(line)} Tj`);
    }
  });
  const contentStream = `BT /F1 12 Tf 40 800 Td ${commands.join(" ")} ET`;
  objects.push({
    id: 1,
    body: "<< /Type /Catalog /Pages 2 0 R >>",
  });
  objects.push({
    id: 2,
    body: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  });
  objects.push({
    id: 3,
    body: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
  });
  objects.push({
    id: 4,
    stream: contentStream,
  });
  objects.push({
    id: 5,
    body: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  });

  let offset = header.length;
  const xrefEntries = ["0000000000 65535 f \n"];
  let pdfBody = header;

  for (const object of objects) {
    const objHeader = `${object.id} 0 obj\n`;
    let objBody;
    if (object.stream !== undefined) {
      const streamContent = object.stream;
      objBody = `<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream`;
    } else {
      objBody = object.body;
    }
    const objFooter = "\nendobj\n";
    const objectString = objHeader + objBody + objFooter;
    pdfBody += objectString;
    xrefEntries.push(String(offset).padStart(10, "0") + " 00000 n \n");
    offset += objectString.length;
  }

  const xrefOffset = offset;
  pdfBody += `xref\n0 ${objects.length + 1}\n`;
  pdfBody += xrefEntries.join("");
  pdfBody += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return pdfBody;
}

function escapePdfString(value) {
  return sanitizeString(String(value || "")).replace(/([\\()])/g, "\\$1");
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  requestAnimationFrame(() => {
    URL.revokeObjectURL(url);
    anchor.remove();
  });
}

function formatCurrency(value, currency = "TL") {
  if (!Number.isFinite(value)) {
    return "-";
  }
  try {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: currency === "USD" ? "USD" : "TRY",
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${value} ${currency}`.trim();
  }
}

function formatCountWithRate(count, rate) {
  if (!Number.isFinite(count)) {
    return "-";
  }
  const percent = formatPercent(rate);
  return percent ? `${count} | ${percent}` : String(count);
}

function formatPercent(value) {
  if (!Number.isFinite(value) || value < 0) {
    return "";
  }
  const percentage = Math.round(value * 1000) / 10;
  return `${percentage}%`;
}

function getCheckbox(id) {
  return Boolean(document.getElementById(id)?.checked);
}

function setCheckbox(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.checked = Boolean(value);
  }
}

function sanitizeString(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function sendResultsToApi(result) {
  if (!result || !Array.isArray(result.listings)) {
    return;
  }

  try {
    const response = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({
        listings: result.listings,
        stats: result.stats,
        requestedAt: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      const message = await response.text();
      console.warn("API yanıtı başarısız", message);
    }
  } catch (error) {
    console.warn("API'ye gönderim başarısız", error);
  }
}
