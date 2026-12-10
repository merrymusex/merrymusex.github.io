(() => {
  'use strict';
  const list = document.getElementById('explore-list');
  const status = document.getElementById('explore-status');
  const empty = document.getElementById('explore-empty');
  const search = document.getElementById('explore-search');
  if (!list || !status || !empty || !search) return;
  const valid = p => typeof p === 'string' && p.startsWith('mix/') && !p.split('/').some(s => !s || s.startsWith('.') || s.includes('\\')) && /\.html?$/i.test(p);
  const label = p => p.split('/').pop().replace(/\.html?$/i, '').replace(/[_-]+/g, ' ');
  const href = p => './' + p.split('/').map(encodeURIComponent).join('/');
  const timestamp = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null;
  const dateLabel = v => timestamp(v) === null ? '' : new Date(v).toISOString().slice(2,10).replace(/-/g,'');
  const sort = (a,b) => (timestamp(b.createdAt) ?? -Infinity) - (timestamp(a.createdAt) ?? -Infinity) || a.title.localeCompare(b.title) || a.path.localeCompare(b.path);
  const categoryButtons = [...document.querySelectorAll('#explore .explore-category-filter button')];
  let selectedCategory = 'All';
  let pages = [], refreshing = true, failed = false, inFlight = false, lastManifest = null;
  function render() {
    const counts=new Map(); for(const p of pages)counts.set(p.title,(counts.get(p.title)||0)+1);
    const display=p=>counts.get(p.title)>1?`${p.title} — ${p.path.slice(4)}`:p.title;
    const q=search.value.trim().toLowerCase();
    const shown=[...pages].sort(sort).filter(p=>(selectedCategory==='All'||p.categories.includes(selectedCategory))&&`${dateLabel(p.createdAt)} ${display(p)} ${p.path}`.toLowerCase().includes(q));
    list.replaceChildren();
    for(const p of shown){
      const li=document.createElement('li'), a=document.createElement('a'), date=document.createElement('time'), text=document.createElement('span');
      a.href=href(p.path);date.className='explore-page-date';text.className='explore-page-title';text.textContent=display(p);date.textContent=dateLabel(p.createdAt)||'—';
      if(timestamp(p.createdAt)!==null){date.dateTime=new Date(p.createdAt).toISOString();date.title='First commit (UTC): '+date.dateTime;const clock=document.createElement('span');clock.className='explore-page-time';clock.textContent=date.dateTime.slice(11,19).replace(/:/g,'');date.append(clock);}else date.title='First commit date unavailable';
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'), path=document.createElementNS('http://www.w3.org/2000/svg','path');
      for(const [k,v] of Object.entries({viewBox:'0 0 16 16',class:'explore-arrow','aria-hidden':'true',fill:'none'}))svg.setAttribute(k,v);
      for(const [k,v] of Object.entries({d:'M3 13 13 3M5 3h8v8',stroke:'currentColor','stroke-width':'1.4','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(k,v);
      svg.append(path);a.append(date,text,svg);li.append(a);list.append(li);
    }
    const missing=pages.filter(p=>timestamp(p.createdAt)===null).length;
    status.textContent=(q||selectedCategory!=='All'?`${shown.length} / ${pages.length}`:`${pages.length} pages`)+(refreshing?' · Updating…':missing?` · ${missing} undated`:'')+(failed?' · Update unavailable':'');
    empty.hidden=shown.length>0 || refreshing;empty.textContent=pages.length?'No matching pages.':failed?'Explore data unavailable. Refresh to retry.':'New explorations will appear here soon.';
  }
  // Only the deployed manifest is authoritative. No GitHub API calls or stale blob cache.
  async function load() {
    if (inFlight) return;
    inFlight = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let changed = false;
    const wasFailed = failed;
    try {
      const response = await fetch('./mix/pages.json', {cache: 'no-store', signal: controller.signal});
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      const source = await response.text();
      if (source !== lastManifest) {
        const manifest = JSON.parse(source);
        if (!Array.isArray(manifest) || manifest.some(p => !p || !valid(p.path) || !Array.isArray(p.categories))) {
          throw Error('Invalid Explore manifest');
        }
        pages = [...new Map(manifest.map(p => [p.path, {
          path: p.path,
          title: typeof p.title === 'string' && p.title.trim() ? p.title : label(p.path),
          createdAt: timestamp(p.createdAt) !== null ? p.createdAt : null,
          categories: p.categories.filter(c => c === 'Knowledge' || c === 'Creativity')
        }])).values()];
        lastManifest = source;
        changed = true;
      }
      failed = false;
    } catch (_) {
      // Preserve the last successful list if a periodic refresh fails.
      failed = true;
    } finally {
      clearTimeout(timeout);
      const initial = refreshing;
      refreshing = false;
      inFlight = false;
      if (initial || changed || failed !== wasFailed) render();
    }
  }
  for (const button of categoryButtons) button.addEventListener('click', () => {
    selectedCategory = button.dataset.category;
    for (const item of categoryButtons) item.setAttribute('aria-pressed', String(item === button));
    render();
  });
  search.addEventListener('input', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  // Refresh open tabs after deployment without contacting GitHub's API.
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  load();
})();
