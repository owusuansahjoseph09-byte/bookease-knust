function watchHeadlineMorph() {
  const text = document.querySelector('.headline-morph-text');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!text || motion.matches) return;
  const phrases = ['Book your next appointment.', 'Book your next haircut.', 'Find your next photographer.'];
  const colors = ['var(--ink)', 'var(--teal)', 'var(--headline-gold)'];
  const stagger = 18;
  const exitDuration = 300;
  const enterDuration = 360;
  let index = 0;
  let transitionTimer;

  const buildLetters = (phrase, entering = false) => {
    const fragment = document.createDocumentFragment();
    let letterIndex = 0;
    for (const part of phrase.match(/\S+|\s+/gu) || []) {
      if (/^\s+$/u.test(part)) {
        fragment.append(document.createTextNode(part));
        continue;
      }
      const word = document.createElement('span');
      word.className = 'headline-word';
      for (const character of Array.from(part)) {
        const letter = document.createElement('span');
        letter.className = 'headline-letter';
        letter.textContent = character;
        letter.style.setProperty('--letter-index', letterIndex);
        letter.style.setProperty('--letter-delay', `${letterIndex * stagger}ms`);
        letterIndex += 1;
        word.append(letter);
      }
      fragment.append(word);
    }
    text.replaceChildren(fragment);
    if (entering) {
      text.classList.remove('is-leaving');
      text.classList.add('is-arriving');
    }
    return letterIndex;
  };

  const setTone = () => {
    text.style.setProperty('--headline-tone', colors[index]);
    text.style.setProperty('--headline-next-tone', colors[(index + 1) % colors.length]);
  };

  buildLetters(phrases[index]);
  setTone();
  const timer = window.setInterval(() => {
    if (!text.isConnected || motion.matches) { clearInterval(timer); return; }
    if (document.hidden || text.classList.contains('is-leaving') || text.classList.contains('is-arriving')) return;
    const count = text.querySelectorAll('.headline-letter').length;
    text.classList.add('is-leaving');
    transitionTimer = window.setTimeout(() => {
      if (!text.isConnected) return;
      index = (index + 1) % phrases.length;
      setTone();
      const nextCount = buildLetters(phrases[index], true);
      transitionTimer = window.setTimeout(() => text.classList.remove('is-arriving'), enterDuration + nextCount * stagger);
    }, exitDuration + Math.max(0, count - 1) * stagger);
  }, 2000);
}
