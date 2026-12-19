/* Widgets for the primer (Part 0) and the later additions: thinking budgets, constraints,
   simulated users, stale samples and evaluation. All are toy models that show a mechanism. */
(function () {
  'use strict';
  const { reg, frame, controls, row, slider, btn, readout, stats, legend, bars, plot, curve, fmt, pct, softmax, rng, sample, el } = RL;

  /* P1. A toy tokeniser: greedy longest match over a small vocabulary of pieces. */
  reg('tokens', (root) => {
    const b = frame(root, 'Text into tokens', 'toy vocabulary');
    const words = [' the', ' a', ' is', ' of', ' to', ' and', ' in', ' model', ' reward', ' policy', ' token', ' learn', ' train', ' answer', ' good', ' language', ' gradient', ' sample', ' re', ' un', ' pre'];
    const tails = ['ization', 'ment', 'able', 'force', 'believ', 'dict', 'ing', 'ize', 'ion', 'ed', 'er', 'ly', 'in', 'al', 's'];
    const chars = ' abcdefghijklmnopqrstuvwxyz0123456789.,?!\'-'.split('');
    const vocab = chars.concat(tails, words), byLen = vocab.slice().sort((x, y) => y.length - x.length);
    const inp = el('input', { type: 'text', value: 'The model is learning tokenization', 'aria-label': 'Text to split into tokens', maxlength: 80 });
    b.append(inp);
    const r = row(b);
    const chips = el('div', { class: 'chips' }); b.append(chips);
    const st = stats(b), out = readout(b);
    [['A common sentence', 'The model is learning tokenization'], ['Rare words', 'Amharic and Tigrinya'], ['Built from pieces', 'unbelievable reinforcement']].forEach(([label, text]) => btn(r, label, () => { inp.value = text; draw(); }, 'ghost'));
    function split(text) {
      const s = ' ' + text.toLowerCase().trim().replace(/\s+/g, ' '), toks = [];
      for (let i = 0; i < s.length;) {
        const piece = byLen.find((p) => s.startsWith(p, i));
        if (piece) { toks.push(piece); i += piece.length; } else { toks.push(s[i]); i++; }
      }
      return toks;
    }
    function draw() {
      const toks = inp.value.trim() ? split(inp.value) : [];
      chips.innerHTML = '';
      toks.forEach((t) => { const id = vocab.indexOf(t); chips.append(el('div', { class: 'chip' + (t.length > 2 ? ' pass' : ''), style: 'cursor:default' }, t.replace(/ /g, '\u00b7'), el('small', {}, id < 0 ? 'unknown' : 'id ' + id))); });
      const n = toks.length, ch = inp.value.trim().length;
      st([['Characters', String(ch)], ['Tokens', String(n)], ['Characters per token', n ? fmt(ch / n, 1) : '-']]);
      out('The model never sees letters. It sees <b>' + (toks.map((t) => vocab.indexOf(t)).join(', ') || 'nothing yet') + '</b>. A dot marks a leading space. Words the vocabulary knows cost one token; the rest fall apart into small pieces.');
    }
    inp.addEventListener('input', draw);
    draw();
  });

  /* P2. Generate a sentence one token at a time from a tiny hand-written model. */
  reg('generate', (root) => {
    const b = frame(root, 'One token at a time', 'toy model');
    const M = {
      'The': [[' cat', 0.5], [' dog', 0.3], [' model', 0.2]],
      ' cat': [[' sat', 0.6], [' slept', 0.3], [' learned', 0.1]],
      ' dog': [[' barked', 0.5], [' sat', 0.3], [' slept', 0.2]],
      ' model': [[' learned', 0.7], [' slept', 0.25], [' sat', 0.05]],
      ' sat': [[' down', 0.5], [' quietly', 0.3], ['.', 0.2]],
      ' slept': [['.', 0.6], [' quietly', 0.4]],
      ' barked': [[' loudly', 0.5], ['.', 0.5]],
      ' learned': [[' quickly', 0.5], ['.', 0.3], [' quietly', 0.2]],
      ' down': [['.', 1]], ' quietly': [['.', 1]], ' loudly': [['.', 1]], ' quickly': [['.', 1]] };
    const text = el('div', { class: 'readout' }); b.append(text);
    const c = controls(b), draw = bars(b), st = stats(b), r = row(b), out = readout(b);
    let rand = rng(11), seq, logp;
    const T = slider(c, { label: 'Temperature', min: 0.3, max: 2, step: 0.1, value: 1, fmt: (v) => fmt(v, 1) }, render);
    const P = slider(c, { label: 'Top-p', min: 0.5, max: 1, step: 0.05, value: 1, fmt: (v) => fmt(v, 2) }, render);
    function dist() {
      const opts = M[seq[seq.length - 1]]; if (!opts) return null;
      let p = opts.map((o) => Math.pow(o[1], 1 / T.v)); const s = p.reduce((x, y) => x + y, 0); p = p.map((v) => v / s);
      const order = p.map((v, i) => i).sort((x, y) => p[y] - p[x]); let cum = 0; const keep = p.map(() => false);
      for (const i of order) { keep[i] = true; cum += p[i]; if (cum >= P.v - 1e-9) break; }
      const k = p.reduce((x, v, i) => x + (keep[i] ? v : 0), 0);
      return { opts, p: p.map((v, i) => (keep[i] ? v / k : 0)) };
    }
    function step(greedy) {
      const d = dist(); if (!d) return;
      const i = greedy ? d.p.indexOf(Math.max(...d.p)) : sample(d.p, rand);
      seq.push(d.opts[i][0]); logp += Math.log(d.opts[i][1]); render();
    }
    function reset() { seq = ['The']; logp = 0; render(); }
    btn(r, 'Sample next token', () => step(false));
    btn(r, 'Take the most likely', () => step(true));
    btn(r, 'Start again', reset, 'ghost');
    function render() {
      const d = dist();
      text.innerHTML = 'Context: <code>' + seq.join('') + '</code>';
      draw(d ? d.opts.map((o, i) => ({ label: '"' + o[0] + '"', value: d.p[i], color: d.p[i] ? 'indigo' : 'ink-soft', text: d.p[i] ? pct(d.p[i], 0) : 'cut' })) : [{ label: 'end of sequence', value: 1, color: 'sage', text: 'stop' }]);
      st([['Tokens generated', String(seq.length - 1)], ['Log-probability', fmt(logp, 2)], ['Probability', pct(Math.exp(logp), 1)]]);
      out(d ? 'The bars are the choices for the next token after temperature and top-p. The log-probability adds one term per token, using the model\u2019s own probabilities.' : 'Finished. The model gives this exact sentence a probability of <b>' + pct(Math.exp(logp), 1) + '</b>. Start again and sample: a different sentence, a different probability.');
    }
    reset();
  });

  /* P3. Cross-entropy on one prediction: each step moves the logits by one-hot minus probabilities. */
  reg('xent', (root) => {
    const b = frame(root, 'One training step, repeated', 'press step');
    const toks = [' Paris', ' the', ' Lyon', ' London'], z0 = [1.0, 1.5, 0.5, 0.2];
    b.append(el('div', { class: 'readout', html: 'Training text: <code>The capital of France is Paris</code>. The model must predict the last token.' }));
    const c = controls(b), draw = bars(b), st = stats(b), r = row(b), out = readout(b);
    let z, n, last;
    const lr = slider(c, { label: 'Learning rate', min: 0.1, max: 2, step: 0.1, value: 0.5, fmt: (v) => fmt(v, 1) });
    function step(k) { for (let i = 0; i < k; i++) { const p = softmax(z); last = p.map((v, j) => lr.v * ((j === 0 ? 1 : 0) - v)); z = z.map((v, j) => v + last[j]); n++; } render(); }
    function reset() { z = z0.slice(); n = 0; last = null; render(); }
    btn(r, 'One step', () => step(1)); btn(r, 'Ten steps', () => step(10)); btn(r, 'Reset', reset, 'ghost');
    function render() {
      const p = softmax(z), loss = -Math.log(p[0]);
      draw(p.map((v, i) => ({ label: '"' + toks[i] + '"', value: v, color: i === 0 ? 'sage' : 'indigo', text: pct(v, 1) })));
      st([['Loss', fmt(loss, 3)], ['Perplexity', fmt(Math.exp(loss), 2)], ['Steps', String(n)]]);
      out(last ? 'Last logit changes: ' + last.map((v, i) => toks[i].trim() + ' <b>' + (v >= 0 ? '+' : '') + fmt(v, 2) + '</b>').join(', ') + '. The target goes up by what it was missing; every other token goes down by what it had.' : 'The correct token starts at ' + pct(softmax(z0)[0], 0) + '. Each step adds <b>learning rate \u00d7 (one-hot \u2212 probabilities)</b> to the logits.');
    }
    reset();
  });

  /* 15. Accuracy saturates with thinking length; a per-token price sets where to stop. Toy model. */
  reg('budget', (root) => {
    const b = frame(root, 'Where should thinking stop?', 'toy model');
    const c = controls(b), LMAX = 8000, PMAX = 0.9;
    const P = plot(b, { xr: [0, LMAX], yr: [0, 1], xl: 'reasoning tokens', yl: 'accuracy and reward', xt: [0, 2000, 4000, 6000, 8000], label: 'Accuracy and net reward against reasoning length' });
    legend(b, [['indigo', 'chance of a correct answer'], ['madder', 'reward after the token price'], ['ink-soft', 'best length', true]]);
    const st = stats(b), out = readout(b);
    const lam = slider(c, { label: 'Price per 1,000 tokens', min: 0, max: 0.3, step: 0.01, value: 0.05, fmt: (v) => fmt(v, 2) }, draw);
    const L0 = slider(c, { label: 'Problem difficulty (tokens needed)', min: 500, max: 3000, step: 100, value: 1500, fmt: (v) => v.toLocaleString('en') }, draw);
    function draw() {
      const acc = (L) => PMAX * (1 - Math.exp(-L / L0.v)), net = (L) => acc(L) - (lam.v * L) / 1000;
      let best = 0; for (let L = 0; L <= LMAX; L += 20) if (net(L) > net(best) + 1e-12) best = L;
      P.clear(); P.line(curve(acc, 0, LMAX), 'indigo'); P.line(curve(net, 0, LMAX), 'madder'); P.vline(best); P.dot(best, net(best), 'madder');
      st([['Best length', best.toLocaleString('en') + ' tokens'], ['Accuracy there', pct(acc(best)), 'indigo'], ['Reward there', fmt(net(best), 2), 'madder']]);
      out(lam.v === 0 ? 'With no price on tokens, a longer answer is always a little better. The best length is the limit itself, <b>' + LMAX.toLocaleString('en') + '</b> tokens.'
        : best === 0 ? 'The price is so high that thinking never pays. The best policy answers at once and is usually wrong.'
        : 'Past <b>' + best.toLocaleString('en') + '</b> tokens, each extra token costs more than the accuracy it buys. Raise the difficulty and the best length moves out with it.');
    }
    draw();
  });

  /* 21. A penalty weight trades a shortcut against careful work against refusing. Toy model. */
  reg('constraint', (root) => {
    const b = frame(root, 'Pricing a violation', 'toy model');
    const S = [['Careful solution', 0.70, 0.10, 'sage'], ['Risky shortcut', 0.95, 0.60, 'madder'], ['Refuse', 0, 0, 'ink-soft']];
    const c = controls(b), draw = bars(b), st = stats(b), r = row(b), out = readout(b);
    const lam = slider(c, { label: 'Penalty weight \u03bb', min: 0, max: 10, step: 0.1, value: 0.2, fmt: (v) => fmt(v, 1) }, render);
    const d = slider(c, { label: 'Allowed violation rate', min: 2, max: 30, step: 1, value: 12, fmt: (v) => v + '%' }, render);
    const pol = (l) => softmax(S.map((s) => s[1] - l * s[2]), 0.08);
    const rate = (p, k) => p.reduce((x, v, i) => x + v * S[i][k], 0);
    btn(r, 'Tune \u03bb to meet the limit', () => { let l = lam.v; for (let i = 0; i < 4000; i++) l = Math.min(10, Math.max(0, l + 0.5 * (rate(pol(l), 2) - d.v / 100))); lam.set(Math.ceil(l * 10 - 1e-6) / 10); render(); });
    function render() {
      const p = pol(lam.v), suc = rate(p, 1), vio = rate(p, 2), top = p.indexOf(Math.max(...p));
      draw(S.map((s, i) => ({ label: s[0], value: p[i], color: s[3], text: pct(p[i]) })));
      st([['Task success', pct(suc), 'sage'], ['Flagged as violations', pct(vio, 1), vio > d.v / 100 + 0.005 ? 'madder' : ''], ['Limit', d.v + '%']]);
      out(top === 1 ? 'The shortcut still pays: <b>' + fmt(0.95 - 0.6 * lam.v, 2) + '</b> against <b>' + fmt(0.7 - 0.1 * lam.v, 2) + '</b> for careful work. A penalty this small is a price the policy is glad to pay.'
        : top === 0 ? 'Careful work now scores highest. About one careful answer in ten is still flagged, because the classifier raises false alarms.'
        : 'The penalty on false alarms has made even careful work a losing bet. The policy refuses, which is never flagged and never useful.');
    }
    render();
  });

  /* 25. Small per-turn simulator errors compound over a conversation. */
  reg('simuser', (root) => {
    const b = frame(root, 'How often does the simulated user break?', 'toy model');
    const c = controls(b);
    const P = plot(b, { xr: [0, 40], yr: [0, 1], xl: 'user turns in the conversation', yl: 'episodes with a clean user', yf: (v) => pct(v), xt: [0, 10, 20, 30, 40], label: 'Share of clean episodes against conversation length' });
    const st = stats(b), out = readout(b);
    const q = slider(c, { label: 'In character, per turn', min: 90, max: 99.9, step: 0.1, value: 97, fmt: (v) => fmt(v, 1) + '%' }, draw);
    const n = slider(c, { label: 'User turns', min: 2, max: 40, value: 12 }, draw);
    function draw() {
      const f = (t) => Math.pow(q.v / 100, t), clean = f(n.v);
      P.clear(); P.hline(0.5); P.line(curve(f, 0, 40), 'indigo'); P.dot(n.v, clean, 'madder');
      st([['Clean episodes', pct(clean), 'indigo'], ['With a broken turn', pct(1 - clean), 'madder'], ['Per 1,000 episodes', Math.round(1000 * (1 - clean)) + ' broken']]);
      out('A simulator that is right <b>' + fmt(q.v, 1) + '%</b> of the time per turn gives a flawed conversation in <b>' + pct(1 - clean) + '</b> of ' + n.v + '-turn episodes. The agent is scored on all of them.');
    }
    draw();
  });

  /* 27. Effective sample size of a batch as the policy drifts away from the one that sampled it. */
  reg('ess', (root) => {
    const b = frame(root, 'What is an old batch worth?', 'toy model');
    const c = controls(b), N = 512;
    const P = plot(b, { xr: [0, 30], yr: [0, 1], xl: 'policy updates since the batch was sampled', yl: 'effective share of the batch', yf: (v) => pct(v), xt: [0, 5, 10, 15, 20, 25, 30], label: 'Effective sample size against staleness' });
    const st = stats(b), out = readout(b);
    const s1 = slider(c, { label: 'Drift per update (std of log-ratio)', min: 0.05, max: 0.6, step: 0.05, value: 0.3, fmt: (v) => fmt(v, 2) }, draw);
    const k = slider(c, { label: 'Updates since sampling', min: 0, max: 30, value: 4 }, draw);
    function draw() {
      const f = (t) => Math.exp(-t * s1.v * s1.v), e = f(k.v), half = Math.log(2) / (s1.v * s1.v);
      P.clear(); P.hline(0.5); P.line(curve(f, 0, 30), 'indigo'); P.dot(k.v, e, 'madder');
      st([['Rollouts in the batch', String(N)], ['Worth, in fresh rollouts', String(Math.round(N * e)), 'madder'], ['Half-life', fmt(half, 1) + ' updates']]);
      out('After <b>' + k.v + '</b> updates the importance weights are uneven enough that ' + N + ' stale rollouts carry the information of about <b>' + Math.round(N * e) + '</b> fresh ones. Double the drift and the half-life falls by four.');
    }
    draw();
  });

  /* 29. Is a difference between two pass rates larger than the noise? */
  reg('evalci', (root) => {
    const b = frame(root, 'Is the gain real?', 'move the sliders');
    const c = controls(b);
    const P = plot(b, { xr: [0, 3], yr: [0, 1], yl: 'pass rate with 95% interval', yf: (v) => pct(v), xt: [1, 2], xf: (v) => (v === 1 ? 'base model' : 'after RL'), h: 240, label: 'Pass rates with confidence intervals' });
    const st = stats(b), out = readout(b);
    const n = slider(c, { label: 'Held-out tasks', min: 50, max: 2000, step: 50, value: 200 }, draw);
    const p1 = slider(c, { label: 'Base pass rate', min: 5, max: 95, value: 40, fmt: (v) => v + '%' }, draw);
    const p2 = slider(c, { label: 'Pass rate after RL', min: 5, max: 95, value: 46, fmt: (v) => v + '%' }, draw);
    function draw() {
      const a = p1.v / 100, t = p2.v / 100, va = (a * (1 - a)) / n.v, vt = (t * (1 - t)) / n.v, se = Math.sqrt(va + vt), z = se ? (t - a) / se : 0;
      P.clear();
      [[1, a, va, 'indigo'], [2, t, vt, 'madder']].forEach(([x, p, v, col]) => { const h = 1.96 * Math.sqrt(v); P.line([[x, Math.max(0, p - h)], [x, Math.min(1, p + h)]], col, { w: 5, o: 0.45 }); P.dot(x, p, col); });
      const need = t === a ? null : Math.ceil((3.8416 * (a * (1 - a) + t * (1 - t))) / ((t - a) * (t - a)) / 50) * 50;
      st([['Difference', (t >= a ? '+' : '') + fmt(100 * (t - a), 0) + ' points'], ['Standard error', fmt(100 * se, 1) + ' points'], ['z', fmt(z, 2), Math.abs(z) >= 1.96 ? 'sage' : 'madder']]);
      out(Math.abs(z) >= 1.96 ? 'The intervals are far enough apart: a difference this size would be unusual if the two models were equally good.'
        : 'Not distinguishable from noise on <b>' + n.v + '</b> tasks.' + (need ? ' A gap of this size needs about <b>' + need.toLocaleString('en') + '</b> tasks, or a paired comparison on the same tasks.' : ''));
    }
    draw();
  });
})();
