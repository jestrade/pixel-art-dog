import { expect, test } from '@playwright/test';

// Count sounds the page starts, so the test can tell the bark was played without listening.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { woofs: number };
    w.woofs = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      w.woofs++;
      return start.apply(this, args);
    };
  });
});

for (const path of ['/index-2d.html', '/index-3d.html']) {
  test(`barking plays a woof on ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(path);
    await page.waitForLoadState('networkidle'); // bark.mp3 is fetched and decoded

    await page.getByRole('button', { name: /Bark/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { woofs: number }).woofs)).toBe(1);

    await page.waitForTimeout(1200); // the bark ends
    await page.keyboard.press('KeyB');
    await expect.poll(() => page.evaluate(() => (window as unknown as { woofs: number }).woofs)).toBe(2);
    expect(errors).toEqual([]);
  });
}
