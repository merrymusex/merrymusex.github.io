(() => {
  const items = [['about','About','index.html'],['research','Research','research.html'],['projects','Projects','https://github.com/merrymusex?tab=repositories'],['explore','Explore','explore.html'],['contact','Contact','contact.html']];
  const current = document.body.dataset.page;
  const header = document.getElementById('site-header');
  const inner = document.createElement('div'); inner.className = 'shell header-inner';
  const nav = document.createElement('nav'); nav.className='nav'; nav.setAttribute('aria-label','Main navigation');
  let exploreLink;
  for (const [id,title,path] of items) {
    const a=document.createElement('a'); a.href=path.startsWith('https://') ? path : '/' + path; a.textContent=title;
    if(id===current) a.setAttribute('aria-current','page');
    if (id === 'explore') {
      exploreLink = a;
      a.style.display = 'none';
    }
    nav.append(a);
  }
  inner.append(nav); header.append(inner);
  let exploreVisible = false;
  let exploreAnimation;
  document.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'e' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey && event.key !== 'E') return;
    if (event.target instanceof Element && (event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') || event.target.isContentEditable)) return;
    if (!exploreLink) return;
    exploreVisible = !exploreVisible;
    if (exploreAnimation) exploreAnimation.cancel();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (exploreVisible) {
      exploreLink.style.display = '';
      if (!reducedMotion) exploreAnimation = exploreLink.animate([{opacity: 0}, {opacity: 1}], {duration: 180, easing: 'ease-out'});
    } else if (reducedMotion) {
      exploreLink.style.display = 'none';
    } else {
      exploreAnimation = exploreLink.animate([{opacity: 1}, {opacity: 0}], {duration: 140, easing: 'ease-in'});
      exploreAnimation.onfinish = () => { if (!exploreVisible) exploreLink.style.display = 'none'; };
    }
  });
  document.getElementById('site-intro').innerHTML = "    <section class=\"hero\" aria-labelledby=\"hero-title\">\n      <div class=\"hero-art\" aria-hidden=\"true\"><img src=\"/assets/hero.png\" alt=\"\"></div>\n      <div class=\"hero-content\">\n        <h1 id=\"hero-title\">Merry Muse</h1>\n        <p class=\"hero-subtitle\">Artificial Intelligence \u00b7 Research</p>\n        <p class=\"hero-motto\">Your thoughts know no boundaries except those you set for yourself.</p>\n      </div>\n    </section>";
  const script = document.createElement("script");
  script.src = "/wander/wander.js?v=2";
  document.head.append(script);
})();
