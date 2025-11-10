import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { chromium, expect, test, Route } from "@playwright/test";

const EXTENSION_PATH = path.resolve(__dirname, "../../extension");

test.describe("SmartPanel Chrome Sidepanel", () => {
  test("analyses listing DOM and pushes results to SmartPanel API", async () => {
    const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "smartpanel-sidepanel-"));

    const context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
        "--allow-insecure-localhost",
      ],
    });

    let serviceWorker = context.serviceWorkers()[0];
    if (!serviceWorker) {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        serviceWorker = context.serviceWorkers()[0];
        if (serviceWorker) break;
      }
    }
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent("serviceworker").catch(() => null);
    }
    if (!serviceWorker) {
      throw new Error("Chrome extension service worker başlatılamadı.");
    }

    const extensionId = new URL(serviceWorker.url()).host;

    const apiSpy: { payload?: Record<string, unknown> } = {};
    await context.route("https://smartpanel.app/api/sidepanel/analyze", async (route: Route) => {
      apiSpy.payload = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "success" }),
      });
    });

    const listingPage = await context.newPage();
    await listingPage.goto("https://www.sahibinden.com/", { waitUntil: "domcontentloaded" });

    await listingPage.evaluate(() => {
      document.body.innerHTML = `
        <main data-testid="searchResults">
          <article data-id="1001">
            <a data-testid="title" href="https://www.sahibinden.com/ilan/1001">Ankara Çankaya 3+1</a>
            <span data-testid="price">5.750.000 TL</span>
            <span class="location">Ankara / Çankaya</span>
            <p data-testid="description">Emlakçılar aramasın. Sahibinden satılık daire.</p>
            <span data-owner-name="Mehmet">Mehmet Yılmaz</span>
            <a href="tel:05001112233">Ara</a>
          </article>
          <article data-id="1002">
            <a data-testid="title" href="https://www.sahibinden.com/ilan/1002">Etimesgut'ta Geniş Daire</a>
            <span data-testid="price">6.200.000 TL</span>
            <span class="location">Ankara / Etimesgut</span>
            <p data-testid="description">Yatırımlık fırsat daire.</p>
            <span data-owner-name="Ali">Ali Kaya</span>
            <a href="tel:05002223344">Ara</a>
          </article>
          <article data-id="1003">
            <a data-testid="title" href="https://www.sahibinden.com/ilan/1003">Ankara Yenimahalle 4+1</a>
            <span data-testid="price">7.500.000 TL</span>
            <span class="location">Ankara / Yenimahalle</span>
            <p data-testid="description">Geniş ailelere uygun.</p>
            <span data-owner-name="Ayşe">Ayşe Demir</span>
          </article>
        </main>
      `;
    });

    const sidepanelPage = await context.newPage();
    await sidepanelPage.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await sidepanelPage.locator("#option-save").check();
    await sidepanelPage.locator("#option-fsbo").check();

    await sidepanelPage.locator("#analyze").click();

    await expect(sidepanelPage.locator("#status")).toHaveText(/ilan analiz edildi/i, {
      timeout: 10_000,
    });

    const listings = sidepanelPage.locator("#results .listing");
    await expect(listings).toHaveCount(3);
    await expect(listings.nth(0)).toContainText("Ankara Çankaya 3+1");
    await expect(listings.nth(0)).toContainText("Emlakçı aramasın");
    await expect(listings.nth(0)).toContainText("05001112233");

    const metrics = sidepanelPage.locator("#metrics .metric");
    await expect(metrics).toHaveCount(7);
    await expect(metrics.nth(4)).toContainText(/Std Sapma/i);
    await expect(metrics.nth(5)).toContainText(/FSBO/i);
    await expect(metrics.nth(6)).toContainText(/Fırsat/i);

    expect(apiSpy.payload, "API isteği gönderilmelidir").toBeDefined();
    const payload = apiSpy.payload as { listings?: unknown[]; stats?: { total?: number } };
    expect(payload.listings).toBeDefined();
    expect(Array.isArray(payload.listings)).toBe(true);
    expect((payload.listings as unknown[]).length).toBeGreaterThan(0);
    expect(payload.stats?.total).toBe(3);

    await listingPage.waitForFunction(() => {
      const badges = document.querySelectorAll(".smartpanel-overlay-badge");
      return badges.length >= 2 && Array.from(badges).some((badge) => /Emlakçı aramasın/i.test(badge.textContent || ""));
    });

    await listingPage.waitForFunction(() => {
      const highlighted = document.querySelectorAll(".smartpanel-highlighted");
      return highlighted.length >= 1;
    });

    await context.close();
    await fs.rm(userDataDir, { recursive: true, force: true });
  });
});
