(() => {
  'use strict';
  const list = document.getElementById('explore-list');
  const status = document.getElementById('explore-status');
  const empty = document.getElementById('explore-empty');
  const search = document.getElementById('explore-search');
  let pages = [];
  const timestamp = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)) ? Date.parse(value) : null;
  const dateLabel = value => timestamp(value) === null ? '' : new Date(value).toISOString().slice(2,10).replace(/-/g,'');
  const timeLabel = value => timestamp(value) === null ? '' : new Date(value).toISOString().slice(11,19).replace(/:/g,'');
  const byNewest = (a,b) => (timestamp(b.createdAt) ?? -Infinity) - (timestamp(a.createdAt) ?? -Infinity) || a.title.localeCompare(b.title) || a.path.localeCompare(b.path);
  const valid = path => typeof path === 'string' && path.startsWith('mix/') &&
    !path.split('/').some(part => part === '..' || part.startsWith('.')) && /\.html?$/i.test(path);
  const label = path => path.split('/').pop().replace(/\.html?$/i, '').replace(/[_-]+/g, ' ');
  const href = path => './' + path.split('/').map(encodeURIComponent).join('/');
  function render() {
    const query = search.value.trim().toLocaleLowerCase();
    const shown = [...pages].sort(byNewest).filter(p => (dateLabel(p.createdAt) + ' ' + timeLabel(p.createdAt) + ' ' + p.title + ' ' + p.path).toLocaleLowerCase().includes(query));
    list.replaceChildren();
    for (const page of shown) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = href(page.path);
      const text = document.createElement('span');
      text.className = 'explore-page-title';
      text.textContent = page.title;
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrow.setAttribute('viewBox', '0 0 16 16');
      arrow.setAttribute('class', 'explore-arrow');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.setAttribute('fill', 'none');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M3 13 13 3M5 3h8v8');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '1.4');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      arrow.append(path);
      const date = document.createElement('time');
      date.className = 'explore-page-date';
      const short = dateLabel(page.createdAt);
      if (short) {
        date.dateTime = new Date(page.createdAt).toISOString();
        date.textContent = short;
        const clock = document.createElement('span');
        clock.className = 'explore-page-time';
        clock.textContent = timeLabel(page.createdAt);
        date.append(clock);
        date.title = 'First commit (UTC): ' + date.dateTime.slice(0,19).replace('T',' ');
        date.setAttribute('aria-label', date.title);
      } else {
        date.textContent = '------';
        date.title = 'First commit date unavailable';
        const clock = document.createElement('span');
        clock.className = 'explore-page-time';
        clock.textContent = '------';
        date.append(clock);
      }
      a.append(date, text, arrow); li.append(a); list.append(li);
    }
    status.textContent = query ? `${shown.length} / ${pages.length}` : `${pages.length} pages`;
    const unknown = pages.filter(p => timestamp(p.createdAt) === null).length;
    if (unknown) status.textContent += ` · ${unknown} undated`;
    empty.hidden = shown.length > 0;
    empty.textContent = pages.length ? 'No matching pages.' : 'New explorations will appear here soon.';
  }
  async function load() {
    const response = await fetch('./mix/pages.json', {cache:'no-store', signal:AbortSignal.timeout(12000)});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const manifest = await response.json();
    if (!Array.isArray(manifest)) throw new Error('Invalid Explore index');
    pages = manifest.filter(p => p && valid(p.path)).map(p => ({
      path:p.path,
      title:typeof p.title === 'string' && p.title.trim() ? p.title : label(p.path),
      createdAt:p.createdAt || null
    }));
    if (!pages.length) {
      status.textContent = 'Index empty';
      empty.hidden = false;
      empty.textContent = 'No pages indexed yet. Generate the Explore index before publishing.';
      return;
    }
    render();
  }
  search.addEventListener('input', render);
  load().catch(() => {
    if (pages.length) { render(); return; }
    status.textContent = 'Unavailable'; empty.hidden = false;
    empty.textContent = 'The page list could not be loaded. Please refresh in a moment.';
  });
})();
