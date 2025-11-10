(function () {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "smartpanel-collect") {
      return;
    }

    try {
      const data = collectListingData();
      sendResponse({ ok: true, data });
    } catch (error) {
      console.error("[SmartPanel] içerik hatası:", error);
      sendResponse({ ok: false, error: error.message || "Veri toplanamadı" });
    }

    return true;
  });

  function collectListingData() {
    const title = cleanText(
      document.querySelector("h1")?.innerText ||
        document.querySelector("title")?.innerText ||
        ""
    );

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
      document
        .querySelector("meta[name='description']")
        ?.getAttribute("content") ||
      "";

    const price = parsePrice(priceText);
    const description = cleanText(descriptionText);
    const location = cleanText(locationText);

    return {
      title,
      price,
      location,
      description,
      sourceUrl: window.location.href,
    };
  }

  function cleanText(value) {
    return (value || "").replace(/\s+/g, " ").trim();
  }

  function parsePrice(value) {
    const digits = (value || "").replace(/[^\d]/g, "");
    const price = Number(digits);
    return Number.isFinite(price) ? price : 0;
  }
})();

