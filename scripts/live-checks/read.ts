/**
 * Reading text from a provider page in the browser, with struck-through flags.
 * Read-only helpers: they never click buy/checkout buttons and never solve challenges.
 */
import type { Page } from "@playwright/test";
import type { TextRun } from "../../src/lib/prices/live-reading";
import type { NormalizedPlan } from "../../src/lib/prices/types";

export type PageReading = { cardText: string | null; runs: TextRun[]; blocked: string | null; title: string };

export function dataPattern(p: NormalizedPlan): string {
  if (p.planType === "unlimited") return "unlimited";
  const mb = p.dataMb!;
  const gb = mb / 1024;
  const size = Number.isInteger(gb) || mb >= 1024 ? `\\b${+gb.toFixed(2)}\\s?GB` : `${mb}\\s?MB`;
  return p.planType === "daily" ? `\\b${size}\\s?(?:/|per|a)\\s?day|daily\\s?${size}` : size;
}

export function daysPattern(p: NormalizedPlan): string {
  return `\\b${p.validityDays}[\\s-]?(?:days?|d)\\b`;
}

/** "1 GB", "500 MB": how most sites label a size. */
export function sizeLabel(p: NormalizedPlan): string | null {
  if (p.dataMb === null) return null;
  return p.dataMb >= 1024 ? `${+(p.dataMb / 1024).toFixed(2)} GB` : `${p.dataMb} MB`;
}

/**
 * Read the page. With `root`, return the text runs of that whole element (for lists under
 * validity headings). Without it, find the smallest visible block that shows this plan's size,
 * its validity and a price.
 */
export async function readBlock(page: Page, dataRe: string, daysRe: string, root?: string): Promise<PageReading> {
  try {
    return await readBlockOnce(page, dataRe, daysRe, root);
  } catch (e) {
    // A cookie choice or redirect can reload the page mid-read: wait for it once and retry.
    if (!/Execution context was destroyed|navigation/i.test((e as Error).message)) throw e;
    await page.waitForLoadState("domcontentloaded").catch(() => {});
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(1500);
    return readBlockOnce(page, dataRe, daysRe, root);
  }
}

function readBlockOnce(page: Page, dataRe: string, daysRe: string, root?: string): Promise<PageReading> {
  return page.evaluate(
    ({ dataRe, daysRe, root }) => {
      const title = document.title;
      const body = document.body?.innerText ?? "";
      if (/just a moment|verify you are human|access denied|captcha|are you a robot/i.test(title + " " + body.slice(0, 500))) {
        return { cardText: null, runs: [], blocked: "bot protection or access block", title };
      }
      // No named helper functions in here: tsx would wrap them in __name(), which the page lacks.
      let best: HTMLElement | null = null;
      if (root) {
        best = document.querySelector<HTMLElement>(root);
      } else {
        const dRe = new RegExp(dataRe, "i");
        const vRe = new RegExp(daysRe, "i");
        const pRe = /(?:US\$|\$|€|£|USD|EUR|GBP|AED|AUD)\s?\d|\d\s?(?:USD|EUR|GBP|AED|AUD|€)/;
        let bestLen = Infinity;
        for (const el of Array.from(document.querySelectorAll<HTMLElement>("body *"))) {
          if (el.offsetParent === null && getComputedStyle(el).position !== "fixed") continue;
          const t = el.innerText;
          if (!t || t.length > 1500 || t.length >= bestLen) continue;
          if (dRe.test(t) && vRe.test(t) && pRe.test(t)) {
            best = el;
            bestLen = t.length;
          }
        }
      }
      if (!best) return { cardText: null, runs: [], blocked: null, title };
      const runs: { text: string; struck: boolean }[] = [];
      const walker = document.createTreeWalker(best, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const parent = (n as Text).parentElement!;
        if (parent.offsetParent === null && getComputedStyle(parent).position !== "fixed") continue;
        if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(parent.tagName)) continue;
        let struck = false;
        for (let a: HTMLElement | null = parent; a && a !== best.parentElement; a = a.parentElement) {
          if (/^(DEL|S|STRIKE)$/.test(a.tagName) || getComputedStyle(a).textDecorationLine.includes("line-through")) {
            struck = true;
            break;
          }
        }
        const text = (n as Text).textContent ?? "";
        const last = runs[runs.length - 1];
        if (last && last.struck === struck) last.text += " " + text;
        else runs.push({ text, struck });
      }
      return { cardText: best.innerText.replace(/\s+/g, " ").trim(), runs, blocked: null, title };
    },
    { dataRe, daysRe, root },
  );
}

/** Decline optional cookies so the banner stops covering the page. Never accepts. */
export async function declineCookies(page: Page): Promise<void> {
  const btn = page.getByRole("button", { name: /^(reject all|reject|decline( all)?|only necessary|necessary only|deny)$/i }).first();
  if (await btn.isVisible().catch(() => false)) {
    await btn.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(600);
  }
}

/** Click a tab/button by its exact label, if present. Returns whether a click happened. */
export async function clickByLabel(page: Page, role: "tab" | "button", label: RegExp): Promise<boolean> {
  let el = page.getByRole(role, { name: label }).first();
  if (!(await el.isVisible().catch(() => false))) {
    // Some sites give the element an accessible name that differs from its visible text.
    el = page.locator(role === "tab" ? '[role="tab"]' : 'button, [role="button"]').filter({ hasText: label }).first();
    if (!(await el.isVisible().catch(() => false))) return false;
  }
  const text = ((await el.innerText().catch(() => "")) || "").trim();
  if (/buy|checkout|cart|pay now|purchase/i.test(text)) return false;
  await el.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return true;
}
