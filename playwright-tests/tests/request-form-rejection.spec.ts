import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Request form API errors', () => {
  test('AC-UI-14 if the API rejects the request its error message is shown and the form stays visible', async ({
    page,
    request,
  }) => {
    // 1. Exhaust the seeded copies through the API.
    const exhaustResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 3 },
    });
    expect(exhaustResponse.status()).toBe(201);

    // 2. Submit another valid-looking request through the UI.
    await page.goto('/request.html?id=8');
    await page.getByTestId('request-book-title').waitFor();
    await page.getByTestId('name-input').fill('John Doe');
    await page.getByTestId('email-input').fill('john@example.com');
    await page.getByTestId('quantity-input').fill('1');
    await page.getByTestId('submit-request').click();

    // 3. Verify the conflict message is visible and the form remains available.
    await expect(page.getByTestId('request-error')).toHaveText(
      'Only 0 copies available',
    );
    await expect(page.getByTestId('request-form')).toBeVisible();
  });
});
