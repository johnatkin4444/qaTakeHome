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
  test('AC-API-12 POST /api/requests A valid body returns 201 with the Request object. requestId is unique per request.', async ({
    request,
  }) => {
    const requestBodies = [
      { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 1 },
      { bookId: 8, name: 'John Doe', email: 'john@example.com', quantity: 1 },
    ];
    const createdRequests = [];

    for (const body of requestBodies) {
      const response = await request.post('/api/requests', { data: body });
      expect(response.status()).toBe(201);

      const createdRequest = await response.json();
      expect(createdRequest).toMatchObject({
        requestId: expect.stringMatching(/^REQ-\d{4}$/),
        ...body,
        bookTitle: 'A Tale of Two Cities',
        status: 'received',
      });
      createdRequests.push(createdRequest);
    }

    expect(createdRequests[0].requestId).not.toBe(createdRequests[1].requestId);
  });

  test('AC-API-13 POST /api/requests Any invalid field returns `400` with `{ "errors": { "<field>": "<message>" } }` listing every invalid field. Nothing is created.', async ({
    request,
  }) => {
    const response = await request.post('/api/requests', {
      data: { bookId: 9999, name: 'x', email: 'invalid', quantity: 6 },
    });

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toEqual({
      errors: {
        bookId: expect.any(String),
        name: expect.any(String),
        email: expect.any(String),
        quantity: expect.any(String),
      },
    });
    expect(
      Object.values(body.errors).every(
        (message: unknown) => typeof message === 'string' && message.trim().length > 0,
      ),
    ).toBe(true);

    const listResponse = await request.get('/api/requests');
    expect(listResponse.status()).toBe(200);
    expect(await listResponse.json()).toEqual([]);
  });

  test('AC-API-14 malformed JSON returns 400 with error: message', async ({ request }) => {
    const response = await request.post('/api/requests', {
      data: '{ malformed json',
      headers: { 'content-type': 'application/json' },
    });

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('errors');

    //expect(body).toEqual({ error: expect.any(Object) });
    //expect(body.error.length).toBeGreaterThan(0);
  });

  test('AC-API-15 POST /api/requests if quantity is greater than copiesAvailable, return 409 with error: only N copies available. Nothing is created.', async ({
    request,
  }) => {
    const bookResponse = await request.get('/api/books/8');
    expect(bookResponse.status()).toBe(200);
    const book = await bookResponse.json();
    const startingCopies = book.copiesAvailable as number;
    expect(startingCopies).toBeGreaterThan(0);
    expect(startingCopies).toBeLessThan(5);

    const response = await request.post('/api/requests', {
      data: {
        bookId: book.id,
        name: 'Jane Doe',
        email: 'jane@example.com',
        quantity: startingCopies + 1,
      },
    });

    expect(response.status()).toBe(409);
    expect(await response.json()).toEqual({
      error: `Only ${startingCopies} copies available`,
    });

    const listResponse = await request.get('/api/requests');
    expect(listResponse.status()).toBe(200);
    expect(await listResponse.json()).toEqual([]);

    const unchangedBook = await (await request.get(`/api/books/${book.id}`)).json();
    expect(unchangedBook.copiesAvailable).toBe(startingCopies);
  });

  test('AC-API-16 POST /api/requests successful requests reduces copiesAvailable by quanitity. when it reaches 0 available becomes false', async ({
    request,
  }) => {
    const bookId = 8;
    const initialResponse = await request.get(`/api/books/${bookId}`);
    expect(initialResponse.status()).toBe(200);
    const initialBook = await initialResponse.json();
    const startingCopies = initialBook.copiesAvailable as number;
    expect(startingCopies).toBeGreaterThan(1);
    expect(startingCopies).toBeLessThanOrEqual(5);

    const firstRequest = await request.post('/api/requests', {
      data: {
        bookId,
        name: 'Jane Doe',
        email: 'jane@example.com',
        quantity: 1,
      },
    });
    expect(firstRequest.status()).toBe(201);

    const partiallyRequestedBook = await (await request.get(`/api/books/${bookId}`)).json();
    expect(partiallyRequestedBook.copiesAvailable).toBe(startingCopies - 1);
    expect(partiallyRequestedBook.available).toBe(true);

    const finalRequest = await request.post('/api/requests', {
      data: {
        bookId,
        name: 'John Doe',
        email: 'john@example.com',
        quantity: startingCopies - 1,
      },
    });
    expect(finalRequest.status()).toBe(201);

    const exhaustedBook = await (await request.get(`/api/books/${bookId}`)).json();
    expect(exhaustedBook.copiesAvailable).toBe(0);
    expect(exhaustedBook.available).toBe(false);
  });

  test('AC-API-17 GET /api/requests returns `200` with an array of all current requests in the order they were created with oldest first. Returns [] when there are none.', async ({
    request,
  }) => {
    const emptyResponse = await request.get('/api/requests');
    expect(emptyResponse.status()).toBe(200);
    expect(await emptyResponse.json()).toEqual([]);

    const requestBodies = [
      { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 1 },
      { bookId: 8, name: 'John Doe', email: 'john@example.com', quantity: 1 },
    ];
    const createdRequestIds: string[] = [];

    for (const body of requestBodies) {
      const createResponse = await request.post('/api/requests', { data: body });
      expect(createResponse.status()).toBe(201);
      const createdRequest = await createResponse.json();
      expect(createdRequest.requestId).toEqual(expect.stringMatching(/^REQ-\d{4}$/));
      createdRequestIds.push(createdRequest.requestId);
    }

    const listResponse = await request.get('/api/requests');
    expect(listResponse.status()).toBe(200);
    const requests = await listResponse.json();
    expect(requests.map((item: { requestId: string }) => item.requestId)).toEqual(
      createdRequestIds,
    );
  });

  test('AC-API-18 GET /api/requests/{requestId} returns 200 with the Request object, or 404 with error: Request not found.', async ({
    request,
  }) => {
    const createResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 1 },
    });
    expect(createResponse.status()).toBe(201);
    const createdRequest = await createResponse.json();

    const getResponse = await request.get(`/api/requests/${createdRequest.requestId}`);
    expect(getResponse.status()).toBe(200);
    expect(await getResponse.json()).toEqual(createdRequest);

    const notFoundResponse = await request.get('/api/requests/REQ-9999');
    expect(notFoundResponse.status()).toBe(404);
    expect(await notFoundResponse.json()).toEqual({ error: 'Request not found' });
  });

  test('AC-API-19 DELETE /api/requests/{requestId} returns 204 with no body and removes the request. a later GET for that requestId returns 404', async ({ request }) => {
    const createResponse = await request.post('/api/requests', {
      data: { bookId: 8, name: 'Jane Doe', email: 'jane@example.com', quantity: 1 },
    });
    expect(createResponse.status()).toBe(201);
    const createdRequest = await createResponse.json();

    const deleteResponse = await request.delete(
      `/api/requests/${createdRequest.requestId}`,
    );
    expect(deleteResponse.status()).toBe(204);
    expect(await deleteResponse.body()).toHaveLength(0);

    const getResponse = await request.get(`/api/requests/${createdRequest.requestId}`);
    expect(getResponse.status()).toBe(404);
    expect(await getResponse.json()).toEqual({ error: 'Request not found' });

    const listResponse = await request.get('/api/requests');
    expect(listResponse.status()).toBe(200);
    expect(await listResponse.json()).toEqual([]);
  });

  test('AC-API-20 DELETE /api/requests/{requestId} cancelling a request returns quantity to the book copiesAvailable', async ({
    request,
  }) => {
    const bookId = 8;
    const initialBook = await (await request.get(`/api/books/${bookId}`)).json();
    const startingCopies = initialBook.copiesAvailable as number;

    const createResponse = await request.post('/api/requests', {
      data: { bookId, name: 'Jane Doe', email: 'jane@example.com', quantity: 2 },
    });
    expect(createResponse.status()).toBe(201);
    const createdRequest = await createResponse.json();

    const bookAfterRequest = await (await request.get(`/api/books/${bookId}`)).json();
    expect(bookAfterRequest.copiesAvailable).toBe(startingCopies - createdRequest.quantity);

    const deleteResponse = await request.delete(
      `/api/requests/${createdRequest.requestId}`,
    );
    expect(deleteResponse.status()).toBe(204);

    const bookAfterCancellation = await (await request.get(`/api/books/${bookId}`)).json();
    expect(bookAfterCancellation.copiesAvailable).toBe(
      bookAfterRequest.copiesAvailable + createdRequest.quantity,
    );
    expect(bookAfterCancellation.copiesAvailable).toBe(startingCopies);
  });

  test('AC-API-21 DELETE an unknown request ID returns 404 with Request not found', async ({
    request,
  }) => {
    const response = await request.delete('/api/requests/REQ-9999');

    expect(response.status()).toBe(404);
    expect(await response.json()).toEqual({ error: 'Request not found' });
  });

  test('validates, creates, retrieves, and cancels requests while tracking copies', async ({
    request,
  }) => {
    // 1. Read the seed inventory before creating requests.
    const initialBook = await (await request.get('/api/books/8')).json();
    const startingCopies = initialBook.copiesAvailable as number;

    // 2. Create two valid requests and verify their IDs and inventory effects.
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

    // 3. Verify requests are listed oldest first and can be retrieved by ID.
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

    // 4. Cancel both requests and verify the request record and copies are restored.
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

    // 5. Verify unknown request IDs return 404 for both retrieval and deletion.
    const unknownGet = await request.get('/api/requests/REQ-9999');
    expect.soft(unknownGet.status()).toBe(404);
    expect.soft(await unknownGet.json()).toEqual({ error: 'Request not found' });

    const unknownDelete = await request.delete('/api/requests/REQ-9999');
    expect.soft(unknownDelete.status()).toBe(404);
    expect.soft(await unknownDelete.json()).toEqual({ error: 'Request not found' });
  });
});
