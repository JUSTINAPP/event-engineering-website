import { expect, test } from "@playwright/test";
import { checkSiteIsLocal, emailedLink } from "./local";

/** `npm run dev:local` gives this person a login. */
const EMAIL = "cooper@example.com";

test("log in with an emailed link", async ({ page, baseURL }) => {
  await checkSiteIsLocal(baseURL!);
  await page.goto("/admin/");
  await expect(page).toHaveURL(/\/admin\/login\//);

  const since = new Date(Date.now() - 1000);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("a sign-in link is on its way")).toBeVisible();

  await expect.poll(() => emailedLink(EMAIL, since)).toBeTruthy();
  await page.goto((await emailedLink(EMAIL, since))!);
  await expect(page.getByRole("heading", { name: "Jobs", exact: true })).toBeVisible();
  await page.context().storageState({ path: "test-results/signed-in.json" });
});
