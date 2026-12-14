import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Catalog browsing', () => {
  test('shows catalog data and supports pagination and book navigation', async ({ page }) => {
    // 1. Open the catalog and wait for its initial data to load.
    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();

    // 2. Verify the header, catalog columns, first-page summary, and row contents.
    await expect(page.getByTestId('nav-catalog')).toHaveAttribute('href', '/');
    await expect(page.getByTestId('nav-requests')).toHaveAttribute('href', '/requests.html');
    await expect(page.getByTestId('results-summary')).toHaveText('Showing 1-5 of 23 books');
    await expect(page.getByRole('columnheader')).toHaveText([
      'Title',
      'Author',
      'Genre',
      'Year',
      'Status',
    ]);

    const firstPageStatuses = await page.getByTestId('book-status').allTextContents();
    expect.soft(await page.getByTestId('book-row').count()).toBe(5);
    expect.soft(firstPageStatuses).toContain('Available');
    expect.soft(firstPageStatuses).toContain('Checked out');

    // 3. Move forward through the catalog and record each page's row count.
    const pageSizes = [await page.getByTestId('book-row').count()];
    for (let pageNumber = 2; pageNumber <= 5; pageNumber += 1) {
      await page.getByTestId('next-page').click();
      await expect(page.getByTestId('page-indicator')).toHaveText(
        `Page ${pageNumber} of 5`,
      );
      pageSizes.push(await page.getByTestId('book-row').count());
    }

    // 4. Verify the last-page controls and navigate back to the first page.
    await expect.soft(page.getByTestId('next-page')).toBeDisabled();
    for (let pageNumber = 4; pageNumber >= 1; pageNumber -= 1) {
      await page.getByTestId('prev-page').click();
      await expect(page.getByTestId('page-indicator')).toHaveText(
        `Page ${pageNumber} of 5`,
      );
    }
    await expect(page.getByTestId('prev-page')).toBeDisabled();
    expect.soft(pageSizes).toEqual([5, 5, 5, 5, 3]);

    // 5. Follow a title link to its book detail page.
    await page.getByTestId('book-title').first().click();
    await expect(page).toHaveURL(/\/book\.html\?id=\d+$/);
  });
});
