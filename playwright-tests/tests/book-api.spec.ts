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
  test('returns a book and reports invalid IDs', async ({ request }) => {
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

  });

  test('AC-API-11 /api/genres returns 200 with an alphabetical array of the distinct genres in the catalog', async ({
    request,
  }) => {
    const firstPageResponse = await request.get('/api/books?pageSize=20');
    expect(firstPageResponse.status()).toBe(200);
    const firstPage = await firstPageResponse.json();
    const pages = [firstPage];

    for (let page = 2; page <= firstPage.totalPages; page += 1) {
      const response = await request.get(`/api/books?page=${page}&pageSize=20`);
      expect(response.status()).toBe(200);
      pages.push(await response.json());
    }

    const expectedGenres = [
      ...new Set(pages.flatMap((page) => page.items.map((book: { genre: string }) => book.genre))),
    ].sort((a, b) => a.localeCompare(b));

    const genresResponse = await request.get('/api/genres');
    expect(genresResponse.status()).toBe(200);
    expect(await genresResponse.json()).toEqual(expectedGenres);
  });
});
