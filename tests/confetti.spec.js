const {test,expect} = require("@playwright/test");

for (const [game, duration] of [["roulette",2800],["blackjack",0],["slots",1600],["racing",4800],["plinko",2200]]) {
  test(game + " shows and removes winning confetti", async ({page}) => {
    await page.goto("/color-bet?game="+game);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now()+2000));
    await page.evaluate(game => {
      const draws = game === "blackjack" ? [0, 0.15, 0.205, 0.12] : game === "plinko" ? [0.9,0.9] : [];
      Math.random = () => draws.shift() ?? 0;
      if (game === "roulette") {
        document.querySelector("button.red").click();
        document.querySelector("#roulette input").value = "5";
      }
      const target = document.getElementById(game);
      (target.matches("form") ? target : target.querySelector("form")).requestSubmit();
    },game);
    await page.clock.runFor(duration+150);
    await expect(page.locator(".confetti")).toHaveCount(1);
    await expect(page.locator(".confetti rect").first()).toBeVisible();
    await page.clock.runFor(1400);
    await expect(page.locator(".confetti")).toHaveCount(0);
  });
}
