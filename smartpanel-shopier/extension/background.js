const REQUEST_TIMEOUT_MS = 15000;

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
