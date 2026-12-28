const { test, expect } = require("@playwright/test");

test("Plinko and racing share credits and lock navigation while playing", async ({page}) => {
  await page.setViewportSize({width:360,height:780});
  await page.goto("/color-bet?game=plinko");
  await page.evaluate(() => Math.random = () => 0);
  await page.getByText("Drop ball").click();
  const racing = page.getByRole("button",{name:"Horse Racing"});
  await expect(racing).toBeDisabled();
  await expect(page.locator("#balance")).toHaveText("155");
  await expect(page.locator("#ball")).toHaveAttribute("cx","25");
  await racing.click();
  await page.locator("#pick").selectOption("1");
  await page.evaluate(() => Math.random = () => 0.3);
  await page.getByText("Start race").click();
  await expect(page.getByRole("button",{name:"Plinko"})).toBeDisabled();
  await expect(page.locator("#balance")).toHaveText("170",{timeout:8000});
  await expect(page.locator(".champion")).toContainText("Moonbeam");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
});

test("Losses, credit limits and restart", async ({page}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/color-bet?game=racing");
  await page.evaluate(() => Math.random = () => 0.8);
  await page.getByText("Start race").click();
  await expect(page.locator("#balance")).toHaveText("95");
  await page.getByRole("button",{name:"Plinko"}).click();
  await expect(page.getByRole("spinbutton")).toHaveAttribute("max","95");
  await page.getByRole("spinbutton").fill("95");
  await page.evaluate(()=>{let i=0; Math.random=()=>i++%2*0.8;});
  await page.getByText("Drop ball").click();
  await expect(page.locator("#balance")).toHaveText("0");
  await page.locator("#restart").click();
  await expect(page.locator("#balance")).toHaveText("100");
});

test("Inner Plinko pockets pay 2× and 0.2× on both sides", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/color-bet?game=plinko");
  for (const [rights, multiplier, balance] of [
    [2, "2×", "103"], [3, "0.2×", "100.6"],
    [5, "0.2×", "98.2"], [6, "2×", "101.2"],
  ]) {
    await page.evaluate(n => { Math.random = () => n-- > 0 ? 0.75 : 0.25; }, rights);
    await page.getByRole("spinbutton").fill("3");
    await page.getByText("Drop ball").click();
    await expect(page.locator("#pins .landed + text")).toHaveText(multiplier);
    await expect(page.locator("#balance")).toHaveText(balance);
  }
  await page.getByRole("button", { name: "Horse Racing" }).click();
  await page.getByRole("spinbutton").fill("101");
  await page.evaluate(() => Math.random = () => 0.8);
  await page.getByText("Start race").click();
  await expect(page.locator("#balance")).toHaveText("0.2");
  await expect(page.locator("#restart")).toBeVisible();
});

test("Concurrent drops reserve each wager and settle independently", async ({page}) => {
  await page.goto("/color-bet?game=plinko");
  const pending = await page.evaluate(() => {
    const form = document.querySelector("#plinko");
    const input = form.querySelector("input");
    input.value = "1";
    Math.random = () => 0;
    for (let i = 0; i < 50; i++) form.requestSubmit();
    input.value = "50";
    Math.random = () => 0.99;
    form.requestSubmit();
    form.requestSubmit();
    return [document.querySelectorAll(".falling").length,
      document.querySelector("#balance").textContent,
      document.querySelector("#restart").hidden];
  });
  expect(pending).toEqual([51, "0", true]);
  await expect(page.locator(".falling")).toHaveCount(0);
  await expect(page.locator("#balance")).toHaveText("1200");
  await expect(page.getByText("Drop ball")).toBeEnabled();
});

test("Plinko returns 90% across all 256 equally likely paths", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/color-bet?game=plinko");
  const total = await page.evaluate(async () => {
    let returned = 0;
    for (let path = 0; path < 256; path++) {
      let bit = 0;
      Math.random = () => (path >> bit++) & 1 ? 0.75 : 0.25;
      const [, multiplier] = await dropBall();
      returned += Math.round(10 * multiplier);
    }
    return returned;
  });
  expect(total / (256 * 10)).toBe(0.90);
});
