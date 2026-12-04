(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const fineMQ = matchMedia('(hover: hover) and (pointer: fine)');
  const motionOK = () => !reduceMQ.matches;
  const finePointer = () => fineMQ.matches && motionOK();

  $('#year').textContent = new Date().getFullYear();

  // Placeholder links do nothing until you add real URLs
  $$('[data-placeholder]').forEach(a =>
    a.addEventListener('click', e => e.preventDefault()));

  // Mobile menu
  const toggle = $('#navToggle');
  const menu = $('#navLinks');
  const setMenu = open => {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      toggle.focus();
    }
  });

  // Scroll reveals (staggered through --i in the HTML)
  const reveals = $$('[data-reveal]');
  if ('IntersectionObserver' in window && motionOK()) {
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          obs.unobserve(en.target);
        }
      });
    }, { threshold: 0.15 });
    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('is-visible'));
  }

  // Active section + sliding navbar indicator
  const links = $$('a', menu);
  const ind = $('.nav-ind');
  const moveIndicator = link => {
    if (!link || getComputedStyle(ind).display === 'none') return;
    const wrap = menu.getBoundingClientRect();
    const r = link.getBoundingClientRect();
    ind.style.width = r.width + 'px';
    ind.style.transform = `translateX(${r.left - wrap.left}px)`;
  };
  let current = links[0];
  const setActive = id => {
    const link = links.find(a => a.getAttribute('href') === '#' + id);
    if (!link) return;
    current = link;
    links.forEach(a => {
      const on = a === link;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    moveIndicator(link);
  };
  if ('IntersectionObserver' in window) {
    const so = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    $$('main section[id]').forEach(s => so.observe(s));
  }
  addEventListener('resize', () => moveIndicator(current));
  setActive('about');

  // Hero 3D tilt
  const hero = $('.hero');
  const stage = $('#stage');
  if (hero && stage) {
    hero.addEventListener('pointermove', e => {
      if (!finePointer()) return;
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      stage.style.setProperty('--ry', (x * 16).toFixed(2) + 'deg');
      stage.style.setProperty('--rx', (-y * 16).toFixed(2) + 'deg');
    });
    hero.addEventListener('pointerleave', () => {
      stage.style.setProperty('--rx', '0deg');
      stage.style.setProperty('--ry', '0deg');
    });
  }

  // Project card tilt
  $$('.tilt').forEach(card => {
    card.addEventListener('pointermove', e => {
      if (!finePointer()) return;
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--ry', ((px - 0.5) * 12).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - py) * 12).toFixed(2) + 'deg');
      card.style.setProperty('--s', '1.02');
      card.style.setProperty('--mx', px * 100 + '%');
      card.style.setProperty('--my', py * 100 + '%');
    });
    card.addEventListener('pointerleave', () => {
      ['--rx', '--ry'].forEach(p => card.style.setProperty(p, '0deg'));
      card.style.setProperty('--s', '1');
    });
  });

  // Hammer cursor: only over project cards, desktop only, never over links or buttons
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'>" +
    "<g transform='rotate(-35 18 18)'><rect x='16' y='12' width='4' height='22' rx='2' fill='#C9A36B'/>" +
    "<rect x='6' y='4' width='24' height='11' rx='2.5' fill='#FFB020' stroke='#0B0F14' stroke-width='1.5'/></g></svg>";
  const hammer = document.createElement('div');
  hammer.className = 'hammer';
  hammer.setAttribute('aria-hidden', 'true');
  const img = new Image();
  img.alt = '';
  img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  hammer.appendChild(img);
  document.body.appendChild(hammer);

  const hideHammer = () => {
    hammer.classList.remove('show');
    document.body.classList.remove('hammer-on');
  };
  $$('.project-card').forEach(card => {
    card.addEventListener('pointermove', e => {
      if (!finePointer() || e.pointerType !== 'mouse') return hideHammer();
      if (e.target.closest('a, button')) return hideHammer(); // normal cursor on controls
      document.body.classList.add('hammer-on');
      hammer.classList.add('show');
      hammer.style.transform = `translate3d(${e.clientX - 8}px, ${e.clientY - 8}px, 0)`;
    });
    card.addEventListener('pointerleave', hideHammer);
    card.addEventListener('pointerdown', e => {
      if (!hammer.classList.contains('show') || e.target.closest('a, button')) return;
      hammer.classList.remove('swing');
      void hammer.offsetWidth; // restart animation
      hammer.classList.add('swing');
    });
  });
})();