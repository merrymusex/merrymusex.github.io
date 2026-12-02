(() => {
  'use strict';
  const list = document.getElementById('explore-list');
  const status = document.getElementById('explore-status');
  const empty = document.getElementById('explore-empty');
  const search = document.getElementById('explore-search');
  let pages = [];
  let checking = false;
  const timestamp = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)) ? Date.parse(value) : null;
  const dateLabel = value => timestamp(value) === null ? '' : new Date(value).toISOString().slice(2,10).replace(/-/g,'');
  const byNewest = (a,b) => (timestamp(b.createdAt) ?? -Infinity) - (timestamp(a.createdAt) ?? -Infinity) || a.title.localeCompare(b.title) || a.path.localeCompare(b.path);
  const valid = path => typeof path === 'string' && path.startsWith('mix/') &&
    !path.split('/').some(part => part === '..' || part.startsWith('.')) && /\.html?$/i.test(path);
  const label = path => path.split('/').pop().replace(/\.html?$/i, '').replace(/[_-]+/g, ' ');
  const href = path => './' + path.split('/').map(encodeURIComponent).join('/');
  function render() {
    const query = search.value.trim().toLocaleLowerCase();
    const shown = [...pages].sort(byNewest).filter(p => (dateLabel(p.createdAt) + ' ' + p.title + ' ' + p.path).toLocaleLowerCase().includes(query));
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
        date.title = 'First commit (UTC): ' + date.dateTime.slice(0,10);
      } else {
        date.textContent = '------';
        date.title = checking ? 'Checking first commit date' : 'First commit date unavailable';
      }
      a.append(date, text, arrow); li.append(a); list.append(li);
    }
    status.textContent = query ? `${shown.length} / ${pages.length}` : `${pages.length} pages`;
    const unknown = pages.filter(p => timestamp(p.createdAt) === null).length;
    if (checking) status.textContent += ' · checking dates…';
    else if (unknown) status.textContent += ` · ${unknown} undated`;
    empty.hidden = shown.length > 0;
    empty.textContent = pages.length ? 'No matching pages.' : 'New explorations will appear here soon.';
  }
  async function json(url) {
    const response = await fetch(url, {signal: AbortSignal.timeout(12000)});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }
  async function load() {
    let manifest = null;
    try { manifest = await json('./mix/pages.json'); } catch (_) {}
    if (Array.isArray(manifest)) {
      pages = manifest.filter(p => p && valid(p.path)).map(p => ({path:p.path, title:p.title || label(p.path),createdAt:p.createdAt || null}));
      render();
    }
    // GitHub Pages does not expose directory listings. Discover committed HTML
    // files via the public repository tree; no token or manual link list needed.
    if (location.hostname !== 'merrymusex.github.io') {
      if (manifest === null) throw new Error('Local index unavailable');
      return;
    }
    const repo = 'https://api.github.com/repos/merrymusex/merrymusex.github.io';
    const metadata = await json(repo);
    const tree = await json(`${repo}/git/trees/${encodeURIComponent(metadata.default_branch)}?recursive=1`);
    if (!Array.isArray(tree.tree) || tree.truncated) throw new Error('Incomplete repository listing');
    const known = new Map(pages.map(p => [p.path,p]));
    pages = tree.tree.filter(p => p.type === 'blob' && valid(p.path))
      .map(p => ({path:p.path,title:known.get(p.path)?.title || label(p.path),createdAt:known.get(p.path)?.createdAt || readCachedDate(p.path)}));
    checking = pages.some(p => timestamp(p.createdAt) === null);
    render();

    // Cache only dates obtained from a complete history lookup. This avoids
    // repeatedly consuming the public GitHub API's unauthenticated quota.
    function cacheKey(path) { return `merry-muse:first-commit:v1:${metadata.default_branch}:${path}`; }
    function readCachedDate(path) {
      try { const value = localStorage.getItem(cacheKey(path)); return timestamp(value) === null ? null : value; }
      catch (_) { return null; }
    }
    function cacheDate(path,value) { try { localStorage.setItem(cacheKey(path),value); } catch (_) {} }
    async function firstCommit(path) {
      let url = `${repo}/commits?sha=${encodeURIComponent(metadata.default_branch)}&path=${encodeURIComponent(path)}&per_page=100`;
      let earliest = null;
      const seen = new Set();
      while (url) {
        if (seen.has(url)) throw new Error('Repeated history page');
        seen.add(url);
        const response = await fetch(url, {signal:AbortSignal.timeout(12000)});
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const history = await response.json();
        if (!Array.isArray(history)) throw new Error('Invalid history');
        if (history.length) earliest = history[history.length - 1].commit?.committer?.date || null;
        const next = (response.headers.get('Link') || '').match(/<([^>]+)>;\s*rel="next"/);
        url = next ? next[1] : null;
        // GitHub pagination can use either a repository name or numeric ID.
        if (url && (new URL(url).origin !== 'https://api.github.com' || !new URL(url).pathname.endsWith('/commits'))) throw new Error('Unexpected history URL');
        // Without Link headers, a full page is not proof of complete history.
        // Continue explicitly until a short/empty page is returned.
        if (!url && history.length === 100) {
          const nextPage = new URL(response.url || [...seen].at(-1));
          nextPage.searchParams.set('page',String(Number(nextPage.searchParams.get('page') || 1)+1));
          url = nextPage.toString();
        }
      }
      return timestamp(earliest) === null ? null : earliest;
    }
    async function loadDates() {
      const missing = pages.filter(p => timestamp(p.createdAt) === null);
      for (let i=0; i<missing.length; i+=3) {
        await Promise.all(missing.slice(i,i+3).map(async page => {
          try { const value = await firstCommit(page.path); if (value) { page.createdAt = value; cacheDate(page.path,value); } }
          catch (_) { /* Missing dates stay unknown, never use last update. */ }
        }));
        render();
      }
      checking = false;
      render();
    }
    const datesTask = loadDates();
    // Read page titles in bounded batches. Parse as inert HTML; never execute it.
    for (let i = 0; i < pages.length; i += 4) {
      await Promise.all(pages.slice(i,i+4).map(async page => {
        try {
          const response = await fetch(href(page.path), {signal:AbortSignal.timeout(8000)});
          if (!response.ok) return;
          const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
          page.title = doc.querySelector('title')?.textContent.trim() || page.title;
        } catch (_) {}
      }));
      render();
    }
    await datesTask;
  }
  search.addEventListener('input', render);
  load().catch(() => {
    checking = false;
    if (pages.length) { render(); return; }
    status.textContent = 'Unavailable'; empty.hidden = false;
    empty.textContent = 'The page list could not be loaded. Please refresh in a moment.';
  });
})();
