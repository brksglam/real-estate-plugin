import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

import { chromium, expect, test, Route, Response } from "@playwright/test";

const EXTENSION_PATH = path.resolve(__dirname, "../../extension");
const LISTING_URL =
  "https://www.sahibinden.com/ilan/emlak-konut-satilik-sahibinden-acil-satilik-1275593439/detay";

test.describe("SmartPanel Chrome Extension & Assistant E2E", () => {
  test("should import listing via extension and respect FSBO filters in assistant", async () => {
    const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "smartpanel-e2e-"));

    const context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
        "--allow-insecure-localhost",
      ],
    });

    let importRequestPayload: Record<string, unknown> | null = null;
    await context.route("https://smartpanel.app/api/sidepanel/import", async (route: Route) => {
      const request = route.request();
      const payload = request.postDataJSON() as Record<string, unknown>;
      importRequestPayload = payload;

      expect.soft(payload.title).toBeTruthy();
      expect.soft(payload.price).toBeTruthy();
      expect.soft(payload.location).toBeTruthy();
      expect.soft(payload.description).toBeTruthy();
      expect.soft(payload.sourceUrl).toBeTruthy();

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "success" }),
      });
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

    const extensionPopup = await context.newPage();
    await extensionPopup.goto(`chrome-extension://${extensionId}/popup.html`);
    await extensionPopup.getByLabel("SmartPanel Token").fill("TEST_TOKEN");
    await extensionPopup.getByRole("button", { name: "Token'ı Kaydet" }).click();

    const listingPage = await context.newPage();
    await listingPage.goto(LISTING_URL, { waitUntil: "domcontentloaded" });

    const title = (await listingPage.locator("h1").first().textContent())?.trim();
    expect(title, "Başlık DOM'dan okunmalı").toBeTruthy();
    const price = (
      await listingPage.locator('[class*="price"]').first().textContent()
    )?.trim();
    expect(price, "Fiyat DOM'dan okunmalı").toBeTruthy();
    const location = (
      await listingPage.locator('[class*="location"]').first().textContent()
    )?.trim();
    expect(location, "Lokasyon DOM'dan okunmalı").toBeTruthy();
    const description =
      (
        await listingPage.locator('[class*="description"]').first().textContent()
      )?.trim() ??
      (
        await listingPage.locator('meta[name="description"]').getAttribute("content")
      )?.trim();
    expect(description, "Açıklama DOM'dan okunmalı").toBeTruthy();

    const importResponsePromise = context.waitForEvent("response", (response: Response) =>
      response.url().includes("/api/sidepanel/import")
    );

    await extensionPopup.bringToFront();
    await extensionPopup.getByRole("button", { name: "İlanı Kaydet" }).click();

    const importResponse = await importResponsePromise;
    expect(importResponse.status(), "Sidepanel import response 200 olmalı").toBe(200);
    expect(importRequestPayload, "Import isteği postData içermeli").not.toBeNull();

    await context.route("http://localhost:3000/api/saved-filters", async (route: Route) => {
      const method = route.request().method();
      if (method === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ status: "success", data: { filters: [] } }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            status: "success",
            data: {
              filter: {
                id: "mock-filter",
                name: "Mock",
                query: "mock",
                filters: {},
                createdAt: new Date().toISOString(),
              },
            },
          }),
        });
      }
    });

    type AssistantQueryPayload = {
      query?: string;
      filter?: { exclude_fsbo?: boolean };
    };

    const assistantQuerySpy: { payload?: AssistantQueryPayload } = {};
    await context.route("http://localhost:3000/api/analyze/query", async (route: Route) => {
      const request = route.request();
      const body = request.postDataJSON() as AssistantQueryPayload;
      assistantQuerySpy.payload = body;

      expect.soft(body.query ?? "").toContain("emlakçı aramasın");

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "success",
          data: {
            query: body.query,
            filters: { exclude_fsbo: true },
            metrics: {
              total: 2,
              excluded: 1,
              avgPrice: 4750000,
              topLocations: ["İstanbul / Pendik"],
              fsboRate: 0,
              suspicious: [],
              keywords: { ars: 3 },
            },
            listings: [
              {
                id: "listing-1",
                title: "Pendik'te Yatırımlık Arsa",
                price: 4800000,
                location: "İstanbul / Pendik",
                sourceUrl: "https://smartpanel.app/listing/1",
                fsbo: false,
              },
            ],
            recommendation: {
              insight: "Örnek içgörü",
              recommendation: "Örnek öneri",
              actions: ["CSV olarak indir"],
            },
          },
        }),
      });
    });

    await context.route("http://localhost:3000/api/actions/recommend", async (route: Route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "success",
          data: {
            recommendation: {
              insight: "Mock insight",
              recommendation: "Mock action",
              actions: ["Mock step"],
            },
          },
        }),
      });
    });

    const assistantPage = await context.newPage();
    await assistantPage.goto("http://localhost:3000/assistant", {
      waitUntil: "domcontentloaded",
    });

    await assistantPage.getByPlaceholder("Örn. 'Ankara'da 10 milyon altı arsaları getir'").fill(
      "emlakçı aramasın ilanlarını ele"
    );
    await assistantPage.getByRole("button", { name: "Sorgula" }).click();

    await expect
      .poll(() => assistantQuerySpy.payload, { message: "Asistan sorgusu gönderilmeli" })
      .not.toBeUndefined();
    expect(assistantQuerySpy.payload?.filter?.exclude_fsbo ?? true).toBeTruthy();

    await expect(
      assistantPage.locator("span", { hasText: "FSBO" })
    ).toHaveCount(0, { timeout: 10_000 });

    const recommendationCard = assistantPage.locator("text=SmartPanel Önerisi");
    await expect(recommendationCard).toBeVisible();

    console.log("✅ SmartPanel E2E Passed");

    await context.close();
    await fs.rm(userDataDir, { recursive: true, force: true });
  });
});

