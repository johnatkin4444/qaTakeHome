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
  test('AC-UI-04 Previous is disabled on page 1 and Next is disabled on the last page', async ({
    page,
    request,
  }) => {
    const catalogResponse = await request.get('/api/books');
    expect(catalogResponse.status()).toBe(200);
    const catalog = await catalogResponse.json();
    expect(catalog.totalPages).toBeGreaterThan(1);

    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('page-indicator')).toHaveText(
      `Page 1 of ${catalog.totalPages}`,
    );
    await expect(page.getByTestId('prev-page')).toBeDisabled();

    for (let pageNumber = 2; pageNumber <= catalog.totalPages; pageNumber += 1) {
      await page.getByTestId('next-page').click();
      await expect(page.getByTestId('page-indicator')).toHaveText(
        `Page ${pageNumber} of ${catalog.totalPages}`,
      );
    }

    await expect(page.getByTestId('next-page')).toBeDisabled();
  });

  test('AC-UI-02 the summary reads `Showing X-Y of Z books` and matches the rows shown.', async ({
    page,
    request,
  }) => {
    const catalogResponse = await request.get('/api/books');
    expect(catalogResponse.status()).toBe(200);
    const catalog = await catalogResponse.json();

    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();

    const rowCount = await page.getByTestId('book-row').count();
    const summary = await page.getByTestId('results-summary').innerText();
    const summaryParts = summary.match(/^Showing (\d+)-(\d+) of (\d+) books$/);
    expect(summaryParts).not.toBeNull();

    if (summaryParts) {
      const start = Number(summaryParts[1]);
      const end = Number(summaryParts[2]);
      const total = Number(summaryParts[3]);
      expect(start).toBe(1);
      expect(end).toBe(rowCount);
      expect(total).toBe(catalog.total);
    }
  });

  test('AC-UI-01 shows a table of books with Title, Author, Genre, Year, and Status, 5 per page.', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();

    await expect(page.getByTestId('nav-catalog')).toHaveAttribute('href', '/');
    await expect(page.getByTestId('nav-requests')).toHaveAttribute('href', '/requests.html');
    await expect(page.getByRole('columnheader')).toHaveText([
      'Title',
      'Author',
      'Genre',
      'Year',
      'Status',
    ]);

    await expect(page.getByTestId('book-row')).toHaveCount(5);
    await expect(page.getByTestId('book-title')).toHaveCount(5);
    await expect(page.getByTestId('book-author')).toHaveCount(5);
    await expect(page.getByTestId('book-genre')).toHaveCount(5);
    await expect(page.getByTestId('book-year')).toHaveCount(5);
    await expect(page.getByTestId('book-status')).toHaveCount(5);
  });

  test('AC-UI-07 book status shows "Available" when the book has copies available, otherwise "Checked out".', async ({
    page,
    request,
  }) => {
    const response = await request.get('/api/books');
    expect(response.status()).toBe(200);
    const catalog = await response.json();
    expect(catalog.items.some((book: { copiesAvailable: number }) => book.copiesAvailable > 0))
      .toBe(true);
    expect(catalog.items.some((book: { copiesAvailable: number }) => book.copiesAvailable === 0))
      .toBe(true);

    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();

    for (const book of catalog.items) {
      const row = page.locator(
        `[data-testid="book-row"][data-book-id="${book.id}"]`,
      );
      await expect(row.getByTestId('book-status')).toHaveText(
        book.copiesAvailable > 0 ? 'Available' : 'Checked out',
      );
    }
  });

  test('AC-UI-06 clicking a book title opens that books detail page', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();

    const firstRow = page.getByTestId('book-row').first();
    const titleLink = firstRow.getByTestId('book-title');
    const expectedTitle = await titleLink.innerText();
    const href = await titleLink.getAttribute('href');
    expect(href).toMatch(/^\/book\.html\?id=\d+$/);

    await titleLink.click();
    await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === href);
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('detail-title')).toHaveText(expectedTitle);
  });

  test('shows catalog data and supports pagination', async ({ page }) => {
    // 1. Open the catalog and wait for its initial data to load.
    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();

    // 2. Verify the header, catalog columns, first-page summary, and row contents.
    await expect(page.getByTestId('nav-catalog')).toHaveAttribute('href', '/');
    await expect(page.getByTestId('nav-requests')).toHaveAttribute('href', '/requests.html');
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

    // 4. Navigate back to the first page.
    for (let pageNumber = 4; pageNumber >= 1; pageNumber -= 1) {
      await page.getByTestId('prev-page').click();
      await expect(page.getByTestId('page-indicator')).toHaveText(
        `Page ${pageNumber} of 5`,
      );
    }
    expect.soft(pageSizes).toEqual([5, 5, 5, 5, 3]);

  });
});
