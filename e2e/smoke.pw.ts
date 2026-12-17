import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('home page links to both versions', async ({ page }) => {
  const errors = trackErrors(page);
  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);

  const nav = page.getByRole('navigation', { name: 'Game version' });
  await expect(nav.getByRole('link', { name: '2D' })).toBeVisible();
  await expect(nav.getByRole('link', { name: '3D' })).toBeVisible();

  await page.getByRole('link', { name: /Play 2D/ }).click();
  await expect(page).toHaveURL(/index-2d\.html$/);
  expect(errors).toEqual([]);
});

test('2D page shows the shared navigation and switches to 3D', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/index-2d.html');

  const nav = page.getByRole('navigation', { name: 'Game version' });
  await expect(nav.getByRole('link', { name: '2D' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: /Jump/ })).toBeVisible();
  await page.screenshot({ path: 'test-results/two-d.png' });

  await nav.getByRole('link', { name: '3D' }).click();
  await expect(page).toHaveURL(/index-3d\.html$/);
  await expect(page.getByRole('navigation', { name: 'Game version' }).getByRole('link', { name: '3D' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(errors).toEqual([]);
});
