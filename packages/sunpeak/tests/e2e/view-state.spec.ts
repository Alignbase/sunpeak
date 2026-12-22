import { expect, test } from '@playwright/test';

const url = '/tests/e2e/fixtures/view-state.html?sidebar=false';

for (const host of ['chatgpt', 'claude']) {
  test(`${host} restores view state after a reload when it is turned on`, async ({ page }) => {
    await page.goto(`${url}&host=${host}&viewState=true`);
    const app = page.frameLocator('iframe').frameLocator('iframe');
    await expect(app.locator('#restored')).toHaveText('null');

    await app.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(app.locator('#saved')).toHaveText('ok');
    await app.getByRole('button', { name: 'Save too much' }).click();
    await expect(app.locator('#saved')).toHaveText('-32602');

    await page.reload();
    await expect(app.locator('#restored')).toHaveText('{"tab":"details"}');
  });

  test(`${host} does not advertise view state by default`, async ({ page }) => {
    await page.goto(`${url}&host=${host}`);
    const app = page.frameLocator('iframe').frameLocator('iframe');
    await expect(app.locator('#restored')).toHaveText('unsupported');
  });
}
