const { test, expect } = require("@playwright/test");
test("Only the admin can grant saved points to a zero-balance player", async ({page,browser,request}) => {
  const name = 'test_' + Date.now();
  const path = '/color-bet?game=plinko';
  await page.goto(path);
  await page.click('#account');
  await page.fill('#username',name);
  await page.fill('#pass','example-test-only');
  await page.click('#register');
  await expect(page.locator('#points')).toHaveText('0 account points');
  await expect(page.locator('#balance')).toHaveText('0');
  await expect(page.locator('#restart')).toBeHidden();
  const login = await request.post('/api/points/login',{data:{name,password:'example-test-only'}});
  const headers = {Authorization:'Bearer '+(await login.json()).token};
  for (const [action,amount,status] of [['grant',100,401],['play',-10,400],['play',1,409]]) {
    const result = await request.post('/api/points/'+action,{data:{name,amount},headers});
    expect(result.status()).toBe(status);
  }
  const admin = await browser.newPage();
  await admin.goto(path);
  await admin.click('#admin');
  await admin.fill('#pass','wrong');
  await admin.click('#signin button:first-of-type');
  await expect(admin.locator('#feedback')).toContainText('failed');
  await admin.fill('#pass','local-test-only');
  await admin.click('#signin button:first-of-type');
  await admin.selectOption('#players',name);
  await admin.fill('#amount','25');
  await admin.click('#submitPoints');
  await expect(admin.locator('#feedback')).toContainText('25 points');
  await admin.close();
  await page.click('#dismiss');
  await page.click('#account');
  await expect(page.locator('#points')).toHaveText('25 account points');
  await page.fill('#amount','10');
  await page.click('#submitPoints');
  await expect(page.locator('#balance')).toHaveText('10');
  await expect(page.locator('#points')).toHaveText('15 account points');
});
