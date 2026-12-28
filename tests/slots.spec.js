const { test, expect } = require("@playwright/test");

async function draw(page, values) {
  await page.evaluate(sequence => {
    Math.random = () => sequence.shift();
  }, values);
  await page.locator("#pull").click();
}

test("Slots settle the displayed reels and share credits across games", async ({page}) => {
  await page.setViewportSize({width:360,height:740});
  await page.goto("/color-bet?game=slots");
  await draw(page, [0.99,0.99,0.99]);
  await expect(page.locator("#pull")).toBeDisabled();
  await expect(page.getByRole("button",{name:"Roulette"})).toBeDisabled();
  await expect(page.locator("#balance")).toHaveText("245");
  await expect(page.locator(".reel")).toHaveText(["7","7","7"]);
  await page.emulateMedia({reducedMotion:"reduce"});
  await draw(page, [0,0,0]);
  await expect(page.locator("#balance")).toHaveText("270");
  await draw(page, [0,0.7,0]);
  await expect(page.locator("#balance")).toHaveText("275");
  await draw(page, [0,0.2,0.4]);
  await expect(page.locator("#balance")).toHaveText("270");
  await expect(page.locator("#slotBet")).toHaveValue("5");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  for (const name of ["Roulette","Blackjack","Slots"]) {
    await page.getByRole("button",{name}).click();
    await expect(page.locator("h1")).toContainText(name);
    await expect(page.locator("#balance")).toHaveText("270");
  }
});

test("Slots reject excessive bets and allow restarting at zero", async ({page}) => {
  await page.goto("/color-bet?game=slots");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.locator("#slotBet").fill("101");
  await page.locator("#pull").click();
  await expect(page.locator("#balance")).toHaveText("100");
  await page.locator("#slotBet").fill("100");
  await draw(page, [0,0.2,0.4]);
  await expect(page.locator("#balance")).toHaveText("0");
  await page.locator("#restart").click();
  await expect(page.locator("#balance")).toHaveText("100");
});
