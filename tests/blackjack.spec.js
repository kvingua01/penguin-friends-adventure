const { test, expect } = require("@playwright/test");

async function deal(page, cards) {
  await page.evaluate(cards => {
    const remaining = Array.from({length:52}, (_,i) => i);
    Math.random = () => {
      const index = remaining.indexOf(cards.shift());
      const draw = (index + 0.5) / remaining.length;
      remaining.splice(index, 1);
      return draw;
    };
  }, cards);
  await page.locator("#deal").click();
}

test("Blackjack, pushes, soft aces and shared credits", async ({page}) => {
  await page.setViewportSize({width:360,height:740});
  await page.goto("/color-bet?mode=zero");
  await page.getByRole("button",{name:"Blackjack"}).click();
  await deal(page,[0,8,12,7]);
  await expect(page.locator("#balance")).toHaveText("110");
  await deal(page,[0,13,12,11]);
  await expect(page.locator("#message")).toContainText("Push");
  await deal(page,[0,13,4,5,9,17]);
  await expect(page.locator("#house .back")).toHaveCount(1);
  await expect(page.getByRole("button", {name:"Roulette"})).toBeDisabled();
  await page.locator("#hit").click();
  await expect(page.locator("#playerTotal")).toContainText("16");
  await expect(page.locator("#double")).toBeDisabled();
  await page.locator("#hit").click();
  await expect(page.locator("#houseTotal")).toContainText("17");
  await expect(page.locator("#balance")).toHaveText("120");
  await page.getByRole("button", {name:"Roulette"}).click();
  await expect(page.locator("button.green")).toBeVisible();
  await expect(page.locator("#balance")).toHaveText("120");
});

test("Double, dealer bust, player bust and restart", async ({page}) => {
  await page.goto("/color-bet?game=blackjack");
  await deal(page,[4,9,5,18,8,12]);
  await page.locator("#double").click();
  await expect(page.locator("#message")).toContainText("Dealer busts · Won 20");
  await page.locator("#stake").fill("120");
  await deal(page,[9,8,5,7,12]);
  await expect(page.locator("#double")).toBeDisabled();
  await page.locator("#hit").click();
  await expect(page.locator("#balance")).toHaveText("0");
  await page.locator("#restart").click();
  await expect(page.locator("#balance")).toHaveText("100");
});
