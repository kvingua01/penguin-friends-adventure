const { test, expect } = require("@playwright/test");

test("Plinko and racing share credits and lock navigation while playing", async ({page}) => {
  await page.setViewportSize({width:360,height:780});
  await page.goto("/color-bet?game=plinko");
  await page.evaluate(() => Math.random = () => 0);
  await page.getByText("Drop ball").click();
  const racing = page.getByRole("button",{name:"Horse Racing"});
  await expect(racing).toBeDisabled();
  await expect(page.locator("#balance")).toHaveText("165");
  await expect(page.locator("#ball")).toHaveAttribute("cx","25");
  await racing.click();
  await page.locator("#pick").selectOption("1");
  await page.evaluate(() => Math.random = () => 0.3);
  await page.getByText("Start race").click();
  await expect(page.getByRole("button",{name:"Plinko"})).toBeDisabled();
  await expect(page.locator("#balance")).toHaveText("180",{timeout:8000});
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
