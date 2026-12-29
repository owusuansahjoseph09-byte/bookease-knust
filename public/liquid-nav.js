(() => {
  function initLiquidNavigation() {
    const nav = document.querySelector('.topbar .desktop-nav');
    if (!nav) return;
    const links = [...nav.querySelectorAll('a')];
    const glass = document.createElement('span');
    glass.className = 'nav-liquid-indicator';
    glass.setAttribute('aria-hidden', 'true');
    nav.append(glass);
    nav.classList.add('liquid-nav');
    let current = null;
    function move(link) {
      current = link;
      if (!link || !nav.getClientRects().length) {
        glass.classList.remove('is-visible');
        return;
      }
      const a = link.getBoundingClientRect();
      const n = nav.getBoundingClientRect();
      if (!a.width || !a.height) {
        glass.classList.remove('is-visible');
        return;
      }
      glass.style.width = a.width + 'px';
      glass.style.height = a.height + 'px';
      glass.style.transform = 'translate3d(' + (a.left - n.left + nav.scrollLeft - nav.clientLeft) + 'px,' + (a.top - n.top + nav.scrollTop - nav.clientTop) + 'px,0)';
      glass.classList.add('is-visible');
    }
    function active() {
      return links.find(a => a.classList.contains('active') || a.getAttribute('aria-current') === 'page') ||
        links.find(a => a.getAttribute('href') === location.hash) || null;
    }
    function restore() { move(active()); }
    nav.addEventListener('pointerover', e => {
      const link = e.target.closest('a');
      if (link && nav.contains(link)) move(link);
    });
    nav.addEventListener('pointerdown', e => {
      const link = e.target.closest('a');
      if (link && nav.contains(link)) move(link);
    });
    nav.addEventListener('pointerleave', restore);
    nav.addEventListener('focusin', e => { if (e.target.matches('a')) move(e.target); });
    nav.addEventListener('focusout', e => { if (!nav.contains(e.relatedTarget)) restore(); });
    window.addEventListener('hashchange', () => requestAnimationFrame(restore));
    window.addEventListener('resize', () => move(current || active()));
    if ('ResizeObserver' in window) new ResizeObserver(() => move(current || active())).observe(nav);
    new MutationObserver(records => { if (records.some(r => r.target.matches('a'))) restore(); }).observe(nav, {subtree:true, attributes:true, attributeFilter:['class','aria-current']});
    restore();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initLiquidNavigation);
  else initLiquidNavigation();
})();
