import { describe, expect, it } from "vitest";
import { isAllowedByRules, parseRobots } from "@/lib/prices/robots";

const ESIMDATA = `User-agent: *
Allow: /
Disallow: /go/
Disallow: /search
Disallow: /*/rows/
`;

describe("robots.txt", () => {
  const rules = parseRobots(ESIMDATA);
  it("blocks esimdata buy redirects and row pages", () => {
    expect(isAllowedByRules(rules, "/go/airalo%3Ajp-1gb")).toBe(false);
    expect(isAllowedByRules(rules, "/japan/rows/2")).toBe(false);
    expect(isAllowedByRules(rules, "/search?q=jp")).toBe(false);
  });
  it("allows normal pages", () => {
    expect(isAllowedByRules(rules, "/japan/")).toBe(true);
    expect(isAllowedByRules(rules, "/api/v1/plans")).toBe(true);
  });
  it("uses the * group, not other bots' groups", () => {
    const r = parseRobots(`User-Agent: *\nAllow: /\nDisallow: /checkout\n\nUser-Agent: Bytespider\nDisallow: /\n`);
    expect(isAllowedByRules(r, "/en/japan")).toBe(true);
    expect(isAllowedByRules(r, "/checkout")).toBe(false);
  });
  it("supports wildcards and end anchors", () => {
    const r = parseRobots(`User-agent: *\nDisallow: /*?add-to-cart=\nDisallow: /*.pdf$\n`);
    expect(isAllowedByRules(r, "/product/x/?add-to-cart=5")).toBe(false);
    expect(isAllowedByRules(r, "/product/x/")).toBe(true);
    expect(isAllowedByRules(r, "/a.pdf")).toBe(false);
    expect(isAllowedByRules(r, "/a.pdf?x")).toBe(true);
  });
});
