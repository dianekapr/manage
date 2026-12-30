/* global document, window -- used inside page.evaluate */
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { OWNER } from "./constants.js";

const png = (color) =>
  sharp({ create: { width: 110, height: 170, channels: 3, background: color } }).png().toBuffer();

test("catalog → sourcing → purchase → receive → images → listing → dashboard → order → profit", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  const field = (name) => page.getByLabel(name, { exact: true });
  const press = (name) => page.getByRole("button", { name, exact: true }).click();
  const shot = (name) =>
    process.env.SHOT_DIR && page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png`, fullPage: true });

  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await field("Email").fill(OWNER.email);
  await field("Password").fill(OWNER.password);
  await press("Sign in");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  await page.goto("/catalog/setup");
  await field("Unit name").fill("Test Unit");
  await press("Add unit");
  await expect(page.getByRole("listitem").filter({ hasText: "Test Unit" })).toBeVisible();
  await field("Member name").fill("Test Member");
  await field("Main unit").selectOption({ label: "Test Unit" });
  await press("Add member");
  await expect(page.getByRole("listitem").filter({ hasText: "Test Member" })).toBeVisible();
  await field("Era name").fill("Test Era");
  await press("Add era");
  await expect(page.getByRole("listitem").filter({ hasText: "Test Era" })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept("Renamed Era"));
  await press("Rename Test Era");
  await expect(page.getByRole("listitem").filter({ hasText: "Renamed Era" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept("Test Era"));
  await press("Rename Renamed Era");
  await expect(page.getByRole("listitem").filter({ hasText: "Test Era" })).toBeVisible();

  await page.goto("/catalog");
  await field("Member").selectOption({ label: "Test Member" });
  await field("Era / album").selectOption({ label: "Test Era" });
  await field("Version / card name").fill("Photobook A");
  await press("Add card");
  await page.getByRole("link", { name: "Photobook A" }).click();

  await field("Source").fill("Marketplace search");
  await field("Mean price (Rp)").fill("80000");
  await field("Median price (Rp)").fill("78000");
  await field("Comparable listings").fill("6");
  await field("Poca Market wished by").fill("70");
  await press("Add observation");
  await expect(page.getByRole("cell", { name: "Marketplace search" })).toBeVisible();

  await page.getByRole("link", { name: "Evaluate a seller offer" }).click();
  await press("Use latest market research");
  await expect(field("Estimated selling price (Rp)")).toHaveValue("80000");
  await field("Seller name").fill("Mina");
  await field("Seller asking price (Rp)").fill("50000");
  await field("Estimated selling costs (Rp)").fill("6000");
  await press("Calculate");
  await expect(page.getByText("Estimated net profit meets the minimum")).toBeVisible();
  await press("Save candidate");
  await expect(page.getByRole("heading", { name: "Manual override" })).toBeVisible();
  await shot("candidate");

  await page.getByRole("link", { name: "Record purchase" }).click();
  await field("Shipping cost (Rp)").fill("10000");
  await press("Add another card");
  const second = page.getByRole("group", { name: "Card 2" });
  await second.getByLabel("Card", { exact: true }).selectOption({ label: "Test Member · Test Era · Photobook A" });
  await second.getByLabel("Price (Rp)").fill("50000");
  await press("Save draft");
  await press("Mark as ordered");
  await press("Select all");
  await press("Receive selected (2)");
  await expect(page.getByRole("link", { name: "PC-000001" })).toBeVisible();
  await expect(page.getByRole("link", { name: "PC-000002" })).toBeVisible();
  await shot("purchase");

  await page.getByRole("link", { name: "PC-000001" }).click();
  await page.getByLabel("Upload front image").setInputFiles({ name: "front.png", mimeType: "image/png", buffer: await png("#6d1f33") });
  await expect(page.getByAltText("Front of the card")).toBeVisible();
  await page.getByLabel("Upload back image").setInputFiles({ name: "back.png", mimeType: "image/png", buffer: await png("#4f6b7d") });
  await expect(page.getByAltText("Back of the card")).toBeVisible();
  await field("Condition").selectOption("MINT");
  await press("Passed: make available");
  await field("Listing price (Rp)").fill("80000");
  await press("Save");
  await expect(page.getByRole("definition").filter({ hasText: /Rp\s80\.000/ })).toBeVisible();
  await shot("item");

  await page.goto("/inventory");
  await press("Grid view");
  await expect(page.getByAltText("Front of PC-000001")).toBeVisible();
  await shot("inventory");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toBe("inventory.csv");

  await page.goto("/");
  // Two cards at 50.000 plus 10.000 shipping.
  await expect(page.getByText(/Rp\s110\.000/).first()).toBeVisible();
  await shot("dashboard");
  await page.setViewportSize({ width: 390, height: 800 });
  await shot("dashboard-mobile");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 800 });

  const confirmDialog = () => page.getByRole("dialog").getByRole("button", { name: "Confirm", exact: true }).click();
  await page.goto("/settings");
  await page.getByRole("group", { name: "Shopee" }).getByLabel("Marketplace fee (%)").fill("5");
  await press("Save settings");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.goto("/inventory");
  await page.getByRole("link", { name: "PC-000001" }).click();
  await page.getByRole("link", { name: "Create order" }).click();
  await expect(field("Selling price (Rp)")).toHaveValue("80000");
  await press("Use channel preset");
  await expect(field("Marketplace fee (Rp)")).toHaveValue("4000");
  await press("Calculate profit");
  // 80.000 - 55.000 HPP - 4.000 fee.
  await expect(page.getByRole("status")).toContainText(/21\.000/);
  await press("Create order");
  await expect(page.getByRole("heading", { name: "SO-000001" })).toBeVisible();
  await press("Confirm order");
  await press("Mark as shipped");
  await press("Complete order");
  await confirmDialog();
  await expect(page.getByRole("heading", { name: "Refund" })).toBeVisible();
  await field("Payout status").selectOption("PAID");
  await press("Save payout");
  await expect(page.getByRole("definition").filter({ hasText: "38.18%" })).toBeVisible();
  await shot("order");

  await page.goto("/finance");
  await field("Description").fill("Promoted post");
  await field("Amount (Rp)").fill("1000");
  await press("Add expense");
  await expect(page.getByRole("cell", { name: "Promoted post", exact: true })).toBeVisible();
  await expect(page.getByText(/Rp\s20\.000/).first()).toBeVisible();
  await shot("finance");
  await page.goto("/orders");
  await expect(page.getByRole("link", { name: "SO-000001" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "SO-000001" })).toBeVisible();
  await shot("dashboard-sales");
  await page.setViewportSize({ width: 390, height: 800 });
  for (const path of ["/", "/orders", "/finance", "/orders/new"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
  expect(problems).toEqual([]);
});
