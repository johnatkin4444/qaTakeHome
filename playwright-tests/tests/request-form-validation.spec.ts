import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Request form validation', () => {
  test('AC-UI-12 validates name, email, and quantity without. Invalid forms are not sent to the API', async ({
    page,
  }) => {
    // 1. Open the request form for a seeded book.
    let requestSubmissions = 0;
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/requests')) {
        requestSubmissions += 1;
      }
    });

    await page.goto('/request.html?id=8');
    await expect(page.getByTestId('request-book-title')).toHaveText('A Tale of Two Cities');

    // 2. Enter a short name, invalid email, and out-of-range quantity.
    await page.getByTestId('name-input').fill('J');
    await page.getByTestId('email-input').fill('not-an-email');
    await page.getByTestId('quantity-input').fill('6');
    await page.getByTestId('submit-request').click();

    // 3. Verify each field error is shown and the form remains unsubmitted.
    await expect(page.getByTestId('name-error')).toHaveText(
      'Name must be 2-50 characters.',
    );
    await expect(page.getByTestId('email-error')).toHaveText(
      'Enter a valid email address.',
    );
    await expect(page.getByTestId('quantity-error')).toHaveText(
      'Quantity must be between 1 and 5.',
    );
    await expect(page.getByTestId('request-form')).toBeVisible();
    expect(requestSubmissions).toBe(0);

    // Verify the upper name limit and lower quantity limit are enforced too.
    await page.getByTestId('name-input').fill('J'.repeat(51));
    await page.getByTestId('email-input').fill('jane@example.com');
    await page.getByTestId('quantity-input').fill('0');
    await page.getByTestId('submit-request').click();

    await expect(page.getByTestId('name-error')).toHaveText(
      'Name must be 2-50 characters.',
    );
    await expect(page.getByTestId('email-error')).toHaveText('');
    await expect(page.getByTestId('quantity-error')).toHaveText(
      'Quantity must be between 1 and 5.',
    );
    await expect(page.getByTestId('request-form')).toBeVisible();
    expect(requestSubmissions).toBe(0);
  });
});
