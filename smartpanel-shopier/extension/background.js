const REQUEST_TIMEOUT_MS = 15000;
const ACTION_ICON_SIZES = [16, 32, 48, 128];

chrome.runtime.onInstalled.addListener(() => {
  setDefaultSidePanelPath();
  ensureActionIcon();
});

chrome.runtime.onStartup?.addListener(() => {
  ensureActionIcon();
});

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.sidePanel.setOptions({
      tabId: tab.id,
      path: "sidebar.html",
    });
    await chrome.sidePanel.open({ tabId: tab.id });
  } catch (error) {
    console.warn("SmartPanel side panel açılamadı", error);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "smartpanel-analyze") {
    handleAnalyzeRequest(message.payload)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => {
        console.error("[SmartPanel] analyze error:", error);
        sendResponse({ ok: false, error: error.message || "Bilinmeyen hata" });
      });
    return true;
  }

  return undefined;
});

function setDefaultSidePanelPath() {
  if (!chrome.sidePanel?.setOptions) {
    return;
  }

  chrome.sidePanel.setOptions({ defaultPath: "sidebar.html" }).catch(() => {});
}

async function handleAnalyzeRequest(payload) {
  if (!payload?.filterUrl) {
    throw new Error("Geçerli bir filtre URL’si iletmelisiniz.");
  }

  const settings = await chrome.storage.sync.get([
    "smartpanelApiBase",
    "smartpanelAccessToken",
  ]);

  const apiBase = (settings.smartpanelApiBase || "http://localhost:3000").replace(/\/$/, "");
  const token = settings.smartpanelAccessToken;

  if (!token) {
    throw new Error("Token bulunamadı. Önce ayarlar sekmesinden kaydedin.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${apiBase}/api/analyze/url`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ filterUrl: payload.filterUrl }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const message = data?.message || `Sunucu hatası (${response.status})`;
      throw new Error(message);
    }

    return data;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Zaman aşımı: SmartPanel yanıt vermedi.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function ensureActionIcon() {
  if (!chrome.action?.setIcon) {
    return;
  }

  const imageData = ACTION_ICON_SIZES.reduce((acc, size) => {
    const icon = generateIconImageData(size);
    if (icon) {
      acc[size] = icon;
    }
    return acc;
  }, {});

  if (!Object.keys(imageData).length) {
    return;
  }

  chrome.action
    .setIcon({ imageData })
    .catch((error) => console.warn("SmartPanel iconu ayarlanamadı", error));
}

function generateIconImageData(size) {
  try {
    if (typeof OffscreenCanvas !== "undefined") {
      const canvas = new OffscreenCanvas(size, size);
      const ctx = canvas.getContext("2d");

      if (ctx) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, size, size);

        ctx.fillStyle = "#1abc9c";
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size * 0.36, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f8fafc";
        ctx.font = `bold ${Math.floor(size * 0.54)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("S", size / 2, size / 2 + size * 0.02);

        return ctx.getImageData(0, 0, size, size);
      }
    }
  } catch (error) {
    console.warn("SmartPanel ikon çizimi başarısız oldu, yedek yöntem denenecek", error);
  }

  const imageDataCtor =
    typeof ImageData !== "undefined"
      ? ImageData
      : typeof globalThis !== "undefined" && globalThis.ImageData
        ? globalThis.ImageData
        : null;
  if (!imageDataCtor) {
    return null;
  }

  const buffer = new Uint8ClampedArray(size * size * 4);
  const baseColor = [15, 23, 42, 255];
  const accentColor = [26, 188, 156, 255];
  const textColor = [248, 250, 252, 255];
  const radius = size * 0.36;
  const letterHeight = size * 0.6;
  const letterTop = size / 2 - letterHeight / 2;
  const letterBottom = letterTop + letterHeight;
  const letterLeft = size / 2 - size * 0.28;
  const letterRight = size / 2 + size * 0.28;
  const strokeWidth = size * 0.12;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const dx = x + 0.5 - size / 2;
      const dy = y + 0.5 - size / 2;
      const distance = Math.sqrt(dx * dx + dy * dy);

      const color = distance <= radius ? accentColor : baseColor;

      buffer[idx] = color[0];
      buffer[idx + 1] = color[1];
      buffer[idx + 2] = color[2];
      buffer[idx + 3] = color[3];

      if (y >= letterTop && y <= letterBottom && x >= letterLeft && x <= letterRight) {
        const progress = (y - letterTop) / letterHeight;
        const isTopBand = progress <= 0.33;
        const isMiddleBand = progress > 0.33 && progress < 0.66;
        const isBottomBand = progress >= 0.66;
        const withinLeftStroke = x - letterLeft <= strokeWidth;
        const withinRightStroke = letterRight - x <= strokeWidth;

        if (
          (isTopBand && !withinRightStroke) ||
          (isBottomBand && !withinLeftStroke) ||
          (isMiddleBand && (withinLeftStroke || withinRightStroke))
        ) {
          buffer[idx] = textColor[0];
          buffer[idx + 1] = textColor[1];
          buffer[idx + 2] = textColor[2];
          buffer[idx + 3] = textColor[3];
        }
      }
    }
  }

  return new imageDataCtor(buffer, size, size);
}
