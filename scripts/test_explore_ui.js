// Offline DOM contract test for the actual Explore script. Run: node scripts/test_explore_ui.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const original = [
  {path:'mix/Latest.html',title:'Latest',createdAt:'2026-12-10T17:37:15Z',categories:['Knowledge','Creativity','Idea']},
  {path:'mix/Old & space.html',title:'Old',createdAt:'2026-12-02T10:00:00Z',categories:['Creativity']},
  {path:'mix/Thought.html',title:'Thought',createdAt:'2026-12-01T10:00:00Z',categories:['Idea']},
  {path:'mix/untagged.html',title:'Untagged',createdAt:null,categories:[]}
];
class Element {
  constructor() { this.children = []; this.attributes = {}; this.events = {}; this.value = ''; this.dataset = {}; this.textContent = ''; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k,v) { this.attributes[k] = v; }
  addEventListener(k,fn) { this.events[k] = fn; }
  fire(k) { this.events[k](); }
}
const ids = Object.fromEntries(['explore-list','explore-status','explore-empty','explore-search'].map(id=>[id,new Element()]));
const buttons = ['All','Knowledge','Creativity','Idea'].map(category=>Object.assign(new Element(),{dataset:{category}}));
const document = Object.assign(new Element(), {
  hidden:false, getElementById:id=>ids[id], querySelectorAll:()=>buttons,
  createElement:()=>new Element(), createElementNS:()=>new Element()
});
let manifest = original, failed = false, calls = 0;
const requests = [];
vm.runInNewContext(fs.readFileSync(path.join(root,'explore-clean.js'),'utf8'), {
  document, window:new Element(), location:{hostname:"localhost"}, AbortController, setTimeout, clearTimeout,
  fetch: async (url, opts) => {
    calls++; requests.push(url); assert.equal(opts.cache,'no-store');
    return {ok:!failed,status:failed?503:200,json:async()=>manifest};
  }
});
const settle = () => new Promise(resolve=>setImmediate(resolve));
const list=ids['explore-list'], search=ids['explore-search'], status=ids['explore-status'], empty=ids['explore-empty'];
const titles=()=>list.children.map(li=>li.children[0].children[1].textContent);
(async()=>{
  await settle(); assert.equal(list.children.length,original.length);
  assert.equal(titles()[0],original[0].title);
  assert.equal(list.children[0].children[0].children[0].textContent,original[0].createdAt.slice(2,10).replace(/-/g,''));
  for(const button of buttons.slice(1)){
    button.fire('click'); assert.equal(list.children.length,original.filter(p=>p.categories.includes(button.dataset.category)).length);
    assert.equal(button.attributes['aria-pressed'],'true');
  }
  const idea=buttons.find(b=>b.dataset.category==='Idea');
  idea.fire('click'); assert.deepEqual(titles(), ['Latest','Thought']);
  search.value='Thought'; search.fire('input'); assert.deepEqual(titles(),['Thought']);
  search.value=''; search.fire('input');
  assert(fs.readFileSync(path.join(root,'explore.html'),'utf8').includes('data-category="Idea"'));
  assert(!fs.readFileSync(path.join(root,'frontiers.html'),'utf8').includes('data-category="Idea"'));
  buttons[0].fire('click');
  search.value='NO SUCH PAGE 1234'; search.fire('input'); assert.equal(list.children.length,0); assert.equal(empty.hidden,false);
  search.value=original[0].title; search.fire('input'); assert(titles().includes(original[0].title));
  search.value=''; search.fire('input');
  for (const p of original) assert(list.children.some(li=>li.children[0].href==='./'+p.path.split('/').map(encodeURIComponent).join('/')));
  const added={path:'mix/New [1] & space.html',title:'New test',createdAt:'2099-01-01T00:00:00Z',categories:['Knowledge']};
  manifest=[added,...original.slice(0,-1)];
  buttons[1].fire('click'); search.value='New test'; search.fire('input'); document.fire("visibilitychange"); await settle(); assert.deepEqual(titles(),['New test']);
  assert.equal(buttons[1].attributes['aria-pressed'],'true'); assert.equal(search.value,'New test');
  failed=true; document.fire('visibilitychange'); await settle(); assert.deepEqual(titles(),['New test']); assert(status.textContent.includes('Update unavailable'));
  failed=false; manifest=original; document.fire('visibilitychange'); await settle(); assert.equal(list.children.length,0); assert(!status.textContent.includes('Update unavailable'));
  const before=calls; document.hidden=true; document.fire('visibilitychange'); await settle(); assert.equal(calls,before);
  assert(requests.every(url=>url.startsWith('./mix/pages.json?refresh=')));
  console.log('PASS: rendering, counts, dates, search, categories, links, visibility refresh, removal, failure recovery, hidden-tab pause, no GitHub API calls');
})().catch(err=>{console.error(err);process.exitCode=1;});
