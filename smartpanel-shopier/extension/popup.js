const apiInput = document.getElementById("apiBase");
const tokenInput = document.getElementById("token");
const filterInput = document.getElementById("filterUrl");
const saveButton = document.getElementById("save");
const analyzeButton = document.getElementById("analyze");
const messageBox = document.getElementById("message");

const STORAGE_KEYS = {
  api: "smartpanelApiBase",
  token: "smartpanelAccessToken",
  lastFilter: "smartpanelLastFilterUrl",
};

init();

async function init() {
  const stored = await chrome.storage.sync.get([
    STORAGE_KEYS.api,
    STORAGE_KEYS.token,
    STORAGE_KEYS.lastFilter,
  ]);

  if (stored[STORAGE_KEYS.api]) {
    apiInput.value = stored[STORAGE_KEYS.api];
  } else {
    apiInput.value = "http://localhost:3000";
  }

  if (stored[STORAGE_KEYS.token]) {
    tokenInput.value = stored[STORAGE_KEYS.token];
  }

  if (stored[STORAGE_KEYS.lastFilter]) {
    filterInput.value = stored[STORAGE_KEYS.lastFilter];
  } else {
    preloadActiveTabUrl();
  }

  saveButton.addEventListener("click", handleSave);
  analyzeButton.addEventListener("click", handleAnalyze);
}

async function handleSave() {
  await chrome.storage.sync.set({
    [STORAGE_KEYS.api]: apiInput.value.trim(),
    [STORAGE_KEYS.token]: tokenInput.value.trim(),
  });
  showMessage("Ayarlar kaydedildi.", "success");
}

async function handleAnalyze() {
  setLoading(true);
  try {
    const filterUrl = filterInput.value.trim();
    if (!filterUrl) {
      showMessage("Lütfen analiz etmek istediğiniz URL’yi girin.", "error");
      return;
    }

    await chrome.storage.sync.set({
      [STORAGE_KEYS.lastFilter]: filterUrl,
    });

    const response = await chrome.runtime.sendMessage({
      type: "smartpanel-analyze",
      payload: {
        filterUrl,
      },
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Analiz başlatılamadı.");
    }

    showMessage(
      "Analiz kuyruğa alındı. SmartPanel’de rapor hazırlandığında bildirim alırsınız.",
      "success"
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen hata.";
    showMessage(message, "error");
  } finally {
    setLoading(false);
  }
}

function showMessage(text, type) {
  messageBox.textContent = text;
  messageBox.className = `message message--${type}`;
  messageBox.hidden = false;
}

function setLoading(isLoading) {
  analyzeButton.disabled = isLoading;
  saveButton.disabled = isLoading;
  if (isLoading) {
    showMessage("İşleniyor...", "success");
  }
}

async function preloadActiveTabUrl() {
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTab?.url && (activeTab.url.includes("sahibinden.com") || activeTab.url.includes("hepsiemlak.com"))) {
      filterInput.value = activeTab.url;
    }
  } catch (error) {
    console.warn("Aktif sekme URL’si alınamadı", error);
  }
}
