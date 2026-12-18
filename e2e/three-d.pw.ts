import { expect, test, type Page } from '@playwright/test';

// The checks are independent, so they can run side by side.
test.describe.configure({ mode: 'parallel' });

/** Opens the 3D page and collects uncaught errors and shaders that fail to compile (three.js logs those). */
async function open3d(page: Page, query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.location().url.endsWith('/favicon.ico')) errors.push(message.text());
  });
  const response = await page.goto(`/index-3d.html${query}`);
  expect(response?.ok()).toBe(true);
  // The action bar is built by the page script, so it proves the module ran.
  await expect(page.getByRole('button', { name: /Jump/ })).toBeVisible();
  await page.waitForTimeout(2500); // the view glides from the whole house into the dog's room
  return errors;
}

test('3D page renders the scene without uncaught errors', async ({ page }) => {
  const errors = await open3d(page);
  await page.screenshot({ path: 'test-results/three-d-initial.png' });
  await expect(page.locator('.room-label', { hasText: 'Kitchen' })).toBeAttached();

  // Walk the player's dog and check that the game keeps running.
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowRight');
  await page.getByRole('button', { name: /Sit/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/three-d-portrait.png' });
  expect(errors).toEqual([]);
});

test('3D page shows the wag and bark actions', async ({ page }) => {
  const errors = await open3d(page);
  await page.getByRole('button', { name: /Wag/ }).click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'test-results/three-d-wag.png' });
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Bark/ }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/three-d.png' });
  expect(errors).toEqual([]);
});

test('3D page shows the whole house', async ({ page }) => {
  const errors = await open3d(page);
  await page.getByRole('button', { name: /^Exit zoom/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/three-d-zoom.png' });
  expect(errors).toEqual([]);
});

test('3D page runs at the reduced quality used on touch devices', async ({ page }) => {
  const errors = await open3d(page, '?quality=0.5');
  await page.screenshot({ path: 'test-results/three-d-low.png' });
  expect(errors).toEqual([]);
});

test('every dog breed can be picked on the 3D page', async ({ page }) => {
  const models = new Set<string>();
  page.on('response', (response) => {
    const file = /(\w+)\.glb/.exec(response.url());
    if (file && response.ok()) models.add(file[1]);
  });
  const errors = await open3d(page);
  expect([...models].sort()).toEqual(['malinois', 'shiba']);
  await page.getByRole('button', { name: 'Dogs' }).click();
  for (const breed of ['Belgian Malinois', 'Shiba Inu']) {
    await page.locator('#breed-0').selectOption({ label: breed });
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: 'test-results/three-d-breeds.png' });
  expect(errors).toEqual([]);
});
