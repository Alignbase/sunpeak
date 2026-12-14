import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const staticProxy = readFileSync(new URL('../../dist/sandbox-proxy.html', import.meta.url), 'utf8');

for (const mode of ['static', 'srcdoc'] as const) {
  test(`${mode} delivers updates only to the original embedded document`, async ({ page }) => {
    await page.route('https://sandbox.test/proxy.html', (route) =>
      route.fulfill({ contentType: 'text/html', body: staticProxy })
    );
    await page.goto(
      '/tests/e2e/fixtures/embedded-resource.html?' +
        (mode === 'static' ? 'sandbox=https://sandbox.test/proxy.html' : '')
    );
    const app = page.frameLocator('iframe').frameLocator('iframe');
    await expect(app.locator('output')).toHaveText('0');
    expect(
      await app.locator('output').evaluate((node) =>
        (
          node.ownerDocument as Document & {
            featurePolicy: { allowsFeature(name: string): boolean };
          }
        ).featurePolicy.allowsFeature('clipboard-write')
      )
    ).toBe(true);
    await expect(page.locator('#events')).toHaveText('ready');
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(app.locator('output')).toHaveText('1');

    const resource = page.frames().find((frame) => frame.parentFrame()?.parentFrame());
    expect(resource).toBeDefined();
    await page.route('https://replacement.test/preview', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<output>idle</output><script>addEventListener("message", () => document.querySelector("output").textContent = "received");</script>',
      })
    );
    await resource!.goto('https://replacement.test/preview');
    await page.getByRole('button', { name: 'Update' }).click();
    // Wait two rendering turns so the parent has committed its update.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    );
    await expect(app.locator('output')).toHaveText('idle');
  });
}

test('an outdated hosted proxy reports which file to update', async ({ page }) => {
  await page.route('https://sandbox.test/old.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<script>parent.postMessage({jsonrpc: '2.0', method: 'ui/notifications/sandbox-proxy-ready', params: {}}, '*')</script>`,
    })
  );
  const diagnostic = page.waitForEvent('console', {
    predicate: (message) =>
      message.type() === 'error' && message.text().includes('Update sandbox-proxy.html'),
  });
  await page.goto(
    '/tests/e2e/fixtures/embedded-resource.html?sandbox=https://sandbox.test/old.html'
  );
  await diagnostic;
  await expect(page.locator('#events')).toBeEmpty();
});

test('a low-level host can connect to its proxy using the iframe window', async ({ page }) => {
  await page.route('https://sandbox.test/proxy.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: staticProxy })
  );
  await page.goto(
    '/tests/e2e/fixtures/embedded-resource.html?lowLevel&sandbox=https://sandbox.test/proxy.html'
  );
  await expect(page.frameLocator('iframe').frameLocator('iframe').locator('output')).toHaveText(
    'connected'
  );
});
