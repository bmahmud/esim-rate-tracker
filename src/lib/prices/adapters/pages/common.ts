import * as cheerio from "cheerio";

export type CheerioRoot = cheerio.CheerioAPI;

export function loadHtml(html: string): CheerioRoot {
  return cheerio.load(html);
}

/** All JSON-LD blocks, flattened through @graph. Invalid blocks are skipped. */
export function extractJsonLd($: CheerioRoot): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).text());
      const items = Array.isArray(data) ? data : [data];
      for (const it of items) {
        if (it && typeof it === "object") {
          out.push(it);
          if (Array.isArray(it["@graph"])) out.push(...it["@graph"]);
        }
      }
    } catch {
      /* ignore malformed block */
    }
  });
  return out;
}

/** Concatenate the Next.js App Router flight payload (self.__next_f.push([1,"..."])). */
export function decodeNextFlight(html: string): string {
  let flight = "";
  for (const m of html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g)) {
    try {
      const arr = JSON.parse(m[1]);
      if (typeof arr[1] === "string") flight += arr[1];
    } catch {
      /* skip */
    }
  }
  return flight;
}

/**
 * Find complete JSON objects in a text blob that contain `marker` as a key,
 * by walking braces outwards from each occurrence. Returns parsed objects.
 */
export function findJsonObjects(blob: string, marker: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const seen = new Set<number>();
  let from = 0;
  for (;;) {
    const i = blob.indexOf(marker, from);
    if (i < 0) break;
    from = i + marker.length;
    let depth = 0;
    let start = -1;
    for (let k = i; k >= 0; k--) {
      const c = blob[k];
      if (c === "}") depth++;
      else if (c === "{") {
        if (depth === 0) { start = k; break; }
        depth--;
      }
    }
    if (start < 0 || seen.has(start)) continue;
    let end = -1;
    depth = 0;
    let inStr = false;
    for (let k = start; k < blob.length; k++) {
      const c = blob[k];
      if (inStr) {
        if (c === "\\") k++;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) { end = k; break; }
      }
    }
    if (end < 0) continue;
    try {
      out.push(JSON.parse(blob.slice(start, end + 1)));
      seen.add(start);
    } catch {
      /* not standalone JSON */
    }
  }
  return out;
}

/** Visible body text with scripts, styles and struck-through elements removed. */
export function visibleTextWithoutStruck($: CheerioRoot): string {
  const c = cheerio.load($.html());
  c("script, style, noscript, template, del, s, strike").remove();
  c("[class*='line-through'], [style*='line-through']").remove();
  // Separate adjacent elements so "7 days" + "€2.49" never fuse into one token.
  c("body *").each((_, el) => {
    c(el).append(" ");
  });
  return c("body").text().replace(/\s+/g, " ");
}

/** Text of struck-through elements only (for diagnostics and tests). */
export function struckTexts($: CheerioRoot): string[] {
  const out: string[] = [];
  $("del, s, strike, [class*='line-through'], [style*='line-through']").each((_, el) => {
    out.push($(el).text().trim());
  });
  return out;
}

const SYMBOLS: Record<string, string[]> = {
  USD: ["\\$", "US\\$", "USD"],
  EUR: ["€", "EUR"],
  AED: ["AED", "د\\.إ"],
  GBP: ["£", "GBP"],
};

/**
 * True if the amount appears in the text next to its currency, in any common form:
 * "€2.49", "2.49 €", "$4.00", "4.00 USD", "US$4", "11 USD".
 */
export function textHasPrice(text: string, amountMinor: number, currency: string): boolean {
  const whole = Math.floor(amountMinor / 100);
  const cents = (amountMinor % 100).toString().padStart(2, "0");
  const num = cents === "00" ? `${whole}(?:[.,]00)?` : `${whole}[.,]${cents}`;
  const syms = SYMBOLS[currency] ?? [currency];
  const sym = `(?:${syms.join("|")})`;
  // Not followed by another digit or a decimal part (so "$4" does not match "$4.50").
  const re = new RegExp(`(?:${sym}\\s?${num}(?!\\d|[.,]\\d)|(?<![\\d.,])${num}\\s?${sym})`);
  return re.test(text);
}
