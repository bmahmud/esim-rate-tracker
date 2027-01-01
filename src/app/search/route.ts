import { redirect } from "next/navigation";
import { countryBySlug, siteCountries } from "@/lib/data/site";
import { parseChoices, choicesQuery } from "@/lib/site/choices";
import { searchCountries } from "@/lib/site/country-search";

/** The home form without JavaScript: /search?q=uae&data=5&days=10 → /esim/united-arab-emirates?data=5&days=10 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  if (!q) redirect("/");
  const country = countryBySlug(q) ?? searchCountries(siteCountries(), q, 1)[0];
  if (!country) redirect("/?notfound=1");
  const c = parseChoices(Object.fromEntries(url.searchParams));
  redirect(`/esim/${country.slug}${choicesQuery({ ...parseChoices({}), data: c.data, days: c.days })}`);
}
