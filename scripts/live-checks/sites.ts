/**
 * Per-site live checks: how to make each provider's page show one plan's price, and how to
 * read it. Found by looking at each site on 31 Dec 2026. All steps are what a visitor does:
 * choose USD, decline cookies, close a promo pop-up, pick a tab / validity / size.
 * Nothing here logs in, buys, or gets around bot protection.
 */
import type { BrowserContext, Page } from "@playwright/test";
import type { JudgeMode } from "../../src/lib/prices/live-reading";
import type { NormalizedPlan } from "../../src/lib/prices/types";
import { clickByLabel, dataPattern, daysPattern, declineCookies, readBlock, sizeLabel, type PageReading } from "./read";

export type SiteCheck = {
  /** Set visitor choices (e.g. currency cookie) before the page loads. */
  beforeGoto?: (ctx: BrowserContext) => Promise<void>;
  /** Choose this plan on the page and return what to judge. */
  read: (page: Page, p: NormalizedPlan) => Promise<{ reading: PageReading; mode: JudgeMode; steps: string[] }>;
};

export const SITE_CHECKS: Record<string, SiteCheck> = {
  // Plans listed under validity headings: "3 days 1 GB $4.00 USD 3 GB $6.00 USD 7 days 3 GB …".
  // Currency is a cookie (default EUR for us); tabs are Data / Unlimited / Fixed data.
  airalo: {
    beforeGoto: (ctx) => ctx.addCookies([{ name: "Airalo.currency", value: "USD", domain: ".airalo.com", path: "/" }]),
    read: async (page, p) => {
      const steps = ["currency cookie USD"];
      await declineCookies(page);
      const tab = p.planType === "fixed" ? /^fixed data$/i : p.planType === "unlimited" ? /^unlimited$/i : null;
      if (tab && (await clickByLabel(page, "tab", tab))) steps.push(`tab ${tab.source}`);
      return { reading: await readBlock(page, dataPattern(p), daysPattern(p), "main"), mode: "heading", steps };
    },
  },

  // A promo pop-up and a cookie banner cover the tabs. Fixed Data lists sizes; choosing one
  // shows "1 GB / 7 days $2.39" with any sale's struck price next to it.
  gigsky: {
    read: async (page, p) => {
      const steps: string[] = [];
      await declineCookies(page);
      const close = page.locator("#site-banner-modal button").first();
      if (await close.isVisible().catch(() => false)) {
        await close.click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(600);
        steps.push("closed promo pop-up");
      }
      const tab = p.planType === "fixed" ? /^fixed data$/i : p.planType === "unlimited" ? /^unlimited$/i : null;
      if (tab && (await clickByLabel(page, "tab", tab))) steps.push(`tab ${tab.source}`);
      const size = sizeLabel(p);
      if (p.planType === "fixed" && size) {
        const opt = page.getByText(size, { exact: true }).first();
        if (await opt.isVisible().catch(() => false)) {
          await opt.click({ timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(1000);
          steps.push(`size ${size}`);
        }
      }
      return { reading: await readBlock(page, dataPattern(p), daysPattern(p)), mode: "card", steps };
    },
  },

  // "Data Plan" / "Unlimited" tabs; data plans sit under "Expires in 30 days".
  roamless: {
    read: async (page, p) => {
      const steps: string[] = [];
      await declineCookies(page);
      const tab = p.planType === "fixed" ? /^data plans?$/i : p.planType === "unlimited" ? /^unlimited( plans?)?$/i : null;
      if (tab && (await clickByLabel(page, "tab", tab))) steps.push(`tab ${tab.source}`);
      return { reading: await readBlock(page, dataPattern(p), daysPattern(p), "main"), mode: "heading", steps };
    },
  },

  // Shopify, USD. Cards read "7 days 1GB $3.99"; most are behind "See more plans".
  breeze: {
    read: async (page, p) => {
      const steps: string[] = [];
      await declineCookies(page);
      if (await clickByLabel(page, "button", /^see more plans$/i)) steps.push("see more plans");
      return { reading: await readBlock(page, dataPattern(p), daysPattern(p)), mode: "card", steps };
    },
  },

  // Validity filter buttons ("30 days / 7 days / 4 days / 1 day / All days") above the cards.
  jetpac: {
    read: async (page, p) => {
      const steps: string[] = [];
      await declineCookies(page);
      const label = new RegExp(`^${p.validityDays} days?$`, "i");
      if (await clickByLabel(page, "button", label)) steps.push(`validity ${p.validityDays}`);
      return { reading: await readBlock(page, dataPattern(p), daysPattern(p)), mode: "card", steps };
    },
  },

  // Server HTML is EUR; the site shows USD when its own currency setting (cookie) is USD.
  blueesim: {
    beforeGoto: (ctx) => ctx.addCookies([{ name: "be_currency", value: "USD", domain: "blue-esim.com", path: "/" }]),
    read: async (page, p) => {
      await declineCookies(page);
      return { reading: await readBlock(page, dataPattern(p), daysPattern(p)), mode: "card", steps: ["currency cookie USD"] };
    },
  },
};
