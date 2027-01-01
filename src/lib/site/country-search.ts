/**
 * Country search for the home page combobox. Pure and small enough to ship to the browser.
 * Matches names and aliases (UAE, UK, USA, Türkiye/Turkey), ignoring case and accents.
 */

export type CountryOption = {
  code: string;
  name: string;
  slug: string;
  aliases: string[];
  popular: boolean;
};

export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Ranked matches: exact name or alias, then name/alias starting with the query,
 * then a word starting with it, then anywhere. Popular countries first within a rank.
 */
export function searchCountries(all: CountryOption[], query: string, limit = 8): CountryOption[] {
  const q = fold(query);
  if (!q) return all.filter((c) => c.popular).slice(0, limit);
  const scored: { c: CountryOption; s: number }[] = [];
  for (const c of all) {
    let best = Infinity;
    for (const term of [c.name, ...c.aliases, c.code]) {
      const t = fold(term);
      const s = t === q ? 0 : t.startsWith(q) ? 1 : t.split(" ").some((w) => w.startsWith(q)) ? 2 : t.includes(q) ? 3 : Infinity;
      if (s < best) best = s;
    }
    if (best < Infinity) scored.push({ c, s: best });
  }
  scored.sort((a, b) => a.s - b.s || Number(b.c.popular) - Number(a.c.popular) || a.c.name.localeCompare(b.c.name));
  return scored.slice(0, limit).map((x) => x.c);
}
