import { expect, test } from '@playwright/test';

const BAR = 'This is a demo. The gym, its people, reviews and prices are made up.';

test('the demo site says what is made up', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(BAR)).toBeVisible();
  await page.getByRole('link', { name: 'Try it without an account' }).click();
  await expect(page.getByRole('heading', { name: 'Try a demo account' })).toBeVisible();

  await page.goto('/memberships');
  await expect(page.getByText('Example prices. Nobody has to pay.')).toBeVisible();
  await page.goto('/contact');
  await expect(page.getByRole('main').getByText('Example address')).toBeVisible();
});

test("a real gym's site has no demo labels", async ({ page }) => {
  await page.route('**/api/settings', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data = { ...body.data, demoLogin: false, updatedAt: new Date().toISOString() };
    await route.fulfill({ response, json: body });
  });
  await page.goto('/contact');
  await expect(page.getByRole('heading', { name: 'Where we are' })).toBeVisible();
  await expect(page.getByText(BAR)).toHaveCount(0);
  await expect(page.getByText('Example address')).toHaveCount(0);
});
