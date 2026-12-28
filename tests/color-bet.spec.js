const { test, expect } = require("@playwright/test");

for (const [letter, balance] of [["b", 110], ["d", 90], ["D", 90]]) {
  test("Title shortcut " + letter + " opens roulette", async ({ page }) => {
    await page.goto("/");
    const popup = page.waitForEvent("popup");
    await page.locator(".table-link").filter({ hasText: new RegExp("^"+letter+"$") }).click();
    const table = await popup;
    await table.emulateMedia({ reducedMotion: "reduce" });
    await table.setViewportSize({width:360,height:780});
    expect(await table.locator("#grid span").evaluateAll(cells => new Set(cells.map(cell => cell.offsetLeft)).size)).toBe(12);
    await expect(table.locator("body")).not.toContainText(/win chance|%/i);
    await table.evaluate(() => Math.random = () => 0.45);
    await table.getByText("Red", {exact:true}).click();
    await table.getByRole("spinbutton").fill("10");
    await table.locator("#spin").click();
    await expect(table.locator("#balance")).toHaveText(String(balance));
    await expect(table.locator(".hit")).toHaveClass(balance > 100 ? /red/ : /black/);
  });
}

test("Only the wager resets between spins", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/color-bet");
  const bet = page.getByRole("spinbutton");
  const spin = page.locator("#spin");
  for (const color of ["Red", "Black"]) {
    await page.getByText(color, { exact: true }).click();
    for (const amount of ["5", "10"]) {
      await bet.fill(amount);
      await expect(spin).toBeEnabled();
      await spin.click();
      await expect(bet).toHaveValue("");
      await expect(page.locator('button[aria-pressed="true"]')).toHaveText(color);
      await expect(spin).toBeDisabled();
    }
  }
});
