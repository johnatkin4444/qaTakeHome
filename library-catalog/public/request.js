const $ = id => document.querySelector(`[data-testid="${id}"]`);
const bookId = Number(new URLSearchParams(location.search).get('id'));

async function loadBookTitle() {
  const res = await fetch(`/api/books/${bookId}`);
  if (res.ok) {
    const book = await res.json();
    $('request-book-title').textContent = book.title;
  }
}

function validate(values) {
  const errors = {};
  if (values.name.length < 2 || values.name.length > 50) {
    errors.name = 'Name must be 2-50 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!Number.isInteger(values.quantity) || values.quantity < 1 || values.quantity >= 5) {
    errors.quantity = 'Quantity must be between 1 and 5.';
  }
  return errors;
}

$('request-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('request-error').classList.add('hidden');
  $('request-success').classList.add('hidden');

  const values = {
    name: $('name-input').value.trim(),
    email: $('email-input').value.trim(),
    quantity: Number($('quantity-input').value)
  };

  const errors = validate(values);
  ['name', 'email', 'quantity'].forEach(field => {
    $(`${field}-error`).textContent = errors[field] || '';
  });
  if (Object.keys(errors).length) return;

  $('submit-request').disabled = true;
  const res = await fetch('/api/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId, ...values })
  });
  const data = await res.json();
  $('submit-request').disabled = false;

  if (!res.ok) {
    $('request-error').textContent = data.errors ? Object.values(data.errors).join(' ') : (data.error || 'Request failed.');
    $('request-error').classList.remove('hidden');
    return;
  }

  $('request-form').classList.add('hidden');
  $('request-success-message').textContent = `Request ${data.requestId} received. We'll email ${data.email} when it's ready.`;
  $('request-success').classList.remove('hidden');
});

loadBookTitle();
