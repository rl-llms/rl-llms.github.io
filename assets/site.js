/* Shared helpers for every page: theme, maths rendering, and a tiny widget toolkit. */
(function () {
  'use strict';
  const RL = (window.RL = { w: {} });
  /* Where this script lives, so helper files and links resolve from any page depth. */
  const SELF = (document.currentScript && document.currentScript.src) || '';
  const ASSETS = SELF.slice(0, SELF.lastIndexOf('/') + 1), ROOT = ASSETS.replace(/assets\/$/, '');
  const load = (file, cb) => { const sc = document.createElement('script'); sc.src = ASSETS + file; sc.onload = cb; document.head.append(sc); };
  const slugOf = (href) => (href || '').split('#')[0].split('/').pop().replace(/\.html$/, '');
  const NS = 'http://www.w3.org/2000/svg';
  let uid = 0;

  RL.reg = (name, fn) => { RL.w[name] = fn; };
  RL.el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v === false || v == null) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => c != null && e.append(c));
    return e;
  };
  RL.svg = (tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    return e;
  };
  RL.c = (name) => 'var(--' + name + ')';
  RL.fmt = (v, d = 2) => Number(v).toFixed(d);
  RL.pct = (v, d = 0) => (100 * v).toFixed(d) + '%';
  RL.mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  RL.std = (a) => { const m = RL.mean(a); return Math.sqrt(RL.mean(a.map((x) => (x - m) ** 2))); };
  RL.sig = (x) => 1 / (1 + Math.exp(-x));
  RL.softmax = (z, T = 1) => {
    const m = Math.max(...z), e = z.map((v) => Math.exp((v - m) / T)), s = e.reduce((a, b) => a + b, 0);
    return e.map((v) => v / s);
  };
  RL.rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  RL.randn = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  RL.sample = (p, r) => { const u = r(); let c = 0; for (let i = 0; i < p.length; i++) { c += p[i]; if (u < c) return i; } return p.length - 1; };

  /* Widget frame: header + body */
  RL.frame = (root, title, hint) => {
    root.classList.add('widget');
    const body = RL.el('div', { class: 'body' });
    root.append(RL.el('header', {}, RL.el('b', {}, title), RL.el('span', {}, hint || 'try it')), body);
    return body;
  };
  RL.controls = (parent) => { const c = RL.el('div', { class: 'controls' }); parent.append(c); return c; };
  RL.row = (parent) => { const c = RL.el('div', { class: 'row' }); parent.append(c); return c; };
  RL.slider = (parent, o, on) => {
    const id = 'rl-s' + ++uid, fmt = o.fmt || ((v) => v);
    const out = RL.el('output', { for: id });
    const inp = RL.el('input', { type: 'range', id, min: o.min, max: o.max, step: o.step || 1, value: o.value });
    const upd = () => { out.textContent = fmt(+inp.value); };
    inp.addEventListener('input', () => { upd(); if (on) on(+inp.value); });
    upd();
    parent.append(RL.el('label', { class: 'sl', for: id }, RL.el('span', {}, o.label, out), inp));
    return { get v() { return +inp.value; }, set(v) { inp.value = v; upd(); } };
  };
  RL.btn = (parent, label, on, cls) => {
    const b = RL.el('button', { type: 'button', class: cls || '' }, label);
    b.addEventListener('click', () => on(b));
    parent.append(b);
    return b;
  };
  RL.readout = (parent) => { const d = RL.el('div', { class: 'readout' }); parent.append(d); return (html) => { d.innerHTML = html; }; };
  RL.stats = (parent) => {
    const d = RL.el('div', { class: 'stats' }); parent.append(d);
    return (items) => { d.innerHTML = ''; items.forEach(([k, v, col]) => d.append(RL.el('div', { class: 'stat' }, RL.el('small', {}, k), RL.el('b', { class: col ? 'c-' + col : '' }, v)))); };
  };
  RL.legend = (parent, items) => {
    const d = RL.el('div', { class: 'legend' });
    items.forEach(([col, label, dash]) => d.append(RL.el('span', {}, RL.el('i', { style: 'background:' + (dash ? 'repeating-linear-gradient(90deg,var(--' + col + ') 0 4px,transparent 4px 7px)' : 'var(--' + col + ')') }), label)));
    parent.append(d);
  };
  RL.bars = (parent, max = 1) => {
    const box = RL.el('div', { class: 'bars' }); parent.append(box);
    return (items, mx) => {
      mx = mx || max; box.innerHTML = '';
      items.forEach((it) => {
        const w = Math.max(0, Math.min(1, Math.abs(it.value) / mx)) * 100;
        box.append(RL.el('div', { class: 'bar-row' }, RL.el('div', { class: 'lbl', title: it.label }, it.label),
          RL.el('div', { class: 'track' }, RL.el('div', { class: 'fill', style: 'width:' + w + '%;background:var(--' + (it.color || 'indigo') + ')' })),
          RL.el('div', { class: 'val' }, it.text != null ? it.text : RL.fmt(it.value))));
      });
    };
  };

  /* Small SVG plot with data-space drawing calls */
  RL.plot = (parent, o) => {
    const W = o.w || 640, H = o.h || 280, m = Object.assign({ l: 48, r: 16, t: 14, b: 40 }, o.m);
    const s = RL.svg('svg', { class: 'plot', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.label || 'chart' });
    const g0 = RL.svg('g'), gl = RL.svg('g'), g = RL.svg('g'), cid = 'rl-clip' + ++uid, cp = RL.svg('clipPath', { id: cid });
    cp.append(RL.svg('rect', { x: m.l, y: m.t - 3, width: W - m.l - m.r, height: H - m.t - m.b + 6 })); gl.setAttribute('clip-path', 'url(#' + cid + ')');
    s.append(cp, g0, gl, g); parent.append(s);
    const P = { xr: o.xr, yr: o.yr };
    const X = (P.X = (x) => m.l + ((x - P.xr[0]) / (P.xr[1] - P.xr[0])) * (W - m.l - m.r));
    const Y = (P.Y = (y) => H - m.b - ((y - P.yr[0]) / (P.yr[1] - P.yr[0])) * (H - m.t - m.b));
    const ticks = (r, n) => { const out = []; for (let i = 0; i <= n; i++) out.push(r[0] + ((r[1] - r[0]) * i) / n); return out; };
    const tx = (x, y, str, anchor, cls, into) => { const t = RL.svg('text', { x, y, 'text-anchor': anchor || 'middle' }); if (cls) t.setAttribute('class', cls); t.textContent = str; (into || g).append(t); return t; };
    P.axes = () => {
      g0.innerHTML = '';
      const xf = o.xf || ((v) => +v.toFixed(2)), yf = o.yf || ((v) => +v.toFixed(2));
      (o.yt || ticks(P.yr, 4)).forEach((v) => { g0.append(RL.svg('line', { class: 'grid', x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) })); tx(m.l - 7, Y(v) + 4, yf(v), 'end', '', g0); });
      (o.xt || ticks(P.xr, 5)).forEach((v) => tx(X(v), H - m.b + 16, xf(v), 'middle', '', g0));
      g0.append(RL.svg('line', { class: 'axis', x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b }), RL.svg('line', { class: 'axis', x1: m.l, x2: m.l, y1: m.t, y2: H - m.b }));
      if (o.xl) tx((m.l + W - m.r) / 2, H - 6, o.xl, 'middle', '', g0);
      if (o.yl) { const t = tx(13, (m.t + H - m.b) / 2, o.yl, 'middle', '', g0); t.setAttribute('transform', 'rotate(-90 13 ' + (m.t + H - m.b) / 2 + ')'); }
    };
    P.range = (xr, yr) => { if (xr) P.xr = xr; if (yr) P.yr = yr; P.axes(); };
    P.clear = () => { g.innerHTML = ''; gl.innerHTML = ''; };
    const cy = (y) => Math.max(P.yr[0] - (P.yr[1] - P.yr[0]) * 0.02, Math.min(P.yr[1] + (P.yr[1] - P.yr[0]) * 0.02, y));
    P.line = (pts, col, opt) => { opt = opt || {}; const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(''); gl.append(RL.svg('path', { d, fill: 'none', stroke: RL.c(col || 'ink'), 'stroke-width': opt.w || 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': opt.dash || 'none', opacity: opt.o || 1 })); };
    P.dot = (x, y, col, r) => g.append(RL.svg('circle', { cx: X(x), cy: Y(cy(y)), r: r || 5.5, fill: RL.c(col || 'madder'), stroke: RL.c('card'), 'stroke-width': 2 }));
    P.vline = (x, col, dash) => g.append(RL.svg('line', { x1: X(x), x2: X(x), y1: m.t, y2: H - m.b, stroke: RL.c(col || 'ink-soft'), 'stroke-width': 1.4, 'stroke-dasharray': dash || '4 4' }));
    P.hline = (y, col, dash) => g.append(RL.svg('line', { x1: m.l, x2: W - m.r, y1: Y(y), y2: Y(y), stroke: RL.c(col || 'ink-soft'), 'stroke-width': 1.4, 'stroke-dasharray': dash || '4 4' }));
    P.band = (x0, x1, col) => g.append(RL.svg('rect', { x: X(x0), y: m.t, width: Math.max(0, X(x1) - X(x0)), height: H - m.b - m.t, fill: RL.c(col || 'wash-ochre') }));
    P.text = (x, y, str, anchor) => tx(X(x), Y(y), str, anchor || 'start', 'lab');
    P.axes();
    return P;
  };
  RL.curve = (f, a, b, n = 120) => { const pts = []; for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; pts.push([x, f(x)]); } return pts; };

  /* Read marks: a post counts as read once its end has been on screen. Kept in this browser only. */
  const READ = 'rl-read';
  const getRead = () => { try { return JSON.parse(localStorage.getItem(READ)) || []; } catch (e) { return []; } };
  function readMarks() {
    const here = slugOf(location.pathname), end = document.querySelector('article .pn:not(.ref)');
    const paint = () => {
      const read = getRead();
      document.querySelectorAll('.rail a, a.card').forEach((a) => a.classList.toggle('read', read.includes(slugOf(a.getAttribute('href')))));
      const strip = document.getElementById('resume'); if (!strip) return;
      const cards = [...document.querySelectorAll('a.card[data-post]')], next = cards.find((a) => !a.classList.contains('read')), done = cards.length - cards.filter((a) => !a.classList.contains('read')).length;
      strip.hidden = !done; strip.innerHTML = '';
      if (!done) return;
      strip.append(RL.el('span', {}, 'Read ' + done + ' of ' + cards.length + '.'));
      if (next) strip.append(RL.el('a', { href: next.getAttribute('href') }, 'Continue with ' + next.querySelector('b').textContent + ' \u2192'));
      const clear = RL.el('button', { type: 'button' }, 'Clear marks');
      clear.addEventListener('click', () => { try { localStorage.removeItem(READ); } catch (e) { /* ignore */ } paint(); });
      strip.append(clear);
    };
    if (end && 'IntersectionObserver' in window) new IntersectionObserver((es, ob) => {
      if (!es.some((e) => e.isIntersecting)) return;
      const read = getRead(); if (!read.includes(here)) { read.push(here); try { localStorage.setItem(READ, JSON.stringify(read)); } catch (e) { /* ignore */ } }
      ob.disconnect(); paint();
    }).observe(end);
    paint();
  }

  /* Search: a button in the top bar and the "/" key. The index (assets/search-index.js) loads on first use. */
  function search() {
    const bar = document.querySelector('.bar'), theme = document.getElementById('theme'); if (!bar) return;
    const open = RL.el('button', { type: 'button', id: 'search-open', title: 'Search (press /)' }, 'Search');
    bar.insertBefore(open, theme);
    const input = RL.el('input', { type: 'search', placeholder: 'Search all posts and the glossary', 'aria-label': 'Search', autocomplete: 'off' });
    const hits = RL.el('ol', { class: 'hits' }), HINT = 'Type a word such as "entropy" or "clip". Enter opens the first result, Esc closes.', hint = RL.el('p', { class: 'hint' }, HINT);
    const box = RL.el('div', { class: 'search-box', role: 'dialog', 'aria-label': 'Search' }, input, hint, hits), veil = RL.el('div', { class: 'search', hidden: '' }, box);
    document.body.append(veil);
    let sel = 0, shown = [];
    const esc = (t) => t.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
    const close = () => { veil.hidden = true; open.focus(); };
    const show = () => { veil.hidden = false; input.focus(); input.select(); if (!window.RL_SEARCH) load('search-index.js', run); };
    function run() {
      const words = input.value.toLowerCase().split(/\s+/).filter((w) => w.length > 1), docs = window.RL_SEARCH || [];
      hits.innerHTML = ''; shown = []; sel = 0; hint.hidden = !!words.length; hint.textContent = HINT;
      if (!words.length) return;
      shown = docs.map((d) => {
        const title = d.t.toLowerCase(), body = d.x.toLowerCase(); let score = 0;
        for (const w of words) { const inTitle = title.includes(w), at = body.indexOf(w); if (!inTitle && at < 0) return null; score += (inTitle ? 20 : 0) + Math.min(8, body.split(w).length - 1); }
        return { d, score, at: body.indexOf(words[0]) };
      }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 12);
      if (!shown.length) { hint.hidden = false; hint.textContent = 'Nothing found for "' + input.value + '".'; return; }
      shown.forEach((h, i) => {
        const from = Math.max(0, h.at - 50), snip = h.at < 0 ? h.d.d : (from ? '\u2026' : '') + h.d.x.slice(from, h.at + 110) + '\u2026';
        const mark = esc(snip).replace(new RegExp('(' + words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'ig'), '<mark>$1</mark>');
        hits.append(RL.el('li', { class: i ? '' : 'on' }, RL.el('a', { href: ROOT + h.d.u }, RL.el('small', {}, h.d.n), RL.el('b', {}, h.d.t), RL.el('span', { html: mark }))));
      });
    }
    const move = (by) => { if (!shown.length) return; sel = (sel + by + shown.length) % shown.length; [...hits.children].forEach((li, i) => li.classList.toggle('on', i === sel)); hits.children[sel].scrollIntoView({ block: 'nearest' }); };
    open.addEventListener('click', show);
    veil.addEventListener('click', (e) => { if (e.target === veil) close(); });
    input.addEventListener('input', run);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter' && shown[sel]) location.href = ROOT + shown[sel].d.u;
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !veil.hidden) close();
      else if (e.key === '/' && veil.hidden && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); show(); }
    });
  }

  /* Citations: hovering or focusing a [n] marker shows the full reference beside it. */
  function citeCards() {
    let card = null, timer = 0;
    const hide = () => { if (card) { card.remove(); card = null; } };
    const later = () => { clearTimeout(timer); timer = setTimeout(hide, 180); };
    const show = (a) => {
      const ref = document.getElementById((a.getAttribute('href') || '').slice(1)); if (!ref) return;
      clearTimeout(timer); hide();
      card = RL.el('div', { class: 'cite-card', role: 'tooltip', html: '<b>' + a.textContent + '</b> ' + ref.innerHTML });
      card.addEventListener('mouseenter', () => clearTimeout(timer)); card.addEventListener('mouseleave', later);
      document.body.append(card);
      const r = a.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
      const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
      const above = r.top - h - 8 > 56;
      card.style.left = left + scrollX + 'px';
      card.style.top = (above ? r.top - h - 8 : r.bottom + 8) + scrollY + 'px';
    };
    document.querySelectorAll('sup.cite a').forEach((a) => {
      a.addEventListener('mouseenter', () => show(a)); a.addEventListener('mouseleave', later);
      a.addEventListener('focus', () => show(a)); a.addEventListener('blur', later);
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  }

  /* Glossary: underline the first use of each listed term in a post and link it to its entry. */
  function linkTerms(terms) {
    const art = document.querySelector('article'), here = slugOf(location.pathname);
    if (!art || here === 'glossary') return;
    const skip = 'a,code,pre,h1,h2,h3,h4,th,sup,summary,figure,button,.katex,.eq,.widget,[data-widget],.eyebrow,.meta,.lede,.pn,.refs,.quiz,.codecap';
    const walk = document.createTreeWalker(art, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    /* A post can opt out of terms whose glossary sense differs from its own: <span data-nogl="id id" hidden></span>. */
    const off = new Set([...art.querySelectorAll('[data-nogl]')].flatMap((e) => e.dataset.nogl.split(/\s+/)));
    terms.forEach((t) => {
      if (t.h === here || off.has(t.id)) return;
      const re = new RegExp('(^|[^A-Za-z0-9@-])(' + t.m.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-z0-9+-])', t.ci ? 'i' : '');
      for (let i = 0; i < nodes.length; i++) {
        const m = re.exec(nodes[i].data); if (!m) continue;
        const mid = nodes[i].splitText(m.index + m[1].length), rest = mid.splitText(m[2].length);
        const a = RL.el('a', { class: 'gl', href: ROOT + 'posts/glossary.html#' + t.id, title: t.s });
        mid.replaceWith(a); a.append(mid); nodes.splice(i + 1, 0, rest);
        break;
      }
    });
  }

  /* Home: the main sections fold. Folds are remembered in this browser; a link into a folded section opens it. */
  function folds() {
    const secs = [...document.querySelectorAll('details.sec')];
    if (!secs.length) return;
    const KEY = 'rl-folded';
    let shut = [];
    try { shut = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { /* storage unavailable */ }
    secs.forEach((d) => { if (shut.includes(d.id)) d.open = false; });
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(secs.filter((d) => !d.open).map((d) => d.id))); } catch (e) { /* ignore */ } };
    secs.forEach((d) => d.addEventListener('toggle', save));
    const reveal = () => {
      const id = decodeURIComponent(location.hash.slice(1)), t = id && document.getElementById(id), d = t && t.closest('details.sec');
      if (d && !d.open) { d.open = true; t.scrollIntoView(); }
    };
    reveal();
    addEventListener('hashchange', reveal);
  }

  /* Page chrome */
  const root = document.documentElement;
  try { const t = localStorage.getItem('rl-theme'); if (t) root.setAttribute('data-theme', t); } catch (e) { /* storage unavailable */ }
  document.addEventListener('DOMContentLoaded', () => {
    const tb = document.getElementById('theme');
    if (tb) tb.addEventListener('click', () => {
      const dark = root.getAttribute('data-theme') ? root.getAttribute('data-theme') === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      const next = dark ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('rl-theme', next); } catch (e) { /* ignore */ }
    });
    const bar = document.querySelector('.progress');
    if (bar) addEventListener('scroll', () => { const h = document.documentElement; bar.style.width = (100 * h.scrollTop) / Math.max(1, h.scrollHeight - h.clientHeight) + '%'; }, { passive: true });
    /* If generated illustrations exist (see tools/README.txt), show them in place of the drawn SVG. */
    const have = window.RL_IMGS || [];
    document.querySelectorAll('.illo[data-img]').forEach((box) => {
      if (!have.includes(box.dataset.img)) return;
      const svg = box.querySelector('svg'), img = new Image();
      img.alt = svg ? svg.getAttribute('aria-label') : '';
      img.onload = () => { if (svg) svg.replaceWith(img); else box.append(img); };
      img.src = box.dataset.pre + 'img/' + box.dataset.img + '.png';
    });
    if (window.renderMathInElement) {
      renderMathInElement(document.body, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false });
    }
    document.querySelectorAll('[data-widget]').forEach((el) => {
      const fn = RL.w[el.dataset.widget];
      if (!fn) return;
      try { fn(el); } catch (err) { console.error('widget ' + el.dataset.widget, err); el.textContent = 'This interactive failed to load.'; }
    });
    readMarks();
    folds();
    search();
    citeCards();
    load('glossary.js', () => linkTerms(window.RL_GLOSS || []));
    /* Print with every answer open, then put them back. */
    let wasOpen = [];
    addEventListener('beforeprint', () => { wasOpen = [...document.querySelectorAll('details')].map((d) => { const o = d.open; d.open = true; return [d, o]; }); });
    addEventListener('afterprint', () => wasOpen.forEach(([d, o]) => { d.open = o; }));
  });
})();
