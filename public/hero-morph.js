function watchHeadlineMorph() {
  const text = document.querySelector('.headline-morph-text');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!text || motion.matches) return;
  const phrases = ['Book your next appointment.', 'Book your next haircut.', 'Find your next photographer.'];
  let index = 0;
  const timer = window.setInterval(() => {
    if (!text.isConnected || motion.matches) { clearInterval(timer); return; }
    if (document.hidden) return;
    text.classList.add('is-changing');
    window.setTimeout(() => {
      if (!text.isConnected) return;
      index = (index + 1) % phrases.length;
      text.textContent = phrases[index];
      text.classList.remove('is-changing');
    }, 180);
  }, 2000);
}
