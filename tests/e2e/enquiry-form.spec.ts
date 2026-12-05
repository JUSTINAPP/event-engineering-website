/** The public enquiry form on /contact-us/. Nothing is emailed: npm run dev:local switches email off. */
import { expect, test } from "@playwright/test";
import { checkSiteIsLocal, db, tidyUp } from "./local";

// The public don't sign in
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(tidyUp);
test.afterAll(tidyUp);

test("sending again after the connection drops doesn't send the enquiry twice", async ({ page, baseURL }) => {
  await checkSiteIsLocal(baseURL!);
  await page.goto("/contact-us/");
  const form = page.locator("form.contact-form");
  await form.getByLabel("Name").fill("E2E Form");
  await form.getByLabel("Email").fill("e2e-form@example.com");
  await form.getByLabel("Project description").fill("A hanging sculpture, please.");

  // The server saves it, but the browser never hears back
  let lost = false;
  await page.route("**/contact-us/**", async (route) => {
    if (lost || route.request().method() !== "POST") return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort();
  });
  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText(/didn't send/)).toBeVisible();
  await form.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL(/\/thank-you\//);
  await page.unrouteAll({ behavior: "wait" });
  expect((await db.from("form_submissions").select("id").eq("email", "e2e-form@example.com")).data).toHaveLength(1);
});

test("changing the enquiry before sending again sends the new one too", async ({ page }) => {
  await page.goto("/contact-us/");
  const form = page.locator("form.contact-form");
  await form.getByLabel("Name").fill("E2E Form");
  await form.getByLabel("Email").fill("e2e-form@example.com");
  await form.getByLabel("Project description").fill("First version.");
  let lost = false;
  await page.route("**/contact-us/**", async (route) => {
    if (lost || route.request().method() !== "POST") return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort();
  });
  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText(/didn't send/)).toBeVisible();
  await form.getByLabel("Project description").fill("Second version, with more detail.");
  await form.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL(/\/thank-you\//);
  await page.unrouteAll({ behavior: "wait" });
  const sent = (await db.from("form_submissions").select("message").eq("email", "e2e-form@example.com").order("created_at")).data!;
  expect(sent.map((s) => s.message)).toEqual(["First version.", "Second version, with more detail."]);
});
