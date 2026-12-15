const state = { search: '', genre: '', sort: 'title', page: 1, pageSize: 5, totalPages: 1 };
let latestLoad = 0;

const $ = id => document.querySelector(`[data-testid="${id}"]`);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function loadGenres() {
  const res = await fetch('/api/genres');
  const genres = await res.json();
  const select = $('genre-select');
  genres.forEach(g => {
    const opt = document.createElement('option');
    opt.value = g;
    opt.textContent = g;
    select.appendChild(opt);
  });
}

async function loadBooks() {
  const loadId = ++latestLoad;
  const params = new URLSearchParams({ page: state.page, pageSize: state.pageSize, sort: state.sort });
  if (state.search) params.set('search', state.search);
  if (state.genre) params.set('genre', state.genre);

  $('loading').classList.remove('hidden');
  const res = await fetch(`/api/books?${params}`);
  const data = await res.json();
  if (loadId !== latestLoad) return;
  $('loading').classList.add('hidden');

  if (!res.ok) {
    $('list-error').textContent = data.error || 'Something went wrong.';
    $('list-error').classList.remove('hidden');
    return;
  }
  $('list-error').classList.add('hidden');

  state.totalPages = data.totalPages;
  $('book-rows').innerHTML = data.items.map(b => `
    <tr data-testid="book-row" data-book-id="${b.id}">
      <td><a href="/book.html?id=${b.id}" data-testid="book-title">${escapeHtml(b.title)}</a></td>
      <td data-testid="book-author">${escapeHtml(b.author)}</td>
      <td data-testid="book-genre">${escapeHtml(b.genre)}</td>
      <td data-testid="book-year">${b.publishedYear}</td>
      <td><span class="badge ${b.available ? 'yes' : 'no'}" data-testid="book-status">${b.available ? 'Available' : 'Checked out'}</span></td>
    </tr>`).join('');

  const first = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const last = Math.min(data.page * data.pageSize, data.total);
  $('results-summary').textContent = `Showing ${first}-${last} of ${data.total} books`;
  $('page-indicator').textContent = `Page ${data.page} of ${data.totalPages}`;
  $('empty-state').classList.toggle('hidden', data.total !== 0);
  $('prev-page').disabled = state.page <= 1;
  $('next-page').disabled = state.page >= state.totalPages;
}

$('filter-form').addEventListener('submit', e => {
  e.preventDefault();
  state.search = $('search-input').value.trim();
  state.genre = $('genre-select').value;
  state.sort = $('sort-select').value;
  state.page = 1;
  loadBooks();
});

$('prev-page').addEventListener('click', () => {
  if (state.page > 1) { state.page--; loadBooks(); }
});

$('next-page').addEventListener('click', () => {
  if (state.page < state.totalPages) { state.page++; loadBooks(); }
});

loadGenres().then(loadBooks);
