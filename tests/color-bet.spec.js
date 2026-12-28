const { test, expect } = require("@playwright/test");

test("Color Bet runs independently at /color-bet", async ({ page }) => {
  await page.goto("/color-bet");
  await expect(page).toHaveTitle("Color Bet");
  await expect(page.locator("#odds")).toContainText("40%");
  await page.locator("#boost").click();
  await expect(page.locator("#odds")).toContainText("50%");
  await page.getByText("Mint", { exact: true }).click();
  await page.getByRole("spinbutton").fill("10");
  await page.locator("#roll").click();
  await expect(page.locator("#balance")).toHaveText(/^(90|110)$/);
});
