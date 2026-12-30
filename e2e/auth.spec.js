import { expect, test } from "@playwright/test";
import { OWNER } from "./constants.js";

test("owner signs in and out; pages stay private", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong email or password")).toBeVisible();

  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("a forged session cookie does not open the app", async ({ page, context }) => {
  await context.addCookies([{ name: "psm_session", value: "forged", url: "http://localhost:3201" }]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});
