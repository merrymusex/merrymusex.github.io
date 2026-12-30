(() => {
  'use strict';
  const list = document.getElementById('explore-list');
  const status = document.getElementById('explore-status');
  const empty = document.getElementById('explore-empty');
  const search = document.getElementById('explore-search');
  if (!list || !status || !empty || !search) return;
  const repo = 'https://api.github.com/repos/merrymusex/merrymusex.github.io';
  const online = location.hostname === 'merrymusex.github.io';
  const frontiers = document.body?.dataset.page === 'frontiers';
  const folder = frontiers ? 'frontiers' : 'mix';
  const valid = p => typeof p === 'string' && p.startsWith(folder + '/') && !p.split('/').some(s => !s || s.startsWith('.') || s.includes('\\')) && /\.html?$/i.test(p);
  const label = p => p.split('/').pop().replace(/\.html?$/i, '').replace(/[_-]+/g, ' ');
  const href = p => './' + p.split('/').map(encodeURIComponent).join('/');
  const timestamp = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null;
  const dateLabel = v => timestamp(v) === null ? '' : new Date(v).toISOString().slice(2,10).replace(/-/g,'');
  const sort = (a,b) => (timestamp(b.createdAt) ?? -Infinity) - (timestamp(a.createdAt) ?? -Infinity) || a.title.localeCompare(b.title) || a.path.localeCompare(b.path);
  // Legacy fallback only. Explicit page metadata takes precedence.
  const categories = frontiers ? {} : {
    "mix/118_Elements.html": ["Knowledge", "Creativity"],
    "mix/AI_Pattern_Atlas.html": ["Knowledge"],
    "mix/CSRankings_University_Explorer.html": ["Knowledge"],
    "mix/CSRankings_University_Explorer_dynamic.html": ["Knowledge"],
    "mix/Celestial_Drift_88.html": ["Knowledge", "Creativity"],
    "mix/Chaos_Crystal.html": ["Creativity"],
    "mix/Europe_Time_Atlas.html": ["Knowledge"],
    "mix/Fifty_Forms_of_Snow_Cloth_Physics.html": ["Creativity"],
    "mix/Fifty_Forms_of_Snow_Silk.html": ["Creativity"],
    "mix/Fifty_Forms_of_Winter_Cloth_Physics.html": ["Creativity"],
    "mix/Fifty_Forms_of_Winter_Silk.html": ["Creativity"],
    "mix/Language and Mindset Map.html": ["Knowledge"],
    "mix/Math_Gems.html": ["Knowledge"],
    "mix/Mathematics_of_Beauty_50_Worlds_Applications.html": ["Knowledge", "Creativity"],
    "mix/Meta_Learning_Study_Guide.html": ["Knowledge"],
    "mix/Optimizer Field Guide.html": ["Knowledge"],
    "mix/Preconception.html": ["Knowledge"],
    "mix/Research_Fingerprint.html": ["Knowledge", "Creativity"],
    "mix/StyleID_first draft_todo.html": ["Creativity"],
    "mix/The_Moment_Time_Stood_Still.html": ["Creativity"],
    "mix/The_Poetry_of_Chaos.html": ["Creativity"],
    "mix/The_Poetry_of_Chaos_50_Worlds.html": ["Creativity"],
    "mix/Word_Constellation_Crystal_Garden.html": ["Knowledge", "Creativity"],
    "mix/Word_Constellation_Crystal_Garden_Balanced.html": ["Knowledge", "Creativity"],
    "mix/Word_Constellation_Crystal_Garden_Soft.html": ["Knowledge", "Creativity"],
    "mix/Word_Constellation_Discovery.html": ["Knowledge", "Creativity"],
    "mix/Word_Constellation_Dynamic_MicroConstellations.html": ["Knowledge", "Creativity"],
    "mix/Word_Constellation_Generative_Beauty.html": ["Knowledge", "Creativity"],
    "mix/Word_Constellation_Living_Poetry.html": ["Knowledge", "Creativity"],
    "mix/connected-speech.html": ["Knowledge"],
    "mix/game_theory.html": ["Knowledge"],
    "mix/inductive-bias.html": ["Knowledge"],
    "mix/kl_divergence.html": ["Knowledge"],
    "mix/little_reminders_wall.html": ["Creativity"],
    "mix/little_reminders_wall_2.html": ["Creativity"],
    "mix/little_reminders_wall_for_show.html": ["Creativity"],
    "mix/logic.html": ["Knowledge"],
    "mix/relation-extraction-field-guide.html": ["Knowledge"],
    "mix/relation-knowledge.html": ["Knowledge"],
    "mix/representation_learning.html": ["Knowledge"],
    "mix/representation_learning_evolution.html": ["Knowledge"],
  };
  const categoryButtons = [...document.querySelectorAll('#explore .explore-category-filter button')];
  let selectedCategory = 'All';
  let pages = [], refreshing = true, failed = false, inFlight = null;
  const cacheKey = frontiers ? 'merry-muse-frontiers-v1' : 'merry-muse-explore-live-v5';
  const normalizeTags = values => (frontiers ? ['Robotics','AI'] : ['Knowledge','Creativity','Idea']).filter(c => Array.isArray(values) && values.some(v => typeof v === 'string' && v.trim().toLowerCase() === c.toLowerCase()));
  function normalize(p) {
    if (!p || !valid(p.path)) return null;
    return {path:p.path,title:typeof p.title==='string'&&p.title.trim()?p.title:label(p.path),createdAt:timestamp(p.createdAt)!==null?p.createdAt:null,
      blobSha:typeof p.blobSha==='string'?p.blobSha:null,categories:normalizeTags(Array.isArray(p.categories)?p.categories:categories[p.path]),
      tagsKnown:Array.isArray(p.categories) || !!categories[p.path]};
  }
  function readCache() { try {const data=JSON.parse(localStorage.getItem(cacheKey)||'[]');return Array.isArray(data)?data.map(normalize).filter(Boolean):[];} catch (_) {return [];} }
  function saveCache() { try {localStorage.setItem(cacheKey,JSON.stringify(pages.filter(p=>p.tagsKnown)));} catch (_) {} }
  function render() {
    const counts=new Map(); for(const p of pages)counts.set(p.title,(counts.get(p.title)||0)+1);
    const display=p=>counts.get(p.title)>1?`${p.title} — ${p.path.slice(folder.length+1)}`:p.title;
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
    status.textContent=(q||selectedCategory!=='All'?`${shown.length} / ${pages.length}`:`${pages.length} ${frontiers ? (pages.length===1?'update':'updates') : 'pages'}`)+(refreshing?' · Updating…':missing?` · ${missing} undated`:'')+(failed?' · Update unavailable':'');
    empty.hidden=shown.length>0 || refreshing;empty.textContent=pages.length?'No matching pages.':failed?'Updates unavailable. Refresh to retry.':frontiers?'Research updates will appear here soon.':'New explorations will appear here soon.';
  }
  async function request(url,options={}){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try{const r=await fetch(url,{cache:'no-store',...options,signal:controller.signal});if(!r.ok){const e=new Error(`HTTP ${r.status}`);e.status=r.status;throw e;}return r;}finally{clearTimeout(timer);}
  }
  async function json(url){return (await request(url)).json();}
  function linkFor(header,rel){for(const item of (header||'').split(',')){const m=item.match(/<([^>]+)>;\s*rel="([^"]+)"/);if(m&&m[2]===rel)return m[1];}return null;}
  async function firstDate(path){
    let next=`${repo}/commits?sha=main&path=${encodeURIComponent(path)}&per_page=100`, oldest=null;const visited=new Set();
    while(next){
      const u=new URL(next);if(u.origin!=='https://api.github.com'||!/^\/(?:repos\/[^/]+\/[^/]+|repositories\/\d+)\/commits$/.test(u.pathname)||visited.has(next))throw Error('Invalid pagination');visited.add(next);
      const r=await request(next), commits=await r.json();if(!Array.isArray(commits))throw Error('Invalid history');
      if(commits.length)oldest=commits.at(-1)?.commit?.committer?.date||oldest;
      const links=r.headers.get('Link');const last=linkFor(links,'last'), following=linkFor(links,'next');next=last&&!visited.has(last)?last:following;
    }
    return timestamp(oldest)!==null?oldest:null;
  }
  // Read only the changed or new, deployed HTML files. Never execute their scripts.
  async function readPage(entry, previous) {
    const r=await request(href(entry.path)+'?v='+encodeURIComponent(entry.sha));
    const data=new Uint8Array(await r.arrayBuffer());
    if (globalThis.crypto?.subtle) {
      const prefix=new TextEncoder().encode(`blob ${data.length}\0`), blob=new Uint8Array(prefix.length+data.length);
      blob.set(prefix);blob.set(data,prefix.length);
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',blob)),b=>b.toString(16).padStart(2,'0')).join('');
      if(digest!==entry.sha) throw Error('Page deployment has not caught up');
    }
    const source=new TextDecoder().decode(data);
    // Parse as an inert document; no page script is executed.
    const doc=new DOMParser().parseFromString(source,'text/html');
    const tags=[...doc.head.querySelectorAll('meta[name]')].filter(m=>['tags','tag','category','categories'].includes(m.name.trim().toLowerCase())).flatMap(m=>m.content.split(/[,;|]/));
    const recognized=normalizeTags(tags);
    const p={path:entry.path,title:doc.head.querySelector('title')?.textContent.trim()||label(entry.path),createdAt:previous?.createdAt||null,blobSha:entry.sha,
      categories:recognized.length?recognized:previous?.categories?.length?previous.categories:normalizeTags(categories[entry.path]),tagsKnown:true};
    if(timestamp(p.createdAt)===null) {try{p.createdAt=await firstDate(p.path);}catch(_) {}}
    return p;
  }
  async function pool(items, fn){const result=[];for(let i=0;i<items.length;i+=4)result.push(...await Promise.all(items.slice(i,i+4).map(fn)));return result.filter(Boolean);}
  async function refresh(){
    refreshing=true; failed=false; render();
    let manifest=null;
    try {
      const raw=await json('./'+folder+'/pages.json?refresh='+Date.now());
      if(!Array.isArray(raw)||raw.some(p=>!p||!valid(p.path)))throw Error('Invalid manifest');
      manifest=raw.map(normalize);
    } catch (_) {failed=true;}
    const remembered=new Map([...readCache(),...pages].map(p=>[p.path,p]));
    const known=new Map((manifest||[]).map(p=>[p.path,p]));
    if(manifest){
      // Keep previously discovered pages until the live tree confirms deletion.
      for(const [path,p] of remembered){const m=known.get(path);if(!m||m.blobSha===p.blobSha||!m.blobSha){
        if(!m) {if(online)known.set(path,p);}
        else if(p.tagsKnown && m.blobSha===p.blobSha)known.set(path,{...m,categories:p.categories,tagsKnown:true,createdAt:m.createdAt||p.createdAt});
        else if(!m.blobSha&&p.blobSha&&m.title===p.title&&JSON.stringify(m.categories)===JSON.stringify(p.categories))known.set(path,{...m,blobSha:p.blobSha,createdAt:m.createdAt||p.createdAt});
      }}
      pages=[...known.values()]; render();
    }else if(!pages.length&&online){pages=[...remembered.values()];render();}
    if(online){
      try {
        const tree=await json(`${repo}/git/trees/main?recursive=1`);
        if(!Array.isArray(tree.tree)||tree.truncated||tree.tree.some(p=>!p||typeof p.path!=='string'))throw Error('Incomplete tree');
        const entries=tree.tree.filter(p=>p.type==='blob'&&valid(p.path)&&typeof p.sha==='string');
        const paths=new Set(entries.map(p=>p.path));
        let pending=false;
        const result=await pool(entries,async entry=>{
          const old=known.get(entry.path)||remembered.get(entry.path);
          const previous=remembered.get(entry.path);
          const exact=[old,previous].find(p=>p?.blobSha===entry.sha&&p.tagsKnown);
          if(exact){
            if(timestamp(exact.createdAt)===null){try{exact.createdAt=await firstDate(entry.path);}catch(_) {}}
            // An untagged cached page takes its categories from the manifest.
            return exact.categories.length||!old?.categories?.length?exact:{...exact,categories:old.categories};
          }
          try {return await readPage(entry,old||previous);}
          catch(_) {pending=true;return old||previous||null;}
        });
        const deleted=await pool(pages.filter(p=>!paths.has(p.path)),async p=>{
          try {await request(href(p.path)+'?refresh='+Date.now(),{method:'HEAD'});pending=true;return p;}
          catch(e){if(e.status===404||e.status===410)return null;pending=true;return p;}
        });
        pages=[...result,...deleted];failed=pending;saveCache();
      }catch(_){failed=true;}
    }
    refreshing=false;render();
  }
  function load(){
    if(inFlight)return inFlight;
    inFlight=refresh().catch(()=>{failed=true;refreshing=false;render();}).finally(()=>{inFlight=null;});
    return inFlight;
  }
  for(const button of categoryButtons)button.addEventListener('click',()=>{
    selectedCategory=button.dataset.category;
    for(const item of categoryButtons)item.setAttribute('aria-pressed',String(item===button));
    render();
  });
  search.addEventListener('input',render);
  // New navigation runs the script; back/forward and an already open tab refresh too.
  window.addEventListener('pageshow',event=>{if(event.persisted)load();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
  document.addEventListener('click',event=>{
    const a=event.target.closest?.('a[aria-current="page"]');
    if(a&&event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&new URL(a.href,location.href).pathname===location.pathname){event.preventDefault();load();}
  });
  load();
})();
