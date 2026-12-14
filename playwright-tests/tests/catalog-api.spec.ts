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
  test('returns paginated, searchable, filterable, sorted catalog results', async ({ request }) => {
    // 1. Fetch the default catalog page and verify its response metadata.
    const firstPageResponse = await request.get('/api/books');
    expect(firstPageResponse.status()).toBe(200);
    const firstPage = await firstPageResponse.json();
    expect.soft(firstPage.page).toBe(1);
    expect.soft(firstPage.pageSize).toBe(5);
    expect.soft(firstPage.total).toBe(23);

    // 2. Fetch every page and verify page sizes and unique coverage.
    const pages = [firstPage];
    for (let page = 2; page <= firstPage.totalPages; page += 1) {
      const response = await request.get(`/api/books?page=${page}&pageSize=5`);
      expect.soft(response.status()).toBe(200);
      pages.push(await response.json());
    }

    const pageSizes = pages.map((page) => page.items.length);
    const books = pages.flatMap((page) => page.items as Book[]);
    const bookIds = books.map((book) => book.id);
    expect.soft(pageSizes).toEqual([5, 5, 5, 5, 3]);
    expect.soft(bookIds.length).toBe(firstPage.total);
    expect.soft(new Set(bookIds).size).toBe(bookIds.length);

    // 3. Search for a case-insensitive partial author match.
    const partialSearch = await request.get('/api/books?search=dickens&pageSize=20');
    const partialSearchBody = await partialSearch.json();
    expect.soft(partialSearch.status()).toBe(200);
    expect.soft(partialSearchBody.total).toBe(2);
    expect.soft(partialSearchBody.items.map((book: Book) => book.author)).toEqual([
      'Charles Dickens',
      'Charles Dickens',
    ]);

    // 4. Combine author search and genre filters.
    const combinedSearch = await request.get(
      '/api/books?search=Walt%20Whitman&genre=Poetry&pageSize=20',
    );
    const combinedSearchBody = await combinedSearch.json();
    expect.soft(combinedSearch.status()).toBe(200);
    expect.soft(combinedSearchBody.items.length).toBeGreaterThan(0);
    expect
      .soft(combinedSearchBody.items.every((book: Book) => book.genre === 'Poetry'))
      .toBe(true);
    expect
      .soft(combinedSearchBody.items.every((book: Book) => book.author === 'Walt Whitman'))
      .toBe(true);

    // 5. Verify title and year ordering, including their tie-break fields.
    const titleResponse = await request.get('/api/books?sort=title&pageSize=20');
    const titleBooks = (await titleResponse.json()).items as Book[];
    const titleSorted = [...titleBooks].sort(
      (a, b) => a.title.localeCompare(b.title) || a.author.localeCompare(b.author),
    );
    expect.soft(titleResponse.status()).toBe(200);
    expect.soft(titleBooks.map((book) => book.id)).toEqual(titleSorted.map((book) => book.id));

    const yearResponse = await request.get('/api/books?sort=year&pageSize=20');
    const yearBooks = (await yearResponse.json()).items as Book[];
    const yearSorted = [...yearBooks].sort(
      (a, b) => a.publishedYear - b.publishedYear || a.title.localeCompare(b.title),
    );
    expect.soft(yearResponse.status()).toBe(200);
    expect.soft(yearBooks.map((book) => book.id)).toEqual(yearSorted.map((book) => book.id));

    // 6. Verify invalid pagination and sort values return an error response.
    for (const query of ['page=0', 'pageSize=21', 'sort=unknown']) {
      const response = await request.get(`/api/books?${query}`);
      expect.soft(response.status()).toBe(400);
      expect.soft((await response.json()).error).toEqual(expect.any(String));
    }
  });
});
