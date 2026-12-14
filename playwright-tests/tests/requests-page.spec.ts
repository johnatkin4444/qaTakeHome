import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Requests page', () => {
  test('AC-UI-15 lists all current requests, newest first, with requestID, Book, Name, Email, Quantity, Status and count', async ({
    page,
    request,
  }) => {
    // 1. Create two API requests and open the requests page.
    const firstResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 1 },
    });
    expect(firstResponse.status()).toBe(201);
    const firstRequest = await firstResponse.json();
    const secondResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'John Doe', email: 'john@example.com', quantity: 1 },
    });
    expect(secondResponse.status()).toBe(201);
    const secondRequest = await secondResponse.json();

    await page.goto('/requests.html');
    await expect(page.getByTestId('loading')).toBeHidden();

    // 3. Verify the requests page shows the required columns and newest first.
    await expect(page.getByTestId('nav-catalog')).toHaveAttribute('href', '/');
    await expect(page.getByTestId('nav-requests')).toHaveAttribute('href', '/requests.html');
    await expect(page.getByTestId('requests-summary')).toHaveText('2 requests');
    await expect(page.getByTestId('request-row')).toHaveCount(2);
    const columnHeaders = await page.getByRole('columnheader').allTextContents();
    for (const header of ['Request ID', 'Book', 'Name', 'Email', 'Quantity', 'Status']) {
      expect(columnHeaders).toContain(header);
    }

    expect(await page.getByTestId('request-id').allTextContents()).toEqual([
      secondRequest.requestId,
      firstRequest.requestId,
    ]);
    await expect(page.getByTestId('request-book').first()).toHaveAttribute(
      'href',
      '/book.html?id=8',
    );
    for (const [index, currentRequest] of [secondRequest, firstRequest].entries()) {
      const row = page.getByTestId('request-row').nth(index);
      for (const value of [
        currentRequest.requestId,
        currentRequest.bookTitle,
        currentRequest.name,
        currentRequest.email,
        String(currentRequest.quantity),
        currentRequest.status,
      ]) {
        await expect(row).toContainText(value);
      }
    }

  });

  test('AC-UI-16 when there are no requests, shows the empty message and hides the table', async ({
    page,
  }) => {
    await page.goto('/requests.html');
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('requests-summary')).toHaveText('0 requests');
    await expect(page.getByTestId('requests-empty')).toHaveText('No requests yet.');
    await expect(page.getByTestId('requests-table')).toBeHidden();
  });

  test('AC-UI-18 the book title in a row links to that books detail page', async ({ page, request }) => {
    const createResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 1 },
    });
    expect(createResponse.status()).toBe(201);
    const createdRequest = await createResponse.json();

    await page.goto('/requests.html');
    await expect(page.getByTestId('loading')).toBeHidden();

    const bookLink = page.getByTestId('request-book');
    await expect(bookLink).toHaveAttribute('href', '/book.html?id=8');
    await bookLink.click();

    await expect(page).toHaveURL(/\/book\.html\?id=8$/);
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('detail-title')).toHaveText(createdRequest.bookTitle);
  });

  test('AC-UI-17 cancel on a row cancels that request. The row disappears and the other requests remain.', async ({
    page,
    request,
  }) => {
    const firstResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 1 },
    });
    expect(firstResponse.status()).toBe(201);
    const firstRequest = await firstResponse.json();

    const secondResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'John Doe', email: 'john@example.com', quantity: 1 },
    });
    expect(secondResponse.status()).toBe(201);
    const secondRequest = await secondResponse.json();

    await page.goto('/requests.html');
    await expect(page.getByTestId('loading')).toBeHidden();
    const requestRows = page.getByTestId('request-row');
    await expect(requestRows).toHaveCount(2);

    const cancelledRow = requestRows.filter({ hasText: secondRequest.requestId });
    await cancelledRow.getByTestId('cancel-request').click();

    await expect(cancelledRow).toHaveCount(0);
    await expect(requestRows).toHaveCount(1);
    await expect(page.getByTestId('request-id')).toHaveText(firstRequest.requestId);
  });
});
