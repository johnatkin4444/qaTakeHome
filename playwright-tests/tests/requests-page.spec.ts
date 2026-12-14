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
  test('lists API-created requests newest first and supports cancellation', async ({
    page,
    request,
  }) => {
    // 1. Record the initial inventory and verify the empty requests state.
    const initialBook = await (await request.get('/api/books/8')).json();
    await page.goto('/requests.html');
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByTestId('requests-summary')).toHaveText('0 requests');
    await expect(page.getByTestId('requests-empty')).toHaveText('No requests yet.');
    await expect(page.getByTestId('requests-table')).toBeHidden();

    // 2. Create two API requests and open the requests page.
    const firstResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 1 },
    });
    const firstRequest = await firstResponse.json();
    const secondResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'John Doe', email: 'john@example.com', quantity: 1 },
    });
    const secondRequest = await secondResponse.json();

    await page.goto('/requests.html');
    await expect(page.getByTestId('loading')).toBeHidden();

    // 3. Verify the requests page shows newest first and links to the book.
    await expect(page.getByTestId('requests-summary')).toHaveText('2 requests');
    await expect(page.getByTestId('request-row')).toHaveCount(2);
    expect(await page.getByTestId('request-id').allTextContents()).toEqual([
      secondRequest.requestId,
      firstRequest.requestId,
    ]);
    await expect(page.getByTestId('request-book').first()).toHaveAttribute(
      'href',
      '/book.html?id=8',
    );

    // 4. Cancel the newest request and verify the older one remains.
    await page
      .getByTestId('request-row')
      .filter({ hasText: secondRequest.requestId })
      .getByTestId('cancel-request')
      .click();
    await expect(page.getByTestId('request-row')).toHaveCount(1);
    await expect(page.getByTestId('requests-summary')).toHaveText('1 request');
    await expect(page.getByTestId('request-id')).toHaveText(firstRequest.requestId);

    // 5. Cancel the remaining request and verify the empty state and restored copies.
    await page.getByTestId('cancel-request').click();
    await expect(page.getByTestId('requests-empty')).toHaveText('No requests yet.');
    await expect(page.getByTestId('requests-table')).toBeHidden();
    expect(await (await request.get('/api/requests')).json()).toEqual([]);

    const restoredBook = await (await request.get('/api/books/8')).json();
    expect.soft(restoredBook.copiesAvailable).toBe(initialBook.copiesAvailable);
  });
});
