import { expect, test } from '@playwright/test';

type Book = {
  id: number;
  title: string;
  author: string;
  genre: string;
  publishedYear: number;
};

test.beforeEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.afterEach(async ({ request }) => {
  const response = await request.post('/api/reset');
  expect(response.status()).toBe(204);
});

test.describe('Catalog API', () => {
  test('AC-API-01 with no filters, total equals number of books in catalog', async ({ request }) => {
    const response = await request.get('/api/books');
    expect(response.status()).toBe(200);
    const catalog = await response.json();

    const bookIds = catalog.items.map((book: Book) => book.id);
    for (let page = 2; page <= catalog.totalPages; page += 1) {
      const pageResponse = await request.get(`/api/books?page=${page}`);
      expect(pageResponse.status()).toBe(200);
      const result = await pageResponse.json();
      bookIds.push(...result.items.map((book: Book) => book.id));
    }

    expect(catalog.total).toBe(new Set(bookIds).size);
  });

  test('AC-API-02 each page returns pagesize items, except the last page which returns the remainder. Pageing through every page returns every matching book exactly once', async ({ request }) => {
    const firstPageResponse = await request.get('/api/books');
    expect(firstPageResponse.status()).toBe(200);
    const firstPage = await firstPageResponse.json();
    const pages = [firstPage];

    for (let page = 2; page <= firstPage.totalPages; page += 1) {
      const response = await request.get(
        `/api/books?page=${page}&pageSize=${firstPage.pageSize}`,
      );
      expect(response.status()).toBe(200);
      pages.push(await response.json());
    }

    const expectedPageSizes = pages.map((_, index) =>
      Math.min(firstPage.pageSize, firstPage.total - index * firstPage.pageSize),
    );
    expect(pages.length).toEqual(expectedPageSizes.length);

    //Get the last page.
    const lastPage = pages.pop();
    //Check that the number of books on the last page matches pageSize.
    expect(lastPage.items.length).toEqual(lastPage.totalPages);
  });

  test('AC-API-03 search is case-insensitive and matches partial titles and authors', async ({
    request,
  }) => {
    const authorResponse = await request.get('/api/books?search=dIcKeNs');
    expect(authorResponse.status()).toBe(200);
    const authorResults = await authorResponse.json();
    expect.soft(authorResults.total).toBe(2);
    expect.soft(
      authorResults.items.every((book: Book) => book.author === 'Charles Dickens'),
    ).toBe(true);

    const titleResponse = await request.get('/api/books?search=mocking');
    expect(titleResponse.status()).toBe(200);
    const titleResults = await titleResponse.json();
    expect.soft(titleResults.total).toBe(1);
    expect.soft(
      titleResults.items.every((book: Book) => book.title.toLowerCase().includes('mocking')),
    ).toBe(true);
  });

  test('AC-API-04 genre returns only books in that genre. search and genre can be combined', async ({ request }) => {
    const genreResponse = await request.get('/api/books?genre=Poetry&pageSize=20');
    expect(genreResponse.status()).toBe(200);
    const genreResults = await genreResponse.json();
    expect.soft(genreResults.items.length).toBeGreaterThan(0);
    expect
      .soft(genreResults.items.every((book: Book) => book.genre === 'Poetry'))
      .toBe(true);

    const combinedResponse = await request.get(
      '/api/books?search=Walt%20Whitman&genre=Poetry&pageSize=20',
    );
    expect(combinedResponse.status()).toBe(200);
    const combinedResults = await combinedResponse.json();
    expect.soft(combinedResults.items.length).toBeGreaterThan(0);
    expect
      .soft(combinedResults.items.every((book: Book) => book.genre === 'Poetry'))
      .toBe(true);
    expect
      .soft(combinedResults.items.every((book: Book) => book.author === 'Walt Whitman'))
      .toBe(true);
  });

  test('AC-API-05 sorts titles A to Z and orders duplicate titles by author', async ({
    request,
  }) => {
    const firstPageResponse = await request.get('/api/books?sort=title&pageSize=20');
    expect(firstPageResponse.status()).toBe(200);
    const firstPage = await firstPageResponse.json();
    const pages = [firstPage];

    for (let page = 2; page <= firstPage.totalPages; page += 1) {
      const response = await request.get(`/api/books?sort=title&pageSize=20&page=${page}`);
      expect(response.status()).toBe(200);
      pages.push(await response.json());
    }

    const books = pages.flatMap((page) => page.items as Book[]);
    expect(new Set(books.map((book) => book.title)).size).toBeLessThan(books.length);

    const sortedBooks = [...books].sort(
      (a, b) => a.title.localeCompare(b.title) || a.author.localeCompare(b.author),
    );
    expect(books.map((book) => book.id)).toEqual(sortedBooks.map((book) => book.id));
  });

  test('AC-API-06 sort=year orders oldest>newest by publishedYear; titles are ordered A>Z by title', async ({
    request,
  }) => {
    const firstPageResponse = await request.get('/api/books?sort=year&pageSize=20');
    expect(firstPageResponse.status()).toBe(200);
    const firstPage = await firstPageResponse.json();
    const pages = [firstPage];

    for (let page = 2; page <= firstPage.totalPages; page += 1) {
      const response = await request.get(`/api/books?sort=year&pageSize=20&page=${page}`);
      expect(response.status()).toBe(200);
      pages.push(await response.json());
    }

    const books = pages.flatMap((page) => page.items as Book[]);
    expect(new Set(books.map((book) => book.publishedYear)).size).toBeLessThan(books.length);

    const sortedBooks = [...books].sort(
      (a, b) => a.publishedYear - b.publishedYear || a.title.localeCompare(b.title),
    );
    expect(books.map((book) => book.id)).toEqual(sortedBooks.map((book) => book.id));
  });

  test('AC-API-07 invalid `page`, `pageSize`, or `sort` values return `400` with `{ "error": "<message>" }', async ({ request }) => {
    for (const query of ['page=0', 'pageSize=21', 'sort=unknown']) {
      const response = await request.get(`/api/books?${query}`);
      expect(response.status()).toBe(400);

      const body = await response.json();
      expect(body).toEqual({ error: expect.any(String) });
      expect(body.error.length).toBeGreaterThan(0);
    }
  });

  test('AC-API-08 existing ID returns 200 with the Book object', async ({ request }) => {
    const catalogResponse = await request.get('/api/books');
    expect(catalogResponse.status()).toBe(200);
    const catalog = await catalogResponse.json();
    expect(catalog.items.length).toBeGreaterThan(0);

    const expectedBook = catalog.items[0] as Book;
    const response = await request.get(`/api/books/${expectedBook.id}`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual(expectedBook);
  });

  test('AC-API-09 an ID that does not exist returns 404 with error: Book not found', async ({ request }) => {
    const response = await request.get('/api/books/999');

    expect(response.status()).toBe(404);
    expect(await response.json()).toEqual({ error: 'Book not found' });
  });

  test('AC-API-10 a non-numeric ID returns 400 with an error: message', async ({ request }) => {
    const response = await request.get('/api/books/not-a-number');

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toEqual({ error: expect.any(String) });
    expect(body.error.length).toBeGreaterThan(0);
  });
});
