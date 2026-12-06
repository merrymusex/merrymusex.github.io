(() => {
  const current = document.body.dataset.page;
  const explore = document.querySelector('nav a[href="/explore.html"]');
  const wander = document.createElement('a');
  wander.href = '/wander/wander.html'; wander.textContent = 'Wander';
  if (current === 'wander') wander.setAttribute('aria-current','page');
  let visible = current === 'wander';
  let animation;
  function toggle() {
    visible = !visible;
    if (animation) animation.cancel();
    if (visible) explore.after(wander);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !wander.animate) {
      if (!visible) wander.remove();
      return;
    }
    animation = wander.animate(visible ? [{opacity:0},{opacity:1}] : [{opacity:1},{opacity:0}], {duration:280,easing:'ease-in-out',fill:'both'});
    animation.onfinish = () => { if (!visible) wander.remove(); animation.cancel(); animation = null; };
  }
  if (visible) explore.after(wander);
  document.addEventListener('keydown', e => {
    if (e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.key.toLowerCase() !== 'w') return;
    if (e.target instanceof Element && (e.target.closest('input,textarea,select,[role="textbox"]') || e.target.isContentEditable)) return;
    toggle();
  });
})();
