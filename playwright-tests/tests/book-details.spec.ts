import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Book details', () => {
  test('shows book information and availability states', async ({ page, request }) => {
    // 1. Load a known available book and its API record.
    const book = await (await request.get('/api/books/8')).json();
    await page.goto('/book.html?id=8');
    await expect(page.getByTestId('loading')).toBeHidden();

    // 2. Verify detail fields match the catalog API and the request link is available.
    await expect(page.getByTestId('detail-title')).toHaveText(book.title);
    await expect(page.getByTestId('detail-author')).toHaveText(book.author);
    await expect(page.getByTestId('detail-genre')).toHaveText(book.genre);
    await expect.soft(page.getByTestId('detail-published')).toHaveText(
      String(book.publishedYear),
    );
    await expect(page.getByTestId('detail-pages')).toHaveText(String(book.pages));
    await expect(page.getByTestId('detail-copies')).toHaveText(
      String(book.copiesAvailable),
    );
    await expect(page.getByTestId('detail-status')).toHaveText('Available');
    await expect(page.getByTestId('request-link')).toBeVisible();

    // 3. Load a checked-out book and verify its request link is unavailable.
    await page.goto('/book.html?id=7');
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('detail-status')).toHaveText('Checked out');
    await expect(page.getByTestId('request-link')).toBeHidden();
    await expect(page.getByTestId('checked-out-note')).toHaveText(
      'This book is currently checked out.',
    );

    // 4. Load a missing book and verify only the not-found message is shown.
    await page.goto('/book.html?id=999999');
    await expect(page.getByTestId('not-found')).toHaveText('Book not found.');
    await expect(page.getByTestId('detail-title')).toBeHidden();
    await expect(page.getByTestId('book-details')).toBeHidden();
  });
});
