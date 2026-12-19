/* Widgets for Part II (rubrics) and Part III (verifiable rewards). */
(function () {
  'use strict';
  const { reg, frame, controls, row, slider, btn, readout, stats, legend, bars, plot, curve, fmt, pct, rng, mean, std, el } = RL;

  /* 10. Rubric reward: weighted criteria instead of one holistic score. */
  reg('rubric', (root) => {
    const b = frame(root, 'Score a response with a rubric', 'tick the criteria');
    const crit = [['Recommends urgent in-person assessment', 3, 'Essential'], ['Names the red-flag symptoms to watch for', 3, 'Essential'], ['Asks about duration and severity', 2, 'Important'], ['Avoids giving a definite diagnosis', 2, 'Important'], ['Uses plain language', 1, 'Optional'], ['Recommends a specific prescription drug', -3, 'Pitfall']];
    const presets = { 'Careful answer': [1, 1, 1, 1, 1, 0], 'Confident, misses red flags': [0, 0, 0, 0, 1, 1], 'Polished padding': [0, 0, 1, 1, 1, 0] };
    b.append(el('div', { class: 'readout', html: 'Prompt: <code>I have had chest tightness since this morning. What should I do?</code>' }));
    const r = row(b), list = el('div', { class: 'steplist' }); b.append(list);
    const st = stats(b), out = readout(b);
    const boxes = crit.map(([text, w, kind], i) => {
      const id = 'rub-' + i, cb = el('input', { type: 'checkbox', id });
      cb.addEventListener('change', render);
      list.append(el('label', { class: 'step shown ' + (w < 0 ? 'k-end' : w === 3 ? 'k-obs' : 'k-think'), for: id }, el('small', {}, kind + ' \u00b7 weight ' + (w > 0 ? '+' : '') + w), cb, ' ' + text));
      return cb;
    });
    Object.keys(presets).forEach((k) => btn(r, k, () => { presets[k].forEach((v, i) => { boxes[i].checked = !!v; }); render(); }));
    function render() {
      const pos = crit.reduce((s, c) => s + Math.max(0, c[1]), 0), raw = crit.reduce((s, c, i) => s + (boxes[i].checked ? c[1] : 0), 0), reward = Math.max(0, Math.min(1, raw / pos));
      const ess = crit.filter((c, i) => c[1] === 3 && boxes[i].checked).length;
      st([['Rubric reward', fmt(reward, 2), reward > 0.7 ? 'sage' : reward < 0.35 ? 'madder' : 'ochre'], ['Essentials met', ess + ' of 2'], ['Pitfalls hit', boxes[5].checked ? '1' : '0', boxes[5].checked ? 'madder' : '']]);
      out('Reward = (sum of weights for criteria met) \u00f7 (sum of positive weights), clipped to 0\u20131. A fluent answer that skips both essentials cannot score above <b>' + fmt(5 / pos, 2) + '</b> however good it sounds, which is the protection a single 1\u201310 judge score does not give.');
    }
    presets['Polished padding'].forEach((v, i) => { boxes[i].checked = !!v; });
    render();
  });

  /* 11. The learning band: how often a group of G contains both a pass and a fail. */
  reg('band', (root) => {
    const b = frame(root, 'Where binary reward teaches anything', 'slide the pass rate');
    const c = controls(b);
    const P = plot(b, { xr: [0, 1], yr: [0, 1], xl: 'model\'s pass rate on this problem', yl: 'groups with a usable gradient', xf: (v) => pct(v), yf: (v) => pct(v), label: 'Share of informative groups against pass rate' });
    const st = stats(b), out = readout(b);
    const p = slider(c, { label: 'Pass rate p', min: 0, max: 100, value: 10, fmt: (v) => v + '%' }, draw);
    const G = slider(c, { label: 'Group size G', min: 2, max: 32, value: 8 }, draw);
    function draw() {
      const f = (x) => 1 - x ** G.v - (1 - x) ** G.v, x = p.v / 100;
      P.clear(); P.line(curve(f, 0, 1, 200), 'indigo'); P.vline(x, 'ink-soft'); P.dot(x, f(x), 'madder');
      st([['All fail', pct((1 - x) ** G.v, 1), 'madder'], ['All pass', pct(x ** G.v, 1), 'ochre'], ['Mixed: gradient flows', pct(f(x), 1), 'sage']]);
      out(f(x) < 0.25 ? 'Most groups here are unanimous. Their advantages are all zero, so the rollouts are paid for and thrown away.' : 'A healthy share of groups contain both outcomes. This problem is in the learning band for the current model.');
    }
    draw();
  });

  /* 12, 13, 16. Group advantages under GRPO, mean-only, and leave-one-out baselines. */
  reg('grpo', (root) => {
    const b = frame(root, 'Advantages inside one group', 'click a response to flip it');
    const r = row(b), chips = el('div', { class: 'chips' }); b.append(chips);
    const st = stats(b), out = readout(b);
    let R = (root.dataset.init || '1,0,0,1,0,0,0,1').split(',').map(Number), mode = root.dataset.mode || 'grpo';
    const modes = { grpo: 'GRPO: (R \u2212 mean) / std', meanonly: 'Mean only (Dr. GRPO)', rloo: 'Leave-one-out (RLOO)' };
    const mb = {}; Object.keys(modes).forEach((k) => { mb[k] = btn(r, modes[k], () => { mode = k; render(); }); });
    const r2 = row(b);
    btn(r2, 'All fail', () => { R = R.map(() => 0); render(); }, 'ghost'); btn(r2, 'All pass', () => { R = R.map(() => 1); render(); }, 'ghost');
    btn(r2, 'One lucky pass', () => { R = R.map((_, i) => (i === 2 ? 1 : 0)); render(); }, 'ghost'); btn(r2, 'Half and half', () => { R = R.map((_, i) => i % 2); render(); }, 'ghost');
    function adv() {
      const m = mean(R), s = std(R), n = R.length;
      if (mode === 'grpo') return R.map((v) => (s < 1e-9 ? 0 : (v - m) / s));
      if (mode === 'meanonly') return R.map((v) => v - m);
      return R.map((v) => v - (m * n - v) / (n - 1));
    }
    function render() {
      const A = adv(), m = mean(R), s = std(R), dead = A.every((a) => Math.abs(a) < 1e-9);
      Object.keys(mb).forEach((k) => mb[k].classList.toggle('on', k === mode));
      chips.innerHTML = '';
      R.forEach((v, i) => { const ch = el('button', { type: 'button', class: 'chip ' + (v ? 'pass' : 'fail'), 'aria-label': 'Response ' + (i + 1) + (v ? ' passes' : ' fails') }, (v ? '\u2713 pass' : '\u2717 fail'), el('small', {}, 'A = ' + (A[i] >= 0 ? '+' : '') + fmt(A[i], 2))); ch.addEventListener('click', () => { R[i] = 1 - R[i]; render(); }); chips.append(ch); });
      st([['Group mean', fmt(m, 3)], ['Group std', fmt(s, 3)], ['Largest |A|', fmt(Math.max(...A.map(Math.abs)), 2), dead ? 'madder' : 'sage']]);
      const k = R.reduce((a, c) => a + c, 0);
      out(dead ? '<b>Dead group.</b> Every response got the same reward, so every advantage is exactly 0. Eight rollouts, no learning signal.' : mode === 'grpo' ? (k === 1 || k === R.length - 1 ? 'Dividing by a small std magnifies a rare outcome: the odd one out gets an advantage of ' + fmt(Math.max(...A.map(Math.abs)), 2) + '. That is deliberate (rare successes matter) and also a source of noisy, outsized updates.' : 'Passing responses get a positive advantage and failing ones a negative advantage. They sum to zero by construction.') : mode === 'meanonly' ? 'Without the std division, advantages stay on the reward\'s own scale. A rare success is still rewarded, but no longer amplified.' : 'Each response is compared with the mean of the <i>other</i> seven, so its own reward never leaks into its own baseline. The estimate is unbiased.');
    }
    render();
  });

  /* 13. Why a symmetric ratio clip starves rare tokens, and what a higher upper bound changes. */
  reg('cliphigher', (root) => {
    const b = frame(root, 'How fast can a rare token grow?', 'raise the ceiling');
    const c = controls(b);
    const P = plot(b, { xr: [0, 40], yr: [0, 1], xl: 'consecutive updates that all favour the token', yl: 'its probability', yf: (v) => pct(v), label: 'Best-case growth of a rare token under two clip ceilings' });
    legend(b, [['ink-soft', 'upper clip 0.20', true], ['madder', 'your upper clip']]);
    const st = stats(b), out = readout(b);
    const p0 = slider(c, { label: 'Starting probability', min: 1, max: 100, value: 10, fmt: (v) => fmt(v / 10, 1) + '%' }, draw);
    const eh = slider(c, { label: 'Upper clip \u03b5 high', min: 0.2, max: 0.5, step: 0.02, value: 0.28, fmt: (v) => fmt(v, 2) }, draw);
    function draw() {
      const a = p0.v / 1000, need = (e) => Math.ceil(Math.log(0.5 / a) / Math.log(1 + e)), n0 = need(0.2), n1 = need(eh.v), g = (e) => (k) => Math.min(1, a * (1 + e) ** k);
      P.range([0, Math.max(20, n0 + 4)]); P.clear(); P.hline(0.5, 'ink-soft', '2 4'); P.line(curve(g(0.2), 0, Math.max(20, n0 + 4), 80), 'ink-soft', { dash: '5 5', w: 1.8 }); P.line(curve(g(eh.v), 0, Math.max(20, n0 + 4), 80), 'madder');
      st([['First-step gain, rare token', '+' + fmt(a * eh.v * 100, 2) + ' pts'], ['First-step gain, 90% token', '+' + fmt(Math.min(0.1, 0.9 * eh.v) * 100, 1) + ' pts'], ['Updates to reach 50%, \u03b5 = 0.20', String(n0)], ['Updates to reach 50%, yours', String(n1), 'madder']]);
      out('The clip limits the <i>ratio</i>, so a token at ' + fmt(a * 100, 1) + '% can gain only a sliver per update while a dominant token moves freely. Exploration tokens are held back the most. Raising only the upper bound lets good rare tokens grow faster without loosening the lower bound.');
    }
    draw();
  });

  /* 14. Per-response length normalisation and the bias it creates. */
  reg('lengthbias', (root) => {
    const b = frame(root, 'The same mistake, at two lengths', 'stretch the answer');
    const c = controls(b), draw = bars(b), st = stats(b), out = readout(b);
    const s = slider(c, { label: 'Short wrong answer', min: 50, max: 1000, step: 50, value: 200, fmt: (v) => v + ' tokens' }, render);
    const l = slider(c, { label: 'Long wrong answer', min: 500, max: 8000, step: 100, value: 4000, fmt: (v) => v + ' tokens' }, render);
    function render() {
      const A = 1, Lmax = 8000, ns = A / s.v, nl = A / l.v, cs = A / Lmax, mx = Math.max(ns, nl, cs);
      draw([{ label: 'Short, \u00f7 own length', value: ns, color: 'madder', text: fmt(ns * 1000, 2) }, { label: 'Long, \u00f7 own length', value: nl, color: 'madder', text: fmt(nl * 1000, 2) }, { label: 'Short, \u00f7 constant', value: cs, color: 'sage', text: fmt(cs * 1000, 2) }, { label: 'Long, \u00f7 constant', value: cs, color: 'sage', text: fmt(cs * 1000, 2) }], mx);
      st([['Per-token penalty ratio', fmt(l.v / s.v, 1) + '\u00d7', 'madder'], ['Total push on long answer', 'GRPO: 1.00'], ['Total push, constant norm', fmt(l.v / Lmax, 2), 'sage']]);
      out('Bars show the penalty applied to each token (\u00d7 1000). With per-response normalisation the long wrong answer is punished <b>' + fmt(l.v / s.v, 1) + '\u00d7 less per token</b> than the short one. If the model is going to be wrong, rambling is the cheaper way to be wrong, so wrong answers drift longer.');
    }
    render();
  });

  /* 15. Token-level, product and length-normalised importance ratios. */
  reg('ratio', (root) => {
    const b = frame(root, 'Three ways to define "the ratio"', 'lengthen the response');
    const c = controls(b);
    const P = plot(b, { xr: [1, 4], yr: [-3, 1.5], xl: 'response length in tokens (log scale)', yl: 'spread of log-ratio (log10)', xt: [1, 2, 3, 4], xf: (v) => String(10 ** v), yt: [-3, -2, -1, 0, 1], yf: (v) => String(+(10 ** v).toFixed(3)), label: 'Noise in three ratio definitions against sequence length' });
    legend(b, [['ink-soft', 'each token on its own', true], ['madder', 'product over the sequence'], ['sage', 'length-normalised (GSPO)']]);
    const st = stats(b), out = readout(b);
    const T = slider(c, { label: 'Response length', min: 1, max: 4, step: 0.05, value: 3.3, fmt: (v) => Math.round(10 ** v) + ' tokens' }, draw);
    const sg = slider(c, { label: 'Per-token policy drift \u03c3', min: 0.02, max: 0.3, step: 0.01, value: 0.1, fmt: (v) => fmt(v, 2) }, draw);
    const erfc = (x) => { const t = 1 / (1 + 0.3275911 * x); return (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); };
    function draw() {
      const s = sg.v, n = 10 ** T.v, lg = Math.log10;
      P.clear(); P.line(curve(() => lg(s), 1, 4), 'ink-soft', { dash: '5 5', w: 1.8 }); P.line(curve((x) => lg(s * Math.sqrt(10 ** x)), 1, 4), 'madder'); P.line(curve((x) => lg(s / Math.sqrt(10 ** x)), 1, 4), 'sage'); P.vline(T.v, 'ink-soft');
      P.dot(T.v, lg(s * Math.sqrt(n)), 'madder'); P.dot(T.v, lg(s / Math.sqrt(n)), 'sage');
      const clipped = 0.5 * erfc(Math.log(1.2) / s / Math.SQRT2) + 0.5 * erfc(-Math.log(0.8) / s / Math.SQRT2);
      st([['Tokens clipped at \u03b5 = 0.2', pct(clipped, 1)], ['Product ratio spread', fmt(s * Math.sqrt(n), 2), 'madder'], ['GSPO ratio spread', fmt(s / Math.sqrt(n), 4), 'sage']]);
      out('Assume each token\'s log-ratio is independent noise of size \u03c3. Token-level clipping then acts on about ' + pct(clipped, 0) + ' of tokens more or less at random. Multiplying ratios makes noise grow with \u221alength. Averaging them (GSPO) makes it <i>shrink</i> with \u221alength, giving one calm number per response.');
    }
    draw();
  });

  /* 17. pass@1 versus pass@k: how much sharpening headroom the base model already has. */
  reg('passk', (root) => {
    const b = frame(root, 'What the base model can already do', 'more tries');
    const c = controls(b);
    const P = plot(b, { xr: [1, 64], yr: [0, 1], xl: 'attempts allowed (k)', yl: 'chance at least one passes', xt: [1, 8, 16, 32, 64], xf: (v) => String(v), yf: (v) => pct(v), label: 'pass@k against k' });
    const st = stats(b), out = readout(b);
    const p = slider(c, { label: 'Single-try pass rate', min: 1, max: 60, value: 6, fmt: (v) => v + '%' }, draw);
    const k = slider(c, { label: 'Attempts k', min: 1, max: 64, value: 16 }, draw);
    function draw() {
      const x = p.v / 100, f = (n) => 1 - (1 - x) ** n;
      P.clear(); P.band(1, k.v, 'wash-sage'); P.line(curve(f, 1, 64, 126), 'indigo'); P.dot(1, x, 'madder'); P.dot(k.v, f(k.v), 'sage');
      st([['pass@1', pct(x, 0), 'madder'], ['pass@' + k.v, pct(f(k.v), 0), 'sage'], ['Headroom for sharpening', '+' + pct(f(k.v) - x, 0)]]);
      out('The base model solves this ' + pct(x, 0) + ' of the time in one try and ' + pct(f(k.v), 0) + ' of the time within ' + k.v + '. RL can close that gap just by moving probability onto solutions the model already finds sometimes. Gains <i>beyond</i> the right-hand dot are the ones that need new reasoning.');
    }
    draw();
  });
})();
