const PAGE_ORIGIN = typeof window !== "undefined" ? window.location.origin : null;

const ALLOWED_ORIGINS = new Set([
  "https://smartpanel.app",
  "https://www.smartpanel.app",
  "http://localhost",
  "https://localhost",
  PAGE_ORIGIN ?? "",
]);

const STORAGE_KEYS = {
  api: "smartpanelApiBase",
  token: "smartpanelAccessToken",
};

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) {
    return true;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    }
    if (parsed.hostname.endsWith(".smartpanel.app")) {
      return parsed.protocol === "https:";
    }
    if (PAGE_ORIGIN && origin === PAGE_ORIGIN) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function postMessage(type, payload, origin) {
  try {
    window.postMessage(
      {
        type,
        payload,
        source: "smartpanel-extension",
      },
      origin || window.location.origin
    );
  } catch (error) {
    console.warn("[SmartPanel extension] postMessage failed", error);
  }
}

async function handleSaveSettings(payload) {
  if (!chrome?.storage?.sync) {
    throw new Error("Chrome storage API erişilemedi.");
  }

  const updates = {};

  if (payload?.apiBase) {
    updates[STORAGE_KEYS.api] = String(payload.apiBase).trim();
  }

  if (payload?.token) {
    updates[STORAGE_KEYS.token] = String(payload.token).trim();
  }

  if (!Object.keys(updates).length) {
    throw new Error("Kaydedilecek veri bulunamadı.");
  }

  await chrome.storage.sync.set(updates);
  return updates;
}

async function handleReadSettings() {
  if (!chrome?.storage?.sync) {
    throw new Error("Chrome storage API erişilemedi.");
  }

  const values = await chrome.storage.sync.get([
    STORAGE_KEYS.api,
    STORAGE_KEYS.token,
  ]);

  return {
    apiBase: values[STORAGE_KEYS.api] || "",
    token: values[STORAGE_KEYS.token] || "",
  };
}

window.addEventListener("message", async (event) => {
  if (event.source !== window) {
    return;
  }

  if (!isAllowedOrigin(event.origin)) {
    return;
  }

  const data = event.data || {};
  if (data?.source !== "smartpanel-app") {
    return;
  }

  const { type, payload } = data;

  if (type === "SMARTPANEL_EXTENSION_PING") {
    postMessage("SMARTPANEL_EXTENSION_READY", null, event.origin);
    return;
  }

  if (type === "SMARTPANEL_EXTENSION_SAVE_SETTINGS") {
    try {
      const updates = await handleSaveSettings(payload);
      postMessage(
        "SMARTPANEL_EXTENSION_SAVE_SUCCESS",
        { updates },
        event.origin
      );
    } catch (error) {
      postMessage(
        "SMARTPANEL_EXTENSION_SAVE_ERROR",
        { message: error instanceof Error ? error.message : String(error) },
        event.origin
      );
    }
    return;
  }

  if (type === "SMARTPANEL_EXTENSION_READ_SETTINGS") {
    try {
      const settings = await handleReadSettings();
      postMessage(
        "SMARTPANEL_EXTENSION_SETTINGS",
        settings,
        event.origin
      );
    } catch (error) {
      postMessage(
        "SMARTPANEL_EXTENSION_SAVE_ERROR",
        { message: error instanceof Error ? error.message : String(error) },
        event.origin
      );
    }
  }
});


