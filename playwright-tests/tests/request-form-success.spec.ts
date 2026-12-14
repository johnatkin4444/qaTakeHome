import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Request form submission', () => {
  test('AC-UI-11 shows the title of the book being requested', async ({ page, request }) => {
    const bookResponse = await request.get('/api/books/8');
    expect(bookResponse.status()).toBe(200);
    const book = await bookResponse.json();

    await page.goto('/request.html?id=8');
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('nav-catalog')).toHaveAttribute('href', '/');
    await expect(page.getByTestId('nav-requests')).toHaveAttribute('href', '/requests.html');
    await expect(page.getByTestId('request-book-title')).toHaveText(book.title);
  });

  test('AC-UI-13 valid submission confirms the request and links to all requests', async ({
    page,
  }) => {
    await page.goto('/request.html?id=8');
    await expect(page.getByTestId('loading')).toBeHidden();

    await page.getByTestId('name-input').fill('Jane Doe');
    await page.getByTestId('email-input').fill('jane@example.com');
    await page.getByTestId('quantity-input').fill('1');
    await page.getByTestId('submit-request').click();

    await expect(page.getByTestId('request-success-message')).toHaveText(
      /^Request REQ-\d{4} received\. We'll email jane@example\.com when it's ready\.$/,
    );
    await expect(page.getByTestId('request-form')).toBeHidden();
    await expect(page.getByTestId('view-requests-link')).toHaveAttribute(
      'href',
      '/requests.html',
    );
  });

  test('AC-INT-01 a request created through the UI is returned by the GET /api/requests with the same values', async ({
    page,
    request,
  }) => {
    const bookResponse = await request.get('/api/books/8');
    expect(bookResponse.status()).toBe(200);
    const book = await bookResponse.json();

    await page.goto('/request.html?id=8');
    await expect(page.getByTestId('loading')).toBeHidden();
    await page.getByTestId('name-input').fill('Jane Doe');
    await page.getByTestId('email-input').fill('jane@example.com');
    await page.getByTestId('quantity-input').fill('2');
    await page.getByTestId('submit-request').click();
    await expect(page.getByTestId('request-success-message')).toBeVisible();

    const requestsResponse = await request.get('/api/requests');
    expect(requestsResponse.status()).toBe(200);
    expect(await requestsResponse.json()).toEqual([
      {
        requestId: expect.stringMatching(/^REQ-\d{4}$/),
        bookId: book.id,
        bookTitle: book.title,
        name: 'Jane Doe',
        email: 'jane@example.com',
        quantity: 2,
        status: 'received',
      },
    ]);
  });

  test('AC-INT-03 request creation synchronizes book availability across API and UI', async ({
    page,
    request,
  }) => {
    // 1. Read the initial book inventory and open its request form.
    const initialBook = await (await request.get('/api/books/8')).json();
    await page.goto('/request.html?id=8');

    // 2. Submit a valid request.
    await page.getByTestId('name-input').fill('Jane Doe');
    await page.getByTestId('email-input').fill('jane@example.com');
    await page.getByTestId('quantity-input').fill('1');
    await page.getByTestId('submit-request').click();

    // 3. Verify the updated inventory and status in the API, catalog, and detail page.
    const updatedBook = await (await request.get('/api/books/8')).json();
    expect(updatedBook.copiesAvailable).toBe(initialBook.copiesAvailable - 1);
    expect(updatedBook.available).toBe(true);

    await page.goto('/');
    await expect(page.getByTestId('loading')).toBeHidden();
    const catalogRow = page
      .getByTestId('book-row')
      .filter({ hasText: 'A Tale of Two Cities' });
    await expect(catalogRow.getByTestId('book-status')).toHaveText('Available');

    await page.goto('/book.html?id=8');
    await expect(page.getByTestId('detail-copies')).toHaveText(
      String(updatedBook.copiesAvailable),
    );
    await expect(page.getByTestId('detail-status')).toHaveText('Available');
  });
});
