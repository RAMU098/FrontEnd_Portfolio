(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const metaTheme = $('meta[name="theme-color"]');
  const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const svgEl = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  };
  let busy = false;

  // Fallback in case the <head> snippet was not added
  if (!root.dataset.theme) {
    let t = null;
    try { t = localStorage.getItem('theme'); } catch (e) {}
    root.dataset.theme = root.dataset.bsTheme = t === 'light' ? 'light' : 'dark';
  }

  // ---------- Create the hammer button in the navbar ----------
  const navInner = $('.nav-inner');
  if (!navInner) return;
  const hBtn = document.createElement('button');
  hBtn.className = 'hammer-btn';
  hBtn.type = 'button';
  hBtn.innerHTML =
    '<svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true" focusable="false">' +
    '<g transform="rotate(-35 18 18)"><rect x="16" y="12" width="4" height="22" rx="2" fill="#C9A36B"/>' +
    '<rect class="hammer-head" x="6" y="4" width="24" height="11" rx="2.5" stroke-width="1.5"/></g></svg>';
//   navInner.insertBefore(hBtn, $('#navToggle'));
document.body.appendChild(hBtn);
  const hammerSVG = hBtn.innerHTML;

  const statusEl = document.createElement('p');
  statusEl.className = 'visually-hidden';
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');
  document.body.appendChild(statusEl);

  const syncChrome = t => {
    const next = t === 'dark' ? 'light' : 'dark';
    hBtn.setAttribute('aria-label', `Switch to ${next} mode. Drag the hammer onto the page, or press Enter to smash.`);
    hBtn.title = `Drag me onto the page to switch to ${next} mode`;
    if (metaTheme) metaTheme.content = t === 'light' ? '#F6F4EF' : '#0B0F14';
  };
  const flip = () => {
    const t = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = root.dataset.bsTheme = t;
    try { localStorage.setItem('theme', t); } catch (e) {}
    syncChrome(t);
  };
  syncChrome(root.dataset.theme);

  const makeGhost = (x, y) => {
    const g = document.createElement('div');
    g.className = 'drag-hammer';
    g.setAttribute('aria-hidden', 'true');
    g.innerHTML = hammerSVG;
    g.style.transform = `translate(${x - 22}px, ${y - 22}px)`;
    document.body.appendChild(g);
    return g;
  };

  // ---------- Cracks for the theme switch ----------
  const crackPath = (x, y, a, max) => {
    let d = `M${x | 0} ${y | 0}`, px = x, py = y, len = 0;
    while (len < max) {
      const step = rnd(30, 80);
      a += rnd(-0.3, 0.3);
      px += Math.cos(a) * step; py += Math.sin(a) * step; len += step;
      d += `L${px | 0} ${py | 0}`;
      if (Math.random() < 0.2) {
        let ba = a + (Math.random() < 0.5 ? -1 : 1) * rnd(0.5, 1.1), bx = px, by = py;
        d += `M${bx | 0} ${by | 0}`;
        for (let k = 0; k < 3; k++) {
          const s = rnd(18, 45);
          ba += rnd(-0.3, 0.3); bx += Math.cos(ba) * s; by += Math.sin(ba) * s;
          d += `L${bx | 0} ${by | 0}`;
        }
        d += `M${px | 0} ${py | 0}`;
      }
    }
    return d;
  };
  const makeCracks = (x, y) => {
    const layer = document.createElement('div');
    layer.className = 'crack-layer';
    layer.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(NS, 'svg');
    const R = Math.hypot(innerWidth, innerHeight), n = 11;
    for (let i = 0; i < n; i++) {
      svgEl('path', {
        d: crackPath(x, y, (i / n) * Math.PI * 2 + rnd(-0.25, 0.25), R * rnd(0.3, 0.65)),
        pathLength: '1'
      }, svg);
    }
    const flash = document.createElement('div');
    flash.className = 'crack-flash';
    flash.style.left = x + 'px';
    flash.style.top = y + 'px';
    layer.append(flash, svg);
    document.body.appendChild(layer);
    return layer;
  };

  const smash = (x, y, ghost) => {
    if (busy) return;
    busy = true;
    const done = () => {
      busy = false;
      hBtn.classList.remove('away');
      if (ghost) ghost.remove();
      statusEl.textContent = `Switched to ${root.dataset.theme} mode.`;
    };
    if (!motionOK()) { flip(); return done(); }

    if (!ghost) ghost = makeGhost(x, y);
    hBtn.classList.add('away');
    ghost.classList.add('swing');

    setTimeout(() => {
      const layer = makeCracks(x, y);
      document.body.classList.add('shake');
      setTimeout(() => document.body.classList.remove('shake'), 350);

      setTimeout(() => {
        const finish = () => {
          layer.classList.add('fade');
          setTimeout(() => { layer.remove(); done(); }, 700);
        };
        if (document.startViewTransition) {
          const vt = document.startViewTransition(flip);
          vt.ready.then(() => root.animate(
            { clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`
            ] },
            { duration: 700, easing: 'ease-in', pseudoElement: '::view-transition-new(root)' }
          )).catch(() => {});
          vt.finished.catch(() => {}).then(finish);
        } else {
          flip();
          finish();
        }
      }, 420);
    }, 140);
  };

  // ---------- Dragging the hammer ----------
  let drag = null;
  hBtn.addEventListener('pointerdown', e => {
    if (busy || e.button > 0) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, ghost: null };
    hBtn.setPointerCapture(e.pointerId);
  });
  hBtn.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) {
      drag.moved = true;
      drag.ghost = makeGhost(e.clientX, e.clientY);
      hBtn.classList.add('away');
      document.body.classList.add('dragging-hammer');
    }
    if (drag.ghost) drag.ghost.style.transform = `translate(${e.clientX - 22}px, ${e.clientY - 22}px)`;
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    document.body.classList.remove('dragging-hammer');
    if (!d.moved) {
      hBtn.classList.add('wiggle');
      setTimeout(() => hBtn.classList.remove('wiggle'), 500);
      return;
    }
    const far = Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 80;
    if (e.type === 'pointerup' && far) {
      smash(e.clientX, e.clientY, d.ghost);
    } else {
      d.ghost.remove();
      hBtn.classList.remove('away');
    }
  };
  hBtn.addEventListener('pointerup', endDrag);
  hBtn.addEventListener('pointercancel', endDrag);
  hBtn.addEventListener('click', e => {           // keyboard: Enter or Space
    if (e.detail === 0) smash(innerWidth / 2, innerHeight / 2);
  });

  // ---------- Glass shot on in-page links ----------
  const toPoints = arr => arr.map(p => p[0].toFixed(0) + ',' + p[1].toFixed(0)).join(' ');

//   const glassCracks = (x, y) => {
    const glassCracks = (x, y, hard = false) => {
    const layer = document.createElement('div');
    layer.className = 'glass-layer';
    layer.setAttribute('aria-hidden', 'true');
    const flash = document.createElement('div');
    flash.className = 'crack-flash';
    flash.style.left = x + 'px';
    flash.style.top = y + 'px';
    const svg = document.createElementNS(NS, 'svg');
    layer.append(flash, svg);

    const n = 12, K = 5, R = Math.hypot(innerWidth, innerHeight) * 0.6;
    const P = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.12, 0.12);
      const row = [[x, y]];
      for (let k = 1; k <= K; k++) {
        const r = R * Math.pow(k / K, 1.4) * rnd(0.85, 1.1);
        const aa = a + rnd(-0.06, 0.06);
        row.push([x + Math.cos(aa) * r, y + Math.sin(aa) * r]);
      }
      P.push(row);
    }
    // for (let k = 0; k < 2; k++) {                   // falling pieces
    //   for (let i = 0; i < n; i++) {
    //     const j = (i + 1) % n;
    //     const poly = k === 0
    //       ? [P[i][0], P[i][1], P[j][1]]
    //       : [P[i][1], P[i][2], P[j][2], P[j][1]];
    //     const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    //     const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    //     const ang = Math.atan2(cy - y, cx - x);
    //     const s = svgEl('polygon', { class: 'shard', points: toPoints(poly) }, svg);
    //     s.style.setProperty('--dx', (Math.cos(ang) * rnd(30, 120)).toFixed(0) + 'px');
    //     s.style.setProperty('--dy', (Math.sin(ang) * rnd(30, 120) + rnd(160, 320)).toFixed(0) + 'px');
    //     s.style.setProperty('--r', rnd(-60, 60).toFixed(0) + 'deg');
    //     s.style.animationDelay = (0.35 + rnd(0, 0.25)).toFixed(2) + 's';
    //   }
    // }
        const layers = hard ? 3 : 2;                    // hard = more pieces fall
    for (let k = 0; k < layers; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const poly = k === 0
          ? [P[i][0], P[i][1], P[j][1]]
          : [P[i][k], P[i][k + 1], P[j][k + 1], P[j][k]];
        const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
        const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
        const ang = Math.atan2(cy - y, cx - x);
        const s = svgEl('polygon', { class: 'shard', points: toPoints(poly) }, svg);
        s.style.setProperty('--dx', (Math.cos(ang) * rnd(30, 120)).toFixed(0) + 'px');
        s.style.setProperty('--dy', (Math.sin(ang) * rnd(30, 120) + rnd(160, 320)).toFixed(0) + 'px');
        s.style.setProperty('--r', rnd(-60, 60).toFixed(0) + 'deg');
        s.style.animationDelay = (0.35 + rnd(0, 0.25)).toFixed(2) + 's';
      }
    }
    for (let k = 1; k <= 3; k++) {                  // rings
      for (let i = 0; i < n; i++) {
        if (Math.random() > 0.85) continue;
        const j = (i + 1) % n;
        const p = svgEl('path', {
          class: 'ring', pathLength: '1',
          d: `M${P[i][k][0].toFixed(0)} ${P[i][k][1].toFixed(0)}L${P[j][k][0].toFixed(0)} ${P[j][k][1].toFixed(0)}`
        }, svg);
        p.style.animationDelay = (0.1 + k * 0.05).toFixed(2) + 's';
      }
    }
    P.forEach(row => svgEl('path', {                // spokes
      class: 'spoke', pathLength: '1',
      d: 'M' + row.map(p => p[0].toFixed(0) + ' ' + p[1].toFixed(0)).join('L')
    }, svg));

    document.body.appendChild(layer);
    return layer;
  };

  const glassShot = (x, y, target, id) => {
    busy = true;
    const ghost = makeGhost(x, y);
    ghost.style.transform = `translate(${x - 16}px, ${y - 13}px)`;
    ghost.classList.add('strike');

    setTimeout(() => {
      const layer = glassCracks(x, y);
      document.body.classList.add('shake');
      setTimeout(() => document.body.classList.remove('shake'), 350);

      setTimeout(() => {
        history.pushState(null, '', id);
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }, 350);

      setTimeout(() => {
        layer.remove();
        ghost.remove();
        busy = false;
      }, 1600);
    }, 150);
  };

  $$('a[href^="#"]').forEach(a => {
    const id = a.getAttribute('href');
    if (id.length < 2 || a.classList.contains('skip-link')) return;
    const target = document.getElementById(id.slice(1));
    if (!target) return;
    a.addEventListener('click', e => {
      if (!motionOK() || busy || e.button > 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      let x = e.clientX, y = e.clientY;
      if (e.detail === 0 || !x) {                   // keyboard: use the link's center
        const r = a.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
      glassShot(x, y, target, id);
    });
  });
    // GitHub and live-demo buttons: the hammer strikes, the glass breaks, then the link opens
  const externalShot = (x, y, href) => {
    busy = true;
    const ghost = makeGhost(x, y);
    ghost.style.transform = `translate(${x - 16}px, ${y - 13}px)`;
    ghost.classList.add('strike');

    setTimeout(() => {
      const layer = glassCracks(x, y, true);
      document.body.classList.add('shake');
      setTimeout(() => document.body.classList.remove('shake'), 350);

      setTimeout(() => {                            // open while the pieces are falling
        const w = window.open(href, '_blank');
        if (w) w.opener = null;
        else location.assign(href);                 // popup blocked: open in this tab
      }, 700);

      setTimeout(() => {
        layer.remove();
        ghost.remove();
        busy = false;
      }, 1600);
    }, 150);
  };

  $$('a.btn-ram[target="_blank"]').forEach(a => {
    a.addEventListener('click', e => {
      if (!motionOK() || busy || e.button > 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      let x = e.clientX, y = e.clientY;
      if (e.detail === 0 || !x) {                   // keyboard: use the button's center
        const r = a.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
      externalShot(x, y, a.href);
    });
  });
})();
(() => {
  'use strict';
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext && c.getContext('2d');
  if (!ctx || !window.Path2D) return;

  const TAU = Math.PI * 2, ARC = (100 * Math.PI) / 180, SEG = 14, PERIOD = 2.4;
  const K = new Path2D('M19 17V47M31 17L19 34M23.5 29L32 47');
  const R = new Path2D('M37 47V17H43A8 8 0 0 1 43 33H37M44 33L51 47');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const draw = t => {
    const head = (t / PERIOD) * TAU;
    ctx.clearRect(0, 0, 64, 64);

    const g = ctx.createRadialGradient(32, 22, 2, 32, 32, 40);
    g.addColorStop(0, '#1C2736');
    g.addColorStop(1, '#0B0F14');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(32, 32, 31, 0, TAU); ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,176,32,.18)';
    ctx.beginPath(); ctx.arc(32, 32, 27, 0, TAU); ctx.stroke();

    for (let i = SEG - 1; i >= 0; i--) {            // comet tail, fading toward the back
      const end = head - (i * ARC) / SEG;
      ctx.strokeStyle = `rgba(255,176,32,${1 - i / SEG})`;
      ctx.lineCap = i === 0 ? 'round' : 'butt';
      ctx.beginPath(); ctx.arc(32, 32, 27, end - (ARC / SEG) * 1.2, end); ctx.stroke();
    }
    const hx = 32 + 27 * Math.cos(head), hy = 32 + 27 * Math.sin(head);
    ctx.fillStyle = 'rgba(255,176,32,.3)';
    ctx.beginPath(); ctx.arc(hx, hy, 5.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFE2A8';
    ctx.beginPath(); ctx.arc(hx, hy, 3.2, 0, TAU); ctx.fill();

    const p = (Math.sin((t / PERIOD) * TAU - Math.PI / 2) + 1) / 2;   // letters pulse
    ctx.strokeStyle = `rgb(255,${176 + Math.round(41 * p)},${32 + Math.round(106 * p)})`;
    ctx.save();
    ctx.translate(32, 32); ctx.scale(0.78, 0.78); ctx.translate(-35, -32);
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke(K); ctx.stroke(R);
    ctx.restore();
  };

  // One managed icon link, so the browser does not pick a static one instead
  document.querySelectorAll('link[rel~="icon"]').forEach(l => l.remove());
  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/png';
  document.head.appendChild(link);

  const render = t => { draw(t); link.href = c.toDataURL('image/png'); };

  let timer = null;
  const start = () => {
    stop();
    if (reduce.matches || document.hidden) return render(PERIOD * (100 / 360));   // still frame
    const t0 = performance.now();
    timer = setInterval(() => render(((performance.now() - t0) / 1000) % PERIOD), 100);
  };
  const stop = () => { if (timer) { clearInterval(timer); timer = null; } };

  document.addEventListener('visibilitychange', start);
  if (reduce.addEventListener) reduce.addEventListener('change', start);
  start();
})();
(() => {
  'use strict';
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext && c.getContext('2d');
  if (!ctx || !window.Path2D) return;

  const root = document.documentElement;
  const TAU = Math.PI * 2, ARC = (100 * Math.PI) / 180, SEG = 14, PERIOD = 2.4;
  const K = new Path2D('M19 17V47M31 17L19 34M23.5 29L32 47');
  const R = new Path2D('M37 47V17H43A8 8 0 0 1 43 33H37M44 33L51 47');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // Dark mode: amber on night blue. Light mode: black on white.
  const THEMES = {
    dark: {
      bg: ['#1C2736', '#0B0F14'], edge: null,
      track: 'rgba(255,176,32,.18)', tail: '255,176,32',
      glow: 'rgba(255,176,32,.3)', dot: '#FFE2A8',
      from: [255, 176, 32], to: [255, 217, 138]
    },
    light: {
      bg: ['#FFFFFF', '#ECE8DF'], edge: 'rgba(20,24,31,.28)',
      track: 'rgba(20,24,31,.14)', tail: '20,24,31',
      glow: 'rgba(20,24,31,.22)', dot: '#14181F',
      from: [20, 24, 31], to: [78, 86, 100]
    }
  };
  const theme = () => THEMES[root.dataset.theme === 'light' ? 'light' : 'dark'];

  const draw = t => {
    const th = theme();
    const head = (t / PERIOD) * TAU;
    ctx.clearRect(0, 0, 64, 64);

    const g = ctx.createRadialGradient(32, 22, 2, 32, 32, 40);
    g.addColorStop(0, th.bg[0]);
    g.addColorStop(1, th.bg[1]);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(32, 32, 31, 0, TAU); ctx.fill();
    if (th.edge) {
      ctx.lineWidth = 1.5; ctx.strokeStyle = th.edge;
      ctx.beginPath(); ctx.arc(32, 32, 30.2, 0, TAU); ctx.stroke();
    }

    ctx.lineWidth = 4;
    ctx.strokeStyle = th.track;
    ctx.beginPath(); ctx.arc(32, 32, 27, 0, TAU); ctx.stroke();

    for (let i = SEG - 1; i >= 0; i--) {            // comet tail, fading toward the back
      const end = head - (i * ARC) / SEG;
      ctx.strokeStyle = `rgba(${th.tail},${1 - i / SEG})`;
      ctx.lineCap = i === 0 ? 'round' : 'butt';
      ctx.beginPath(); ctx.arc(32, 32, 27, end - (ARC / SEG) * 1.2, end); ctx.stroke();
    }
    const hx = 32 + 27 * Math.cos(head), hy = 32 + 27 * Math.sin(head);
    ctx.fillStyle = th.glow;
    ctx.beginPath(); ctx.arc(hx, hy, 5.2, 0, TAU); ctx.fill();
    ctx.fillStyle = th.dot;
    ctx.beginPath(); ctx.arc(hx, hy, 3.2, 0, TAU); ctx.fill();

    const p = (Math.sin((t / PERIOD) * TAU - Math.PI / 2) + 1) / 2;   // letters pulse
    const [r, gr, b] = th.from.map((v, i) => Math.round(v + (th.to[i] - v) * p));
    ctx.strokeStyle = `rgb(${r},${gr},${b})`;
    ctx.save();
    ctx.translate(32, 32); ctx.scale(0.78, 0.78); ctx.translate(-35, -32);
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke(K); ctx.stroke(R);
    ctx.restore();
  };

  // One managed icon link, so the browser does not pick a static one instead
  document.querySelectorAll('link[rel~="icon"]').forEach(l => l.remove());
  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/png';
  document.head.appendChild(link);

  const STILL = PERIOD * (100 / 360);
  const render = t => { draw(t); link.href = c.toDataURL('image/png'); };

  let timer = null;
  const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
  const start = () => {
    stop();
    if (reduce.matches || document.hidden) return render(STILL);     // still frame
    const t0 = performance.now();
    timer = setInterval(() => render(((performance.now() - t0) / 1000) % PERIOD), 100);
  };

  document.addEventListener('visibilitychange', start);
  if (reduce.addEventListener) reduce.addEventListener('change', start);

  // Re-draw as soon as the site switches between dark and light mode
  new MutationObserver(() => { if (!timer) render(STILL); })
    .observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  start();
})();

/* ======================================================================
   Paste at the very END of features.js (after the last  })();  )
   ====================================================================== */
(() => {
  'use strict';
  const root = document.documentElement;
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  /* ---------- Light / Dark pill ---------- */
  const pill = document.querySelector('.theme-pill');
  if (pill) {
    const btns = [...pill.querySelectorAll('button')];
    const sync = () => {
      const t = root.dataset.theme === 'light' ? 'light' : 'dark';
      btns.forEach(b => {
        const on = b.dataset.mode === t;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      if (metaTheme) metaTheme.content = t === 'light' ? '#F6F4EF' : '#0B0F14';
    };
    btns.forEach(b => b.addEventListener('click', () => {
      const t = b.dataset.mode;
      if (t === root.dataset.theme) return;
      root.classList.add('theme-fade');
      root.dataset.theme = root.dataset.bsTheme = t;
      try { localStorage.setItem('theme', t); } catch (e) {}
      sync();
      setTimeout(() => root.classList.remove('theme-fade'), 400);
    }));
    // Keeps the pill correct when the hammer switches the theme
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    sync();
  }

  /* ---------- Certificates popup ---------- */
  const dlg = document.getElementById('certDialog');
  const openBtn = document.getElementById('certOpen');
  if (dlg && openBtn) {
    openBtn.addEventListener('click', () => {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
      document.body.classList.add('modal-open');
    });
    const close = () => {
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.removeAttribute('open');
      document.body.classList.remove('modal-open');
      openBtn.focus();
    };
    dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });   // click outside
    dlg.addEventListener('close', () => document.body.classList.remove('modal-open')); // Esc key
    dlg.querySelectorAll('img').forEach(img =>
      img.addEventListener('error', () => img.closest('figure').classList.add('no-img')));
  }

  /* ---------- Contact form: opens the visitor's email app ---------- */
  const form = document.getElementById('contactForm');
  const status = document.getElementById('formStatus');
  if (form && status) {
    const TO = 'ramukaranam1104@gmail.com';
    form.addEventListener('submit', e => {
      e.preventDefault();
      const d = new FormData(form);
      const name = String(d.get('name') || '').trim();
      const email = String(d.get('email') || '').trim();
      const msg = String(d.get('message') || '').trim();
      if (!name || !email || !msg) { status.textContent = 'Fill in your name, email and message.'; return; }
      const subject = encodeURIComponent('Portfolio message from ' + name);
      const body = encodeURIComponent(msg + '\n\n' + name + '\n' + email);
      status.textContent = 'Opening your email app. If nothing opens, write to ' + TO + '.';
      location.href = 'mailto:' + TO + '?subject=' + subject + '&body=' + body;
      form.reset();
    });
  }
})();