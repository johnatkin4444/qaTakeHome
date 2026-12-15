const $ = id => document.querySelector(`[data-testid="${id}"]`);
let requests = [];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function loadRequests() {
  const res = await fetch('/api/requests');
  requests = await res.json();
  $('loading').classList.add('hidden');

  const newestFirst = requests.slice().reverse();
  $('request-rows').innerHTML = newestFirst.map((r, index) => `
    <tr data-testid="request-row" data-request-id="${r.requestId}">
      <td data-testid="request-id">${r.requestId}</td>
      <td><a href="/book.html?id=${r.bookId}" data-testid="request-book">${escapeHtml(r.bookTitle)}</a></td>
      <td data-testid="request-name">${escapeHtml(r.name)}</td>
      <td data-testid="request-email">${escapeHtml(r.email)}</td>
      <td data-testid="request-quantity">${r.quantity}</td>
      <td data-testid="request-status">${escapeHtml(r.status)}</td>
      <td><button type="button" data-testid="cancel-request" data-index="${index}">Cancel</button></td>
    </tr>`).join('');

  const count = requests.length;
  $('requests-summary').textContent = `${count} ${count === 1 ? 'request' : 'requests'}`;
  $('requests-summary').classList.remove('hidden');
  $('requests-table').classList.toggle('hidden', count === 0);
  $('requests-empty').classList.toggle('hidden', count !== 0);
}

$('request-rows').addEventListener('click', async e => {
  const button = e.target.closest('[data-testid="cancel-request"]');
  if (!button) return;

  button.disabled = true;
  const request = requests[Number(button.dataset.index)];
  const res = await fetch(`/api/requests/${request.requestId}`, { method: 'DELETE' });

  if (!res.ok) {
    $('requests-error').textContent = 'Could not cancel the request.';
    $('requests-error').classList.remove('hidden');
    button.disabled = false;
    return;
  }
  $('requests-error').classList.add('hidden');
  loadRequests();
});

loadRequests();
