(function () {
  if (window.__SMARTPANEL_SIDEPANEL_ACTIVE__) {
    return;
  }
  window.__SMARTPANEL_SIDEPANEL_ACTIVE__ = true;

  const TOKEN_KEY = "smartpanel_sidepanel_token";
  const token = window.localStorage.getItem(TOKEN_KEY);

  if (!token) {
    alert(
      "SmartPanel Sidepanel token’i bulunamadı. Lütfen SmartPanel > Sidepanel sayfasından token’ı kaydedin."
    );
    return;
  }

  const script = document.currentScript;
  let origin = "https://smartpanel.app";
  try {
    if (script && script.src) {
      origin = new URL(script.src).origin;
    }
  } catch (err) {
    console.warn("SmartPanel origin belirlenemedi, varsayılan kullanılacak.", err);
  }

  const payload = collectListingData();
  if (!payload.title || !payload.description || !payload.location) {
    alert(
      "İlan bilgileri tespit edilemedi. Lütfen ilan sayfasında olduğunuzdan emin olun ve tekrar deneyin."
    );
    return;
  }

  fetch(`${origin}/api/sidepanel/import`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    credentials: "omit",
    mode: "cors",
  })
    .then(async (response) => {
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.message || "İlan kaydedilemedi.");
      }
      return response.json();
    })
    .then(() => {
      showToast("İlan SmartPanel hesabına eklendi ✅");
    })
    .catch((err) => {
      console.error(err);
      showToast(err.message || "SmartPanel bağlantısında hata oluştu ❌", true);
    })
    .finally(() => {
      setTimeout(() => {
        window.__SMARTPANEL_SIDEPANEL_ACTIVE__ = false;
      }, 500);
    });

  function collectListingData() {
    const helpers = [
      () => document.querySelector("h1")?.innerText,
      () => document.title,
    ];

    const title = firstTruthy(helpers);
    const priceText =
      document.querySelector("[class*='price']")?.textContent ||
      document.querySelector("[class*='Price']")?.textContent ||
      "";

    const locationText =
      document.querySelector("[class*='location']")?.textContent ||
      document.querySelector("[class*='Location']")?.textContent ||
      "";

    const descriptionText =
      document.querySelector("[class*='description']")?.textContent ||
      document.querySelector("[class*='Description']")?.textContent ||
      document.querySelector("meta[name='description']")?.getAttribute("content") ||
      "";

    const price = parsePrice(priceText);
    const description = cleanText(descriptionText);
    const location = cleanText(locationText);

    return {
      title: cleanText(title),
      price,
      location,
      description,
      sourceUrl: window.location.href,
    };
  }

  function firstTruthy(fns) {
    for (const fn of fns) {
      try {
        const value = fn();
        if (value) return value;
      } catch (err) {
        console.warn("SmartPanel veri okuma hatası", err);
      }
    }
    return "";
  }

  function cleanText(value) {
    if (!value) return "";
    return value.replace(/\s+/g, " ").trim();
  }

  function parsePrice(value) {
    if (!value) return 0;
    const digits = value.replace(/[^\d]/g, "");
    const price = Number(digits);
    return Number.isFinite(price) ? price : 0;
  }

  function showToast(message, isError) {
    const toast = document.createElement("div");
    toast.textContent = message;
    toast.style.position = "fixed";
    toast.style.top = "20px";
    toast.style.right = "20px";
    toast.style.zIndex = "2147483647";
    toast.style.padding = "12px 18px";
    toast.style.borderRadius = "12px";
    toast.style.background = isError ? "rgba(239, 68, 68, 0.95)" : "rgba(16, 185, 129, 0.95)";
    toast.style.color = "#0f172a";
    toast.style.fontFamily = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    toast.style.fontSize = "14px";
    toast.style.boxShadow = "0 10px 30px rgba(15, 23, 42, 0.25)";
    toast.style.cursor = "pointer";
    toast.addEventListener("click", () => toast.remove());

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = "opacity 0.4s ease";
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 400);
    }, 4000);
  }
})();

