(() => {
  'use strict';
  const list = document.getElementById('explore-list');
  const status = document.getElementById('explore-status');
  const empty = document.getElementById('explore-empty');
  const search = document.getElementById('explore-search');
  if (!list || !status || !empty || !search) return;
  const repo = 'https://api.github.com/repos/merrymusex/merrymusex.github.io';
  let pages = [];
  const valid = p => typeof p === 'string' && p.startsWith('mix/') && !p.split('/').some(s => !s || s.startsWith('.')) && /\.html?$/i.test(p);
  const label = p => p.split('/').pop().replace(/\.html?$/i, '').replace(/[_-]+/g, ' ');
  const href = p => './' + p.split('/').map(encodeURIComponent).join('/');
  const timestamp = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null;
  const dateLabel = v => timestamp(v) === null ? '' : new Date(v).toISOString().slice(2,10).replace(/-/g,'');
  const sort = (a,b) => (timestamp(b.createdAt) ?? -Infinity) - (timestamp(a.createdAt) ?? -Infinity) || a.title.localeCompare(b.title) || a.path.localeCompare(b.path);
  function distinctTitles() {
    const counts = new Map();
    for (const p of pages) counts.set(p.title,(counts.get(p.title)||0)+1);
    return p => counts.get(p.title)>1 ? `${p.title} — ${p.path.slice(4)}` : p.title;
  }
  function render() {
    const display = distinctTitles(), q = search.value.trim().toLowerCase();
    const shown = [...pages].sort(sort).filter(p => `${dateLabel(p.createdAt)} ${display(p)} ${p.path}`.toLowerCase().includes(q));
    list.replaceChildren();
    for (const p of shown) {
      const li=document.createElement('li'), a=document.createElement('a'), date=document.createElement('time'), text=document.createElement('span');
      a.href=href(p.path); date.className='explore-page-date'; text.className='explore-page-title';
      text.textContent=display(p); date.textContent=dateLabel(p.createdAt)||'------';
      if(timestamp(p.createdAt)!==null){date.dateTime=new Date(p.createdAt).toISOString();date.title='First commit (UTC): '+date.dateTime;}
      else date.title='First commit date unavailable';
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'), path=document.createElementNS('http://www.w3.org/2000/svg','path');
      for(const [k,v] of Object.entries({viewBox:'0 0 16 16',class:'explore-arrow','aria-hidden':'true',fill:'none'}))svg.setAttribute(k,v);
      for(const [k,v] of Object.entries({d:'M3 13 13 3M5 3h8v8',stroke:'currentColor','stroke-width':'1.4','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(k,v);
      svg.append(path);a.append(date,text,svg);li.append(a);list.append(li);
    }
    status.textContent=q?`${shown.length} / ${pages.length}`:`${pages.length} pages`;
    empty.hidden=shown.length>0;empty.textContent=pages.length?'No matching pages.':'New explorations will appear here soon.';
  }
  async function request(url, options={}) {
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),12000);
    try {const response=await fetch(url,{cache:'no-store',...options,signal:controller.signal});if(!response.ok)throw Error(`HTTP ${response.status}`);return response;}
    finally {clearTimeout(timer);}
  }
  async function json(url){return (await request(url)).json();}
  async function firstDate(path) {
    const url=`${repo}/commits?sha=main&path=${encodeURIComponent(path)}&per_page=100`;
    let next=url, oldest=null; const visited=new Set();
    while(next){
      if(visited.has(next))throw Error('Repeated pagination'); visited.add(next);
      const r=await request(next), commits=await r.json();
      if(!Array.isArray(commits))throw Error('Invalid commit history');
      if(commits.length)oldest=commits[commits.length-1]?.commit?.committer?.date||oldest;
      const links=r.headers.get('Link')||'';
      const last=links.match(/<([^>]+)>;\s*rel="last"/), following=links.match(/<([^>]+)>;\s*rel="next"/);
      next=(last?.[1]||following?.[1]||null);
      if(next && (!next.startsWith(repo+'/commits?')||visited.has(next)))throw Error('Invalid pagination');
    }
    return timestamp(oldest)!==null?oldest:null;
  }
  async function enrich(p) {
    const titleTask=(async()=>{
      try {
        const source=await (await request(href(p.path))).text();
        const doc=new DOMParser().parseFromString(source,'text/html');
        let title=doc.querySelector('title')?.textContent.trim()||p.title;
        if (/cs\s*rankings/i.test(title) && doc.querySelector('#geo-dialog')) title=title.replace(/\s*\(Dynamic\)\s*$/i,'')+' (Dynamic)';
        p.title=title;
      } catch (_) {}
    })();
    const dateTask=(async()=>{if(timestamp(p.createdAt)===null){try{p.createdAt=await firstDate(p.path);}catch(_){}}})();
    await Promise.all([titleTask,dateTask]);
  }
  async function load() {
    try {
      const manifest=await json('./mix/pages.json');
      if(Array.isArray(manifest)){
        const known=new Map();for(const p of manifest)if(p&&valid(p.path))known.set(p.path,{path:p.path,title:typeof p.title==='string'&&p.title.trim()?p.title:label(p.path),createdAt:timestamp(p.createdAt)!==null?p.createdAt:null});
        pages=[...known.values()];if(pages.length)render();
      }
    } catch (_) {}
    // Restore the original public-repository discovery, even when the manifest is empty.
    if(location.hostname==='merrymusex.github.io'){
      try {
        const tree=await json(`${repo}/git/trees/main?recursive=1`);
        if(!Array.isArray(tree.tree)||tree.truncated)throw Error('Incomplete tree');
        const known=new Map(pages.map(p=>[p.path,p]));
        pages=tree.tree.filter(p=>p.type==='blob'&&valid(p.path)).map(p=>known.get(p.path)||{path:p.path,title:label(p.path),createdAt:null});
        render();
      } catch (_) {if(!pages.length)throw Error('Repository and local index unavailable');}
    }
    if(!pages.length){render();return;}
    // Offline/local preview uses the manifest, not GitHub commit requests.
    if(location.hostname==='merrymusex.github.io'){
      for(let i=0;i<pages.length;i+=4){await Promise.all(pages.slice(i,i+4).map(enrich));render();}
    }
    const missing=pages.filter(p=>timestamp(p.createdAt)===null).length;
    if(missing)status.textContent+=` · ${missing} undated`;
  }
  search.addEventListener('input',render);
  load().catch(()=>{if(pages.length){render();return;}status.textContent='Unavailable';empty.hidden=false;empty.textContent='Explore index unavailable. Please refresh or regenerate mix/pages.json.';});
})();
