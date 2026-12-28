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

test("Color and wager persist between spins", async ({ page }) => {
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
      await expect(bet).toHaveValue(amount);
      await expect(page.locator('button[aria-pressed="true"]')).toHaveText(color);
      await expect(spin).toBeEnabled();
    }
  }
});

test("Repeat a bet until the balance is too low", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/color-bet");
  await page.evaluate(() => Math.random = () => 0.8);
  await page.getByText("Red", { exact: true }).click();
  const bet = page.getByRole("spinbutton");
  const spin = page.locator("#spin");
  await bet.fill("40");
  for (const balance of ["60", "20"]) {
    await spin.click();
    await expect(page.locator("#balance")).toHaveText(balance);
    await expect(bet).toHaveValue("40");
  }
  await expect(spin).toBeDisabled();
  await expect(page.locator("#limit")).toBeVisible();
  await bet.fill("20");
  await expect(spin).toBeEnabled();
});

test("First n in penguin opens roulette with a 1 in 35 chance of green", async ({ page }) => {
  await page.goto("/");
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "n", exact: true }).click();
  const table = await popup;
  await table.emulateMedia({ reducedMotion: "reduce" });
  await table.setViewportSize({ width: 360, height: 780 });
  await expect(table.locator("#grid span")).toHaveCount(37);
  for (const [draw, color, balance] of [
    [17 / 35 - Number.EPSILON, "Red", 90],
    [17 / 35, "Black", 80],
    [34 / 35 - Number.EPSILON, "Black", 70],
    [34 / 35, "Green", 80],
  ]) {
    await table.evaluate(value => Math.random = () => value, draw);
    if (balance === 90) {
      await table.locator("button.green").click();
      await table.getByRole("spinbutton").fill("10");
    }
    await table.locator("#spin").click();
    await expect(table.locator("#balance")).toHaveText(String(balance));
    await expect(table.locator("#result")).toContainText(color);
  }
  await expect(table.locator(".hit")).toHaveText("0");
});
