import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Requests API', () => {
  test('validates, creates, retrieves, and cancels requests while tracking copies', async ({
    request,
  }) => {
    // 1. Read the seed inventory before creating requests.
    const initialBook = await (await request.get('/api/books/8')).json();
    const startingCopies = initialBook.copiesAvailable as number;

    // 2. Verify every invalid request field is reported and no request is created.
    const invalidResponse = await request.post('/api/requests', {
      data: { bookId: 9999, name: 'x', email: 'invalid', quantity: 6 },
    });
    expect(invalidResponse.status()).toBe(400);
    const invalidBody = await invalidResponse.json();
    expect(invalidBody.errors).toEqual(
      expect.objectContaining({
        bookId: expect.any(String),
        name: expect.any(String),
        email: expect.any(String),
        quantity: expect.any(String),
      }),
    );

    // 3. Verify malformed JSON returns a 400 response.
    const malformedResponse = await request.post('/api/requests', {
      data: '{ malformed json',
      headers: { 'content-type': 'application/json' },
    });
    expect(malformedResponse.status()).toBe(400);
    expect((await malformedResponse.json()).error).toEqual(expect.any(String));

    // 4. Create two valid requests and verify their IDs and inventory effects.
    const firstResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 2 },
    });
    expect(firstResponse.status()).toBe(201);
    const firstRequest = await firstResponse.json();

    const secondResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'John Doe', email: 'john@example.com', quantity: 1 },
    });
    expect(secondResponse.status()).toBe(201);
    const secondRequest = await secondResponse.json();
    expect(firstRequest.requestId).not.toBe(secondRequest.requestId);
    expect(firstRequest).toMatchObject({
      bookId: 8,
      bookTitle: 'A Tale of Two Cities',
      name: 'Jane Doe',
      email: 'jane@example.com',
      quantity: 2,
      status: 'received',
    });

    const exhaustedBook = await (await request.get('/api/books/8')).json();
    expect.soft(exhaustedBook.copiesAvailable).toBe(0);
    expect.soft(exhaustedBook.available).toBe(false);

    // 5. Verify over-availability returns a conflict without creating a request.
    const conflictResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Max Doe', email: 'max@example.com', quantity: 1 },
    });
    expect.soft(conflictResponse.status()).toBe(409);
    expect.soft(await conflictResponse.json()).toEqual({ error: 'Only 0 copies available' });

    // 6. Verify requests are listed oldest first and can be retrieved by ID.
    const listResponse = await request.get('/api/requests');
    expect(listResponse.status()).toBe(200);
    const requests = await listResponse.json();
    expect(requests.map((item: { requestId: string }) => item.requestId)).toEqual([
      firstRequest.requestId,
      secondRequest.requestId,
    ]);

    const getResponse = await request.get(`/api/requests/${firstRequest.requestId}`);
    expect(getResponse.status()).toBe(200);
    expect(await getResponse.json()).toEqual(firstRequest);

    // 7. Cancel both requests and verify the request record and copies are restored.
    const deleteFirst = await request.delete(`/api/requests/${firstRequest.requestId}`);
    expect(deleteFirst.status()).toBe(204);
    const deletedFirst = await request.get(`/api/requests/${firstRequest.requestId}`);
    expect.soft(deletedFirst.status()).toBe(404);
    expect.soft(await deletedFirst.json()).toEqual({ error: 'Request not found' });

    const afterFirstCancel = await (await request.get('/api/books/8')).json();
    expect.soft(afterFirstCancel.copiesAvailable).toBe(2);

    const deleteSecond = await request.delete(`/api/requests/${secondRequest.requestId}`);
    expect(deleteSecond.status()).toBe(204);
    const restoredBook = await (await request.get('/api/books/8')).json();
    expect.soft(restoredBook.copiesAvailable).toBe(startingCopies);
    expect.soft(restoredBook.available).toBe(true);

    // 8. Verify unknown request IDs return 404 for both retrieval and deletion.
    const unknownGet = await request.get('/api/requests/REQ-9999');
    expect.soft(unknownGet.status()).toBe(404);
    expect.soft(await unknownGet.json()).toEqual({ error: 'Request not found' });

    const unknownDelete = await request.delete('/api/requests/REQ-9999');
    expect.soft(unknownDelete.status()).toBe(404);
    expect.soft(await unknownDelete.json()).toEqual({ error: 'Request not found' });
  });
});
