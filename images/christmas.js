(() => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', year: 'numeric', month: 'numeric', day: 'numeric'
  }).formatToParts(new Date());
  const date = Object.fromEntries(parts.map(({type, value}) => [type, Number(value)]));
  if (date.year !== 2026 || date.month !== 12 || date.day > 25) return;

  const section = document.getElementById('christmas');
  section.hidden = false;
  document.documentElement.classList.add('christmas-season');
  const day = date.day;
  for (const card of section.querySelectorAll('[data-christmas-event]')) {
    card.hidden = day > Number(card.dataset.christmasEvent);
  }

  const status = document.getElementById('christmas-count');
  const button = document.getElementById('christmas-join');
  const key = 'dbc-advent-2026-' + day;
  const endpoint = '/.netlify/functions/advent-participation';
  let token;
  let joined = false;
  try {
    token = localStorage.getItem('dbc-advent-token');
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem('dbc-advent-token', token);
    }
    joined = localStorage.getItem(key) === 'yes';
  } catch {
    token ||= typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : null;
  }
  function update(result) {
    status.textContent = result.day === day
      ? result.count + (result.count === 1 ? ' person joined today.' : ' people joined today.')
      : 'Refresh to see today’s reading.';
  }
  async function request(options) {
    const response = await fetch(endpoint, options);
    if (!response.ok) throw new Error('Participation unavailable');
    return response.json();
  }
  function addPastReadings(readings) {
    if (day === 1) return;
    const archive = document.createElement('details');
    archive.className = 'christmas-reading';
    archive.style.marginTop = '1rem';
    const heading = document.createElement('summary');
    heading.textContent = 'Past Readings';
    archive.append(heading);

    readings.slice(0, day - 1).forEach((reading, index) => {
      const entry = document.createElement('details');
      entry.style.marginTop = '0.75rem';
      const label = document.createElement('summary');
      label.textContent = 'December ' + (index + 1);
      entry.append(label);
      for (const text of [reading.scripture, reading.reflection, reading.prompt]) {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        entry.append(paragraph);
      }
      archive.append(entry);
    });

    button.closest('.christmas-reading').after(archive);
  }
  async function loadReading() {
    const response = await fetch('/images/christmas-advent.json');
    if (!response.ok) throw new Error('Reading unavailable');
    const readings = await response.json();
    const reading = readings[day - 1];
    document.getElementById('christmas-day').textContent = 'December ' + day + ' · Day ' + day + ' of 25';
    document.getElementById('christmas-scripture').textContent = reading.scripture;
    document.getElementById('christmas-reflection').textContent = reading.reflection;
    document.getElementById('christmas-prompt').textContent = reading.prompt;
    addPastReadings(readings);
    if (!token) return;
    button.hidden = false;
    button.disabled = joined;
    if (joined) button.textContent = 'Completed for Today ✓';
    request().then(update).catch(() => {
      status.textContent = 'The participation count is temporarily unavailable.';
    });
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const result = await request({
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({token, day})
      });
      button.textContent = 'Completed for Today ✓';
      try { localStorage.setItem(key, 'yes'); } catch {}
      update(result);
    } catch {
      button.disabled = false;
      status.textContent = 'Your check-in could not be saved. Please try again.';
    }
  });
  loadReading().catch(() => {
    document.getElementById('christmas-day').textContent = 'Today’s reading is temporarily unavailable.';
  });
})();
