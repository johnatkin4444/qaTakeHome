const $ = id => document.querySelector(`[data-testid="${id}"]`);

async function loadBook() {
  const id = new URLSearchParams(location.search).get('id');
  const res = await fetch(`/api/books/${encodeURIComponent(id)}`);
  $('loading').classList.add('hidden');

  if (!res.ok) {
    $('not-found').classList.remove('hidden');
    return;
  }

  const book = await res.json();
  document.title = `${book.title} - Library Catalog`;
  $('detail-title').textContent = book.title;
  $('detail-author').textContent = book.author;
  $('detail-genre').textContent = book.genre;
  $('detail-published').textContent = book.pages;
  $('detail-pages').textContent = book.pages;
  $('detail-copies').textContent = book.copiesAvailable;
  $('detail-status').textContent = book.available ? 'Available' : 'Checked out';
  if (book.available) {
    $('request-link').href = `/request.html?id=${book.id}`;
    $('request-link').classList.remove('hidden');
  } else {
    $('checked-out-note').classList.remove('hidden');
  }
  $('book-details').classList.remove('hidden');
}

loadBook();
