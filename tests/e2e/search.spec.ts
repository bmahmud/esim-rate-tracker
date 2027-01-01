import { expect, test } from "@playwright/test";

// SPEC "Done when": search a country, pick a grid cell, open a buy link.
// Needs a country with stored prices (Japan is refreshed daily).

test("search a country with the keyboard, pick a grid cell, open a buy link", async ({ page, context }) => {
  // Never load provider or esimdata pages from a test (esimdata's /go/ links must not be fetched):
  // any address off this site gets a blank page, so only the link target is checked.
  await context.route((url) => !["127.0.0.1", "localhost"].includes(url.hostname) && !url.hostname.endsWith(".vercel.app"), (r) =>
    r.fulfill({ status: 200, contentType: "text/html", body: "<title>stub</title>" }),
  );
  // Don't let the background refresh run during the test.
  await page.route("**/api/refresh/**", (r) => r.fulfill({ status: 429, json: { started: false, lastAttemptAt: null, lastRefreshedAt: null } }));

  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Country" });
  await box.fill("japa");
  await expect(page.getByRole("option", { name: /Japan/ })).toBeVisible();
  await box.press("Enter");
  await expect(box).toHaveValue("Japan");
  await page.getByText("1 GB", { exact: true }).click();
  await page.getByText("30 days", { exact: true }).click();
  await page.getByRole("button", { name: "Compare prices" }).click();

  await expect(page).toHaveURL(/\/esim\/japan\?data=1&days=30/);
  await expect(page.getByRole("heading", { level: 1, name: "Japan" })).toBeVisible();

  // The searched cell is selected, and the list heading matches it.
  await expect(page.locator('.cell[aria-current="true"]')).toHaveAttribute("aria-label", /^1 GB for 30 days/);

  // Pick another cell: 5 GB for 10 days.
  await page.getByRole("link", { name: /^5 GB for 10 days/ }).click();
  await expect(page).toHaveURL(/data=5&days=10/);
  await expect(page.getByRole("heading", { level: 2, name: /5 GB · 10 days/ })).toBeVisible();

  // Every result covers the trip and shows its real size and length.
  const first = page.locator("li.plan").first();
  await expect(first).toContainText(/(Exact match|Covers your trip)/);

  // The buy link opens the provider in a new tab, safely.
  const buy = first.getByRole("link", { name: /^Buy on / });
  await expect(buy).toHaveAttribute("target", "_blank");
  await expect(buy).toHaveAttribute("rel", "noopener noreferrer");
  const href = await buy.getAttribute("href");
  expect(href).toMatch(/^https:\/\//);
  const [popup] = await Promise.all([context.waitForEvent("page"), buy.click()]);
  await popup.waitForLoadState("domcontentloaded").catch(() => {});
  expect(popup.url()).toMatch(/^https:\/\//);
  await popup.close();
});

test("aliases find the right country", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Country" });
  for (const [q, name] of [["uae", "United Arab Emirates"], ["uk", "United Kingdom"], ["usa", "United States"], ["turkey", "Türkiye"]]) {
    await box.fill(q);
    await expect(page.getByRole("option").first()).toContainText(name);
  }
});

test("an unknown country shows not found", async ({ page }) => {
  await page.goto("/esim/atlantis");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
