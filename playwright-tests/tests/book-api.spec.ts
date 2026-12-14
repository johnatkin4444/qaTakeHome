import { expect, test } from '@playwright/test';

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Book detail API', () => {
  test('returns a book, reports invalid IDs, and lists genres alphabetically', async ({ request }) => {
    // 1. Fetch a seeded book and verify its contract fields.
    const bookResponse = await request.get('/api/books/8');
    expect(bookResponse.status()).toBe(200);
    const book = await bookResponse.json();
    expect(book).toMatchObject({
      id: 8,
      title: 'A Tale of Two Cities',
      author: 'Charles Dickens',
      genre: 'Fiction',
      publishedYear: 1859,
      pages: expect.any(Number),
      copiesAvailable: expect.any(Number),
      available: expect.any(Boolean),
    });

    // 2. Verify missing and non-numeric book IDs return their specified errors.
    const missingResponse = await request.get('/api/books/999999');
    expect.soft(missingResponse.status()).toBe(404);
    expect.soft(await missingResponse.json()).toEqual({ error: 'Book not found' });

    const invalidIdResponse = await request.get('/api/books/not-a-number');
    expect.soft(invalidIdResponse.status()).toBe(400);
    expect.soft((await invalidIdResponse.json()).error).toEqual(expect.any(String));

    // 3. Verify genres are distinct and alphabetically ordered.
    const genresResponse = await request.get('/api/genres');
    expect(genresResponse.status()).toBe(200);
    const genres = (await genresResponse.json()) as string[];
    expect(genres).toEqual([...new Set(genres)].sort((a, b) => a.localeCompare(b)));
  });
});
