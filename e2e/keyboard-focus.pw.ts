import { expect, test } from '@playwright/test';

for (const path of ['/index-2d.html', '/index-3d.html']) {
  test(`choosing a breed gives the keyboard back to the dog on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole('button', { name: 'Dogs' }).click();

    const picker = page.getByRole('combobox').first();
    await picker.focus();
    await expect(picker).toBeFocused();
    await picker.selectOption({ index: 1 });
    await expect(picker).not.toBeFocused();
    const chosen = await picker.inputValue();

    // The game calls preventDefault on the keys it handles, and ignores them while a picker has focus.
    await page.evaluate(() => {
      window.addEventListener('keydown', (e) => {
        document.body.dataset.handledKey = e.defaultPrevented ? e.code : '';
      });
    });
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('body')).toHaveAttribute('data-handled-key', 'ArrowDown');
    await expect(picker).toHaveValue(chosen);
  });
}
