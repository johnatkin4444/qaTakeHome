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
  test('AC-UI-08 shows the book title, author, genre, year, pages, copies available, and status', async ({
    page,
    request,
  }) => {
    const response = await request.get('/api/books/8');
    expect(response.status()).toBe(200);
    const book = await response.json();

    await page.goto('/book.html?id=8');
    await expect(page.getByTestId('loading')).toBeHidden();

    await expect(page.getByTestId('nav-catalog')).toHaveAttribute('href', '/');
    await expect(page.getByTestId('nav-requests')).toHaveAttribute('href', '/requests.html');
    await expect.soft(page.getByTestId('detail-title')).toHaveText(book.title);
    await expect.soft(page.getByTestId('detail-author')).toHaveText(book.author);
    await expect.soft(page.getByTestId('detail-genre')).toHaveText(book.genre);
    await expect.soft(page.getByTestId('detail-published')).toHaveText(
      String(book.publishedYear),
    );
    await expect.soft(page.getByTestId('detail-pages')).toHaveText(String(book.pages));
    await expect.soft(page.getByTestId('detail-copies')).toHaveText(
      String(book.copiesAvailable),
    );
    await expect.soft(page.getByTestId('detail-status')).toHaveText(
      book.copiesAvailable > 0 ? 'Available' : 'Checked out',
    );
  });

  test('AC-UI-09 nonexistent ID shows only the Book not found message', async ({ page }) => {
    await page.goto('/book.html?id=999999');
    await expect(page.getByTestId('not-found')).toHaveText('Book not found.');
    await expect(page.getByTestId('book-details')).toBeHidden();

    for (const testId of [
      'detail-title',
      'detail-author',
      'detail-genre',
      'detail-published',
      'detail-pages',
      'detail-copies',
      'detail-status',
      'request-link',
      'checked-out-note',
    ]) {
      await expect(page.getByTestId(testId)).toBeHidden();
    }
  });

  test('AC-UI-10 available books open their request form and checked-out books show the unavailable state', async ({
    page,
    request,
  }) => {
    const availableBookResponse = await request.get('/api/books/8');
    expect(availableBookResponse.status()).toBe(200);
    const availableBook = await availableBookResponse.json();
    expect(availableBook.copiesAvailable).toBeGreaterThan(0);

    await page.goto('/book.html?id=8');
    await expect(page.getByTestId('loading')).toBeHidden();
    const requestLink = page.getByTestId('request-link');
    await expect(requestLink).toBeVisible();
    await expect(requestLink).toHaveAttribute('href', '/request.html?id=8');
    await requestLink.click();
    await expect(page).toHaveURL(/\/request\.html\?id=8$/);
    await expect(page.getByTestId('request-book-title')).toHaveText(availableBook.title);

    const checkedOutBookResponse = await request.get('/api/books/7');
    expect(checkedOutBookResponse.status()).toBe(200);
    const checkedOutBook = await checkedOutBookResponse.json();
    expect(checkedOutBook.copiesAvailable).toBe(0);

    await page.goto('/book.html?id=7');
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('request-link')).toBeHidden();
    await expect(page.getByTestId('checked-out-note')).toHaveText(
      'This book is currently checked out.',
    );
  });
});
