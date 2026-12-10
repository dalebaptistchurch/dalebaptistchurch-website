const signup = document.getElementById('christmas-party-signup');
const form = signup.querySelector('form');
const select = form.elements.item;
const button = form.querySelector('button');
const status = signup.querySelector('[role="status"]');
const list = signup.querySelector('ul');
const endpoint = '/.netlify/functions/christmas-party-signups';

async function request(options) {
  const response = await fetch(endpoint, { cache: 'no-store', ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

async function refresh() {
  const { items, closed } = await request();
  list.replaceChildren();
  select.replaceChildren(new Option('Choose an item', ''));
  for (const item of items) {
    const row = document.createElement('li');
    row.textContent = item.label + ' — ' + (item.taken ? 'Claimed' : 'Available');
    list.append(row);
    if (!item.taken) select.add(new Option(item.label, item.id));
  }
  form.hidden = closed || select.options.length === 1;
  return closed ? 'Sign-ups have closed.' :
    form.hidden ? 'All items have been claimed.' : '';
}

signup.addEventListener('toggle', async () => {
  if (!signup.open || button.disabled) return;
  status.textContent = 'Loading items…';
  try { status.textContent = await refresh(); }
  catch (error) { status.textContent = error.message; }
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  button.disabled = true;
  const label = select.selectedOptions[0].textContent;
  try {
    await request({
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    form.reset();
    status.textContent = 'Thanks! You signed up for ' + label.toLowerCase() + '.';
    await refresh().catch(() => {});
  } catch (error) {
    status.textContent = error.message;
    await refresh().catch(() => {});
  } finally {
    button.disabled = false;
  }
});
