import { expect, test, type BrowserContext } from "@playwright/test";

/**
 * Admin end to end against the local stack (scripts/admin-e2e-stack.ts). Sessions are stand-in
 * tokens the fake auth server recognises; nothing reaches the real Supabase project.
 * Prices below are made up for tests only.
 */

const AUTH = "http://127.0.0.1:54401";

function sessionCookie(sub: string) {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, exp, aud: "authenticated", role: "authenticated" })}.e2e`;
  const session = { access_token: token, refresh_token: "e2e-refresh", token_type: "bearer", expires_in: 3600, expires_at: exp, user: { id: sub, email: "" } };
  return { name: "sb-127-auth-token", value: `base64-${b64(session)}`, domain: "127.0.0.1", path: "/", httpOnly: false, sameSite: "Lax" as const };
}
const signInAs = (ctx: BrowserContext, who: "owner" | "other") => ctx.addCookies([sessionCookie(who === "owner" ? "e2e-owner-token" : "e2e-other-token")]);

test.describe("admin access", () => {
  test("signed-out visitors are sent to sign in, and exports are refused", async ({ page, request }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByRole("heading", { name: "Sign in to admin" })).toBeVisible();
    expect((await request.get("/admin/export/sites")).status()).toBe(401);
  });

  test("the sign-in form answers the same for any address and only emails the owner", async ({ page, request }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email", { exact: true }).fill("someone@example.test");
    await page.getByRole("button", { name: "Email me a sign-in code" }).click();
    await expect(page.getByRole("status").first()).toContainText("If that address may sign in");
    await page.getByLabel("Email", { exact: true }).fill("OWNER@example.test");
    await page.getByRole("button", { name: "Email me a sign-in code" }).click();
    const sentTo = async (): Promise<string[]> => (await request.get(`${AUTH}/__e2e/otp`)).json();
    await expect.poll(sentTo).toContain("owner@example.test");
    await expect(page.getByRole("status").first()).toContainText("If that address may sign in");
    expect(await sentTo()).not.toContain("someone@example.test");
  });

  test("the owner signs in with the emailed code; a wrong code is refused", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email", { exact: true }).fill("owner@example.test");
    await page.getByRole("button", { name: "Email me a sign-in code" }).click();
    await page.getByLabel("Code from the email").fill("000000");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("That code didn't work.")).toBeVisible();
    await page.getByLabel("Code from the email").fill("123 456");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Sites", level: 1 })).toBeVisible();
  });

  test("the emailed link signs in only when the button is pressed, and only the owner", async ({ page, context }) => {
    await page.goto("/admin/auth/confirm?token_hash=e2e-owner-hash&type=email");
    expect((await context.cookies()).some((c) => c.name.startsWith("sb-"))).toBe(false); // opening it did nothing
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await context.clearCookies();
    await page.goto("/admin/auth/confirm?token_hash=e2e-other-hash&type=email");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("That account can't use admin.")).toBeVisible();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);

    await page.goto("/admin/auth/confirm?token_hash=used-up&type=email");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText(/expired or was already used/)).toBeVisible();
  });

  test("a signed-in account that isn't the owner can't use admin", async ({ page, context, request }) => {
    await signInAs(context, "other");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    expect((await request.get("/admin/export/sites", { headers: { cookie: `${sessionCookie("e2e-other-token").name}=${sessionCookie("e2e-other-token").value}` } })).status()).toBe(401);
  });
});

test.describe("owner", () => {
  test("adds a site, enters a manual price, sees it on the public page, and can't approve an empty test", async ({ page, context }, info) => {
    const slug = `e2esim-${info.project.name}`;
    const name = `E2E Sim ${info.project.name}`;
    await signInAs(context, "owner");

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Sites", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Airalo" })).toBeVisible();

    // Add a site: an internal address is refused, then a good one is saved hidden.
    await page.getByRole("link", { name: "Add a site", exact: true }).first().click();
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel(/Short name/).fill(slug);
    await page.getByLabel("Site URL").fill("http://10.0.0.5/");
    await page.getByLabel(/Country URL template/).fill(`https://www.${slug}.example/esim/{slug}`);
    await page.getByLabel("Manual", { exact: true }).check();
    await page.getByRole("button", { name: "Save site" }).click();
    await expect(page.getByRole("status")).toContainText("Site URL: that address is private or reserved");
    await page.getByLabel("Site URL").fill(`https://www.${slug}.example/`);
    await page.getByRole("button", { name: "Save site" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/sites/${slug}\\?saved=1`));
    await expect(page.getByText("Saved. The site is hidden")).toBeVisible();
    await expect(page.getByText("Hidden", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Show on the site" }).click();
    await expect(page.getByText(`${name} is shown on the site.`)).toBeVisible();

    // A page source can be added, but a test that finds nothing can't be approved.
    await page.getByText("Add another price source").click();
    await page.getByRole("radio", { name: "Provider's page", exact: true }).check();
    await page.getByRole("button", { name: "Add source" }).click();
    await expect(page.getByText("Added. Test it with a country")).toBeVisible();
    const card = page.locator(".acard", { hasText: "Provider's page (selectors)" });
    await expect(card.getByText("Off: needs a test and approval")).toBeVisible();
    await card.getByLabel("Test with").selectOption("JP");
    await card.getByRole("button", { name: "Test" }).click();
    await expect(card.getByText("No plans found.")).toBeVisible({ timeout: 60_000 });
    await expect(card.getByRole("button", { name: "Approve and turn on" })).toHaveCount(0);

    // Manual price.
    await page.goto(`/admin/prices?provider=${slug}`);
    await page.locator('select[name="country"]').selectOption("JP");
    await page.locator('input[name="data"]').fill("7 GB");
    await page.locator('input[name="days"]').fill("21");
    await page.locator('input[name="price"]').fill("6.75");
    await page.locator('input[name="source_url"]').fill(`https://www.${slug}.example/esim/japan`);
    await page.getByLabel(/When you checked/).fill(new Date(Date.now() - 60 * 60_000 - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
    await page.getByRole("button", { name: "Save price" }).click();
    await expect(page.getByText("1 price saved.")).toBeVisible();
    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toContainText("6.75 USD");
    await expect(row).toContainText(/Checked (1 hour|\d+ minutes) ago/);

    // It shows on the public country page with its source link and check time.
    await page.goto("/esim/japan?data=5&days=10");
    const plan = page.locator(".plan", { hasText: name });
    await expect(plan).toContainText("$6.75");
    await expect(plan).toContainText("7 GB");

    // Review and log pages work with nothing to do.
    await page.goto("/admin/review");
    await expect(page.getByText("Nothing to review.")).toBeVisible();
    await page.goto("/admin/log");
    await expect(page.getByRole("heading", { name: "Recent runs" })).toBeVisible();
  });

  test("imports manual prices only when every row is valid, and exports CSV", async ({ page, context }, info) => {
    const slug = "airalo"; // a seeded site, so this test doesn't depend on the one above
    const days = info.project.name === "phone" ? 11 : 10;
    await signInAs(context, "owner");
    await page.goto("/admin/data");
    const when = new Date(Date.now() - 30 * 60_000).toISOString();
    const header = "provider,country,data,days,price,currency,source_url,checked_at";
    const good = `${slug},JP,3 GB,${days},4.20,USD,https://www.${slug}.example/esim/japan,${when}`;
    const bad = `${slug},JP,3 GB,${days},0,USD,https://www.${slug}.example/esim/japan,${when}`;

    await page.getByLabel(/Or paste the rows/).fill(`${header}\n${good.replace(`,${days},`, ",12,")}\n${bad}`);
    await page.getByRole("button", { name: "Check the file" }).click();
    await expect(page.getByText(/1 row has problems/)).toBeVisible();
    await expect(page.getByText(/Line 3: Price: must be more than zero/)).toBeVisible();

    await page.getByLabel(/Or paste the rows/).fill(`${header}\n${good}`);
    await page.getByRole("button", { name: "Check the file" }).click();
    await expect(page.getByText("All 1 rows look right. Import them?")).toBeVisible();
    await page.getByRole("button", { name: "Import 1 rows" }).click();
    await expect(page.getByText("1 price saved.")).toBeVisible();

    const res = await page.request.get("/admin/export/prices");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    const csv = await res.text();
    const line = csv.split("\n").find((l) => l.startsWith(`${slug},JP,`) && l.includes(`,${days},country,,,4.20,USD,`));
    expect(line, "the imported price is in the export").toBeTruthy();
  });

  test("signs out", async ({ page, context }) => {
    await signInAs(context, "owner");
    await page.goto("/admin");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
});
