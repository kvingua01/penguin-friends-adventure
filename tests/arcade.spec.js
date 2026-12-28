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
  await expect(page.locator("#plinko p")).toHaveText("0× · No payout");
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
    await expect(page.locator("#plinko p")).toHaveText(multiplier === "2×" ? "2× · Won 3" : "0.2× · Won 0.6 · Net −2.4");
    await expect(page.locator("#balance")).toHaveText(balance);
  }
  await page.getByRole("button", { name: "Horse Racing" }).click();
  await page.getByRole("spinbutton").fill("101");
  await page.evaluate(() => Math.random = () => 0.8);
  await page.getByText("Start race").click();
  await expect(page.locator("#balance")).toHaveText("0.2");
  await expect(page.locator("#restart")).toBeVisible();
});

test("Plinko enforces 350 ms between drops and celebrates both high payouts", async ({page}) => {
  await page.goto("/color-bet?game=plinko");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+2000));
  await page.evaluate(() => {
    let draws = 0;
    Math.random = () => draws++ === 8 ? 0.8 : 0;
    document.querySelector("#plinko").requestSubmit();
  });
  const drop = page.getByText("Drop ball");
  await page.clock.runFor(349);
  await expect(drop).toBeDisabled();
  await page.locator("#plinko").evaluate(form => form.requestSubmit());
  await expect(page.locator("#balance")).toHaveText("95");
  await page.clock.runFor(1);
  await expect(drop).toBeEnabled();
  await page.getByRole("spinbutton").fill("95");
  await page.locator("#plinko").evaluate(form => form.requestSubmit());
  const colors = await page.locator(".falling").evaluateAll(nodes => nodes.map(n => n.getAttribute("fill")));
  expect(new Set(colors).size).toBe(2);
  await expect(page.locator("#balance")).toHaveText("0");
  await expect(page.locator("#restart")).toBeHidden();
  await page.clock.runFor(1950);
  await expect(page.locator(".confetti")).toHaveCount(1);
  await expect(page.locator("#balance")).toHaveText("60");
  await page.clock.runFor(350);
  await expect(page.locator(".confetti")).toHaveCount(2);
  await expect(page.locator("#balance")).toHaveText("487.5");
  await page.clock.runFor(1400);
  await expect(page.locator(".confetti, .falling")).toHaveCount(0);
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

test("Five Plinko balls can launch 350 ms apart", async ({page}) => {
  await page.goto("/color-bet?game=plinko");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+2000));
  for (let i = 0; i < 5; i++) {
    await page.locator("#plinko button[type=submit]").evaluate(button => button.click());
    await page.clock.runFor(350);
  }
  await expect(page.locator(".falling")).toHaveCount(5);
  await expect(page.locator("#balance")).toHaveText("75");
});

test("Both 0.2× pockets briefly show three confetti pieces", async ({page}) => {
  await page.goto("/color-bet?game=plinko");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+2000));
  for (const rights of [3, 5]) {
    await page.evaluate(n => {
      Math.random = () => n-- > 0 ? 0.75 : 0.25;
      document.querySelector("#plinko").requestSubmit();
    }, rights);
    await page.clock.runFor(2300);
    await expect(page.locator(".confetti rect")).toHaveCount(3);
    await expect(page.locator("#plinko p")).toHaveText("0.2× · Won 1 · Net −4");
    await page.clock.runFor(350);
    await expect(page.locator(".confetti")).toHaveCount(0);
  }
});

test("Plinko background dots continue the staggered peg rows", async ({page}) => {
  await page.goto("/color-bet?game=plinko");
  await expect(page.locator("#pins circle")).toHaveCount(36);
  await expect(page.locator("#stardust circle")).toHaveCount(32);
  for (let row = 0; row < 8; row++) {
    const xs = await page.locator(`#plinko circle[cy="${42 + row*32}"]`).evaluateAll(
      dots => dots.map(dot => dot.cx.baseVal.value).sort((a,b) => a-b)
    );
    expect(xs).toEqual(Array.from({length: 9 - row%2}, (_, i) => 25 + 25*(row%2) + 50*i));
  }
});
