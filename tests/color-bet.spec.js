const { test, expect } = require("@playwright/test");

for (const [letter, odds, balance] of [["b", 50, 110], ["d", 40, 90], ["D", 40, 90]]) {
  test("Title shortcut " + letter + " opens roulette", async ({ page }) => {
    await page.goto("/");
    const popup = page.waitForEvent("popup");
    await page.locator(".table-link").filter({ hasText: new RegExp("^"+letter+"$") }).click();
    const table = await popup;
    await table.emulateMedia({ reducedMotion: "reduce" });
    await table.setViewportSize({width:360,height:780});
    expect(await table.locator("#grid span").evaluateAll(cells => new Set(cells.map(cell => cell.offsetLeft)).size)).toBe(12);
    await expect(table.locator("#odds")).toContainText(odds+"%");
    await table.evaluate(() => Math.random = () => 0.45);
    await table.getByText("Red", {exact:true}).click();
    await table.getByRole("spinbutton").fill("10");
    await table.locator("#spin").click();
    await expect(table.locator("#balance")).toHaveText(String(balance));
    await expect(table.locator(".hit")).toHaveClass(balance > 100 ? /red/ : /black/);
  });
}
