# Library Catalog — Product Specification

This is the source of truth for how the application **should** behave. Where the application and this spec disagree, the spec is correct.

Reference acceptance criteria by ID (e.g. `AC-API-04`) in your bug reports.

---

## 1. Overview

Library Catalog lets a visitor browse a catalog of books, view a book's details, request copies of a book, and view or cancel requests. No login is required.

All data is held in memory. It changes as requests are made and cancelled, and it returns to the seed data when the server restarts or `POST /api/reset` is called.

- UI: `http://localhost:3000`
- API base: `http://localhost:3000/api`

API responses take a variable amount of time (up to about 1.5 seconds), like a real network.

### Book object

| Field | Type | Description |
|---|---|---|
| `id` | integer | Unique ID |
| `title` | string | Book title |
| `author` | string | Author name |
| `genre` | string | One of the catalog genres |
| `publishedYear` | integer | Year first published |
| `pages` | integer | Page count |
| `copiesAvailable` | integer | Copies that can currently be requested |
| `available` | boolean | `true` when `copiesAvailable` is greater than 0 |

### Request object

| Field | Type | Description |
|---|---|---|
| `requestId` | string | Unique ID, format `REQ-####` |
| `bookId` | integer | The requested book |
| `bookTitle` | string | Title of the requested book |
| `name` | string | Requester's name |
| `email` | string | Requester's email |
| `quantity` | integer | Copies requested |
| `status` | string | Always `received` |

---

## 2. API

### `GET /api/books`

Returns a paginated, filterable, sortable list of books.

| Query param | Default | Rules |
|---|---|---|
| `search` | (none) | Matches books whose title or author contains the text. |
| `genre` | (none) | Exact genre match. |
| `sort` | `title` | `title` or `year`. |
| `page` | `1` | Positive integer. |
| `pageSize` | `5` | Integer 1–20. |

Response `200`:

```json
{ "items": [ /* Book */ ], "page": 1, "pageSize": 5, "total": 23, "totalPages": 5 }
```

- **AC-API-01** — With no filters, `total` equals the number of books in the catalog.
- **AC-API-02** — Each page returns `pageSize` items, except the last page, which returns the remainder. Paging through every page returns every matching book exactly once.
- **AC-API-03** — `search` is case-insensitive and matches partial text in title or author (e.g. `search=dickens` returns both Charles Dickens books).
- **AC-API-04** — `genre` returns only books in that genre. `search` and `genre` can be combined.
- **AC-API-05** — `sort=title` orders A→Z by title. Books with the same title are ordered A→Z by author.
- **AC-API-06** — `sort=year` orders oldest→newest by `publishedYear`; ties are ordered A→Z by title.
- **AC-API-07** — Invalid `page`, `pageSize`, or `sort` values return `400` with `{ "error": "<message>" }`.

### `GET /api/books/{id}`

- **AC-API-08** — Existing ID returns `200` with the Book object.
- **AC-API-09** — An ID that does not exist returns `404` with `{ "error": "Book not found" }`.
- **AC-API-10** — A non-numeric ID returns `400` with `{ "error": "<message>" }`.

### `GET /api/genres`

- **AC-API-11** — Returns `200` with an alphabetical array of the distinct genres in the catalog.

### `POST /api/requests`

Creates a request for copies of a book.

Request body:

```json
{ "bookId": 1, "name": "Jane Doe", "email": "jane@example.com", "quantity": 2 }
```

| Field | Rules |
|---|---|
| `bookId` | Must reference an existing book. |
| `name` | 2–50 characters after trimming whitespace. |
| `email` | Valid email format. |
| `quantity` | Integer 1–5 inclusive. |

- **AC-API-12** — A valid body returns `201` with the Request object. `requestId` is unique per request.
- **AC-API-13** — Any invalid field returns `400` with `{ "errors": { "<field>": "<message>" } }` listing every invalid field. Nothing is created.
- **AC-API-14** — Malformed JSON returns `400` with `{ "error": "<message>" }`.
- **AC-API-15** — If `quantity` is greater than the book's `copiesAvailable`, returns `409` with `{ "error": "Only N copies available" }`. Nothing is created.
- **AC-API-16** — A successful request reduces the book's `copiesAvailable` by `quantity`. When it reaches 0, the book's `available` becomes `false`.

