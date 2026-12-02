(() => {
  const items = [['about','About','index.html'],['research','Research','research.html'],['projects','Projects','https://github.com/merrymusex?tab=repositories'],['explore','Explore','explore.html'],['contact','Contact','contact.html']];
  const current = document.body.dataset.page;
  const header = document.getElementById('site-header');
  const inner = document.createElement('div'); inner.className = 'shell header-inner';
  const nav = document.createElement('nav'); nav.className='nav'; nav.setAttribute('aria-label','Main navigation');
  for (const [id,title,path] of items) {
    const a=document.createElement('a'); a.href=path; a.textContent=title;
    if(id===current) a.setAttribute('aria-current','page');
    nav.append(a);
  }
  inner.append(nav); header.append(inner);
  document.getElementById('site-intro').innerHTML = `    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-art" aria-hidden="true"><img src="assets/hero.png" alt=""></div>
      <div class="hero-content">
        <h1 id="hero-title">Merry Muse</h1>
        <p class="hero-subtitle">Artificial Intelligence · Research</p>
        <p class="hero-motto">Your thoughts know no boundaries except those you set for yourself.</p>
      </div>
    </section>`;
})();
