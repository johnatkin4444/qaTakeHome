const http = require('http');
const fs = require('fs');
const path = require('path');
const seedBooks = require('./data/books');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_API_DELAY_MS = 1500;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8'
};

let books;
let requests;
let nextRequestId;

function resetData() {
  books = seedBooks.map(b => ({ ...b }));
  requests = [];
  nextRequestId = 1001;
}
resetData();

const toBook = b => ({ ...b, available: b.copiesAvailable > 0 });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function sendJson(res, status, body) {
  if (body === null || body === undefined) {
    res.writeHead(status);
    return res.end();
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function parseIntParam(params, name, fallback) {
  if (!params.has(name)) return fallback;
  const raw = params.get(name);
  return /^-?\d+$/.test(raw) ? Number(raw) : NaN;
}

function listBooks(params) {
  const search = (params.get('search') || '').trim();
  const genre = params.get('genre') || '';
  const sort = params.get('sort') || 'title';
  const page = parseIntParam(params, 'page', 1);
  const pageSize = parseIntParam(params, 'pageSize', 5);

  if (!Number.isInteger(page) || page < 1) {
    return [400, { error: 'page must be a positive integer' }];
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 20) {
    return [400, { error: 'pageSize must be an integer between 1 and 20' }];
  }
  if (sort !== 'title' && sort !== 'year') {
    return [400, { error: 'sort must be "title" or "year"' }];
  }

  let results = books.slice();
  if (search) {
    results = results.filter(b => b.title.includes(search) || b.author.includes(search));
  }
  if (genre) {
    results = results.filter(b => b.genre === genre);
  }
  if (sort === 'title') {
    results.sort((a, b) => a.title.localeCompare(b.title));
  } else {
    results.sort((a, b) => a.publishedYear - b.publishedYear || a.title.localeCompare(b.title));
  }

  const total = results.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;
  const items = results.slice(start, start + pageSize - 1).map(toBook);

  return [200, { items, page, pageSize, total, totalPages }];
}

function getBook(idSegment) {
  if (!/^\d+$/.test(idSegment)) {
    return [400, { error: 'id must be a positive integer' }];
  }
  const book = books.find(b => b.id === Number(idSegment));
  return [200, book ? toBook(book) : {}];
}

function listGenres() {
  return [200, [...new Set(books.map(b => b.genre))].sort()];
}

function createRequest(payload) {
  const errors = {};
  const { bookId, name, email, quantity } = payload || {};
  const book = books.find(b => b.id === bookId);

  if (!book) errors.bookId = 'bookId must reference an existing book';
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 50) {
    errors.name = 'name must be 2-50 characters';
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'email must be a valid email address';
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5) {
    errors.quantity = 'quantity must be an integer between 1 and 5';
  }
  if (Object.keys(errors).length) return [400, { errors }];

  if (quantity > book.copiesAvailable) {
    return [409, { error: `Only ${book.copiesAvailable} copies available` }];
  }

  book.copiesAvailable -= quantity;
  const request = {
    requestId: `REQ-${nextRequestId++}`,
    bookId,
    bookTitle: book.title,
    name: name.trim(),
    email,
    quantity,
    status: 'received'
  };
  requests.push(request);
  return [201, request];
}

function listRequests() {
  return [200, requests];
}

function getRequest(requestId) {
  const request = requests.find(r => r.requestId === requestId);
  return request ? [200, request] : [404, { error: 'Request not found' }];
}

function cancelRequest(requestId) {
  const index = requests.findIndex(r => r.requestId === requestId);
  if (index === -1) return [404, { error: 'Request not found' }];
  requests.splice(index, 1);
  return [204, null];
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 1e5) {
        reject(new Error('payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

async function handleApi(req, res, pathname, searchParams) {
  await delay(Math.random() * MAX_API_DELAY_MS);
  const { method } = req;

  if (pathname === '/api/books' && method === 'GET') {
    return sendJson(res, ...listBooks(searchParams));
  }
  const bookMatch = pathname.match(/^\/api\/books\/([^/]+)$/);
  if (bookMatch && method === 'GET') {
    return sendJson(res, ...getBook(bookMatch[1]));
  }
  if (pathname === '/api/genres' && method === 'GET') {
    return sendJson(res, ...listGenres());
  }
  if (pathname === '/api/requests' && method === 'GET') {
    return sendJson(res, ...listRequests());
  }
  if (pathname === '/api/requests' && method === 'POST') {
    let payload;
    try {
      payload = JSON.parse(await readBody(req));
    } catch {
      return sendJson(res, 400, { error: 'body must be valid JSON' });
    }
    return sendJson(res, ...createRequest(payload));
  }
  const requestMatch = pathname.match(/^\/api\/requests\/([^/]+)$/);
  if (requestMatch && method === 'GET') {
    return sendJson(res, ...getRequest(requestMatch[1]));
  }
  if (requestMatch && method === 'DELETE') {
    return sendJson(res, ...cancelRequest(requestMatch[1]));
  }
  if (pathname === '/api/reset' && method === 'POST') {
    resetData();
    return sendJson(res, 204, null);
  }
  return sendJson(res, 404, { error: 'Not found' });
}

function serveStatic(pathname, res) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  try {
    if (pathname.startsWith('/api/')) {
      return await handleApi(req, res, pathname, searchParams);
    }
    if (req.method !== 'GET') {
      res.writeHead(405);
      return res.end('Method not allowed');
    }
    return serveStatic(pathname, res);
  } catch (err) {
    return sendJson(res, 500, { error: 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`Library Catalog running at http://localhost:${PORT}`);
});
