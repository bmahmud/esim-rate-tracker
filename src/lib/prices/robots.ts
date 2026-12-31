import { politeFetch } from "./http";

/**
 * Minimal robots.txt check for the "*" user agent (and our own token).
 * Longest matching rule wins; Allow beats Disallow on ties. Supports * and $.
 * If robots.txt cannot be fetched (non-2xx other than 404), we treat the site
 * as disallowed: when in doubt, don't fetch.
 */

type Rule = { allow: boolean; pattern: string };

const cache = new Map<string, Rule[] | "deny-all">();

export function parseRobots(txt: string, agentToken = "esim-rate-tracker"): Rule[] {
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let cur: { agents: string[]; rules: Rule[] } | null = null;
  let lastWasAgent = false;
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], rules: [] };
        groups.push(cur);
      }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (!cur) continue;
      if (key === "allow" || key === "disallow") {
        if (key === "disallow" && val === "") continue;
        cur.rules.push({ allow: key === "allow", pattern: val });
      }
    }
  }
  const own = groups.filter((g) => g.agents.some((a) => a !== "*" && agentToken.toLowerCase().includes(a)));
  const chosen = own.length ? own : groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

function ruleMatches(pattern: string, pathAndQuery: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = new RegExp("^" + body.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (anchored ? "$" : ""));
  return re.test(pathAndQuery);
}

export function isAllowedByRules(rules: Rule[], pathAndQuery: string): boolean {
  let best: Rule | null = null;
  for (const r of rules) {
    if (!ruleMatches(r.pattern, pathAndQuery)) continue;
    if (!best || r.pattern.length > best.pattern.length || (r.pattern.length === best.pattern.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}

export async function robotsAllows(url: string): Promise<{ allowed: boolean; reason: string }> {
  const u = new URL(url);
  const origin = u.origin;
  let rules = cache.get(origin);
  if (!rules) {
    try {
      const res = await politeFetch(`${origin}/robots.txt`, { ttlMs: 24 * 3600_000, headers: { Accept: "text/plain" } });
      if (res.status === 404 || res.status === 410) rules = [];
      else if (res.status >= 200 && res.status < 300) rules = parseRobots(res.body);
      else rules = "deny-all";
    } catch {
      rules = "deny-all";
    }
    cache.set(origin, rules);
  }
  if (rules === "deny-all") return { allowed: false, reason: "robots.txt unavailable" };
  const ok = isAllowedByRules(rules, u.pathname + u.search);
  return { allowed: ok, reason: ok ? "" : "disallowed by robots.txt" };
}
