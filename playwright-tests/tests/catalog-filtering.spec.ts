import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Catalog filters', () => {
  test('AC-UI-03 Search, Genre, and Sort apply on Search and reset to page 1', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();
    await page.getByTestId('next-page').click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Page 2 of 5');
    const pageTwoSummary = await page.getByTestId('results-summary').innerText();

    await page.getByTestId('search-input').fill('Walt Whitman');
    await page.getByTestId('genre-select').selectOption({ label: 'Poetry' });
    await page.getByTestId('sort-select').selectOption({ label: 'Title (A-Z)' });
    expect(await page.getByTestId('results-summary').innerText()).toBe(pageTwoSummary);

    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('page-indicator')).toHaveText('Page 1 of 1');
    const combinedRows = page.getByTestId('book-row');
    expect.soft(await combinedRows.getByTestId('book-author').allTextContents()).toEqual([
      'Walt Whitman',
      'Walt Whitman',
    ]);
    expect
      .soft(await combinedRows.getByTestId('book-genre').allTextContents())
      .toEqual(['Poetry', 'Poetry']);
    const titles = await combinedRows.getByTestId('book-title').allTextContents();
    expect.soft(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)));
  });

  test('AC-UI-05 when nothing matches, the table is empty and "No books match your search." is shown.', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();

    await page.getByTestId('search-input').fill('no-such-catalog-title');
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('empty-state')).toHaveText('No books match your search.');
    await expect(page.getByTestId('book-row')).toHaveCount(0);
  });

  test('applies year sort and partial search', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();

    // 1. Apply year sorting to a result set with books by the same author.
    await page.getByTestId('search-input').fill('Charles Dickens');
    await page.getByTestId('genre-select').selectOption({ label: 'Fiction' });
    await page.getByTestId('sort-select').selectOption({ label: 'Year (oldest first)' });
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('loading')).toBeHidden();
    const years = (await page.getByTestId('book-year').allTextContents()).map(Number);
    expect.soft(years.length).toBeGreaterThan(0);
    expect.soft(years).toEqual([...years].sort((a, b) => a - b));

    // 2. Verify lower-case partial search is case-insensitive.
    await page.getByTestId('search-input').fill('dickens');
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('loading')).toBeHidden();
    expect.soft(await page.getByTestId('book-row').count()).toBe(2);

    // 3. Search for text with no matches and verify the empty state.
    await page.getByTestId('search-input').fill('no-such-catalog-title');
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('empty-state')).toHaveText('No books match your search.');
    expect(await page.getByTestId('book-row').count()).toBe(0);
  });
});