### `GET /api/requests`

- **AC-API-17** — Returns `200` with an array of all current requests in the order they were created (oldest first). Returns `[]` when there are none.

### `GET /api/requests/{requestId}`

- **AC-API-18** — Returns `200` with the Request object, or `404` with `{ "error": "Request not found" }`.

### `DELETE /api/requests/{requestId}`

Cancels a request.

- **AC-API-19** — Returns `204` with no body and removes the request. A later `GET` for that `requestId` returns `404`.
- **AC-API-20** — Cancelling returns the request's `quantity` to the book's `copiesAvailable`.
- **AC-API-21** — An unknown `requestId` returns `404` with `{ "error": "Request not found" }`.

---

## 3. UI

Every page has a header with links to **Catalog** (`/`) and **Requests** (`/requests.html`).

### Catalog page (`/`)

- **AC-UI-01** — Shows a table of books with Title, Author, Genre, Year, and Status, 5 per page.
- **AC-UI-02** — The summary reads `Showing X-Y of Z books` and matches the rows shown.
- **AC-UI-03** — Search, Genre, and Sort apply when **Search** is clicked, and reset to page 1.
- **AC-UI-04** — **Previous** is disabled on page 1; **Next** is disabled on the last page.
- **AC-UI-05** — When nothing matches, the table is empty and "No books match your search." is shown.
- **AC-UI-06** — Clicking a title opens that book's detail page.
- **AC-UI-07** — Status shows "Available" when the book has copies available, otherwise "Checked out".

### Book detail page (`/book.html?id={id}`)

- **AC-UI-08** — Shows Title, Author, Genre, Published (the year first published), Pages, Copies available, and Status for the book.
- **AC-UI-09** — For an ID that does not exist, shows only the message "Book not found." (no detail fields).
- **AC-UI-10** — When the book is available, "Request this book" opens the request form for that book. When it has no copies, the link is not shown and "This book is currently checked out." is shown instead.

### Request form (`/request.html?id={id}`)

- **AC-UI-11** — Shows the title of the book being requested.
- **AC-UI-12** — Client-side validation uses the same rules as `POST /api/requests` (name 2–50 chars, valid email, quantity 1–5 inclusive) and shows an error message under each invalid field. Invalid forms are not sent to the API.
- **AC-UI-13** — A valid submission hides the form and shows `Request REQ-#### received. We'll email <email> when it's ready.` with a "View all requests" link.
- **AC-UI-14** — If the API rejects the request (e.g. not enough copies), its error message is shown and the form stays visible.

### Requests page (`/requests.html`)

- **AC-UI-15** — Lists all current requests, newest first, showing Request ID, Book, Name, Email, Quantity, and Status. The summary shows the count (e.g. `2 requests`, `1 request`).
- **AC-UI-16** — When there are no requests, shows "No requests yet." and no table.
- **AC-UI-17** — **Cancel** on a row cancels that request. The row disappears and the other requests remain.
- **AC-UI-18** — The book title in a row links to that book's detail page.

### Consistency between UI and API

- **AC-INT-01** — A request created through the UI is returned by `GET /api/requests` with the same values.
- **AC-INT-02** — A request created through the API appears on the Requests page with the same values.
- **AC-INT-03** — After a request is created or cancelled by either route, the book's copies and status are the same in the API, the catalog page, and the detail page.

---

## 4. Test hooks

- Every interactive and asserted element has a stable `data-testid` attribute. Rows also carry `data-book-id` or `data-request-id`.
- Pages show an element with `data-testid="loading"` while their first data is loading.
- **`POST /api/reset`** returns `204` and restores the seed data (all books, no requests, request IDs restart at `REQ-1001`). Use it to give tests a known starting state.
