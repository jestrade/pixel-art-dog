import { expect, test } from '@playwright/test';

test('3D page renders the scene without uncaught errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  const response = await page.goto('/index-3d.html');
  expect(response?.ok()).toBe(true);

  // The action bar is built by the page script, so it proves the module ran.
  await expect(page.getByRole('button', { name: /Jump/ })).toBeVisible();
  await expect(page.locator('.room-label', { hasText: 'Kitchen' })).toBeAttached();

  // Walk the player's dog and check that the game keeps running.
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowRight');
  await page.getByRole('button', { name: /Sit/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/three-d-portrait.png' });
  await page.getByRole('button', { name: /Sit/ }).click();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Wag/ }).click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'test-results/three-d-wag.png' });
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Bark/ }).click();

  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/three-d.png' });

  await page.getByRole('button', { name: /^Zoom/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/three-d-zoom.png' });
  expect(errors).toEqual([]);
});
