/* Widgets added after the first 25 posts. Generated from build/llm/*.js and build/extra/*.js: edit those. */
(function () {
'use strict';
const RL = window.RL;
const { reg, frame, controls, row, slider, btn, readout, stats, legend, bars, plot, curve, fmt, pct, softmax, rng, sample, el } = RL;

/* tokenisation */
{
/* L01. Two widgets: byte-pair encoding step by step, and what the same text costs in six languages. */
reg('tokenisation-bpe', (root) => {
  const b = frame(root, 'Byte-pair encoding, one merge at a time', 'toy corpus');
  const CORPORA = [
    ['The four words', 'low low low low low lower lower newest newest newest newest newest newest widest widest widest'],
    ['A short text', 'the cat sat on the mat . the cat ate the rat . the rat sat on the cat . a fat cat sat on a flat mat . the fattest cat ate the fastest rat . the fat rat is faster than the flat cat'],
  ];
  const SEP = '\u0001';
  const tokStyle = 'display:inline-block;border:1.2px solid var(--ink);border-radius:5px;padding:1px 5px;margin:1px;font-family:var(--mono);font-size:.82rem;background:';
  const cmp = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  const mergeSym = (sym, a, c) => { const out = []; for (let i = 0; i < sym.length; i++) { if (sym[i] === a && sym[i + 1] === c) { out.push(a + c); i++; } else out.push(sym[i]); } return out; };

  // Learn every merge once. steps[k] is the state after k merges.
  function train(text) {
    const counts = new Map();
    text.split(/\s+/).filter(Boolean).forEach((w) => counts.set('Ġ' + w, (counts.get('Ġ' + w) || 0) + 1));
    let words = [...counts].map(([w, n]) => ({ sym: [...w], n }));
    const vocab = new Map();
    [...new Set(words.flatMap((w) => w.sym))].sort().forEach((s) => vocab.set(s, vocab.size));
    const steps = [{ words, vocab: vocab.size, merge: null }];
    for (let k = 0; k < 60; k++) {
      const pairs = new Map();
      words.forEach((w) => { for (let i = 0; i + 1 < w.sym.length; i++) { const key = w.sym[i] + SEP + w.sym[i + 1]; pairs.set(key, (pairs.get(key) || 0) + w.n); } });
      let best = null;
      pairs.forEach((n, key) => { const [a, c] = key.split(SEP), rank = [-n, vocab.get(a), vocab.get(c)]; if (!best || cmp(rank, best.rank) < 0) best = { a, c, n, rank }; });
      if (!best || best.n < 2) break;                      // no pair occurs twice any more
      vocab.set(best.a + best.c, vocab.size);
      words = words.map((w) => ({ sym: mergeSym(w.sym, best.a, best.c), n: w.n }));
      steps.push({ words, vocab: vocab.size, merge: best });
    }
    return steps;
  }

  let steps = train(CORPORA[0][1]), which = 0;
  const r = row(b);
  const picks = CORPORA.map(([name, text], i) => btn(r, name, () => { which = i; steps = train(text); k.set(0); draw(); }));
  const c = controls(b);
  const k = slider(c, { label: 'Merges learned: ', min: 0, max: 60, step: 1, value: 3 }, draw), kIn = c.querySelector('input[type=range]');
  const last = el('div', {}); b.append(last);
  const seg = el('div', {}); b.append(seg);
  const P = plot(b, { w: 640, h: 220, xr: [0, 40], yr: [0, 100], xl: 'vocabulary size (base symbols plus merges)', yl: 'tokens in the corpus', label: 'tokens in the corpus against vocabulary size' });
  const st = stats(b);
  b.append(el('p', { class: 'hint' }, 'Type a word the corpus never contained:'));
  const input = el('input', { type: 'text', value: 'lowest', maxlength: 24, 'aria-label': 'a new word to encode' }); b.append(input);
  input.addEventListener('input', draw);
  const out = readout(b);
  const total = (s) => s.words.reduce((t, w) => t + w.sym.length * w.n, 0);

  function draw() {
    picks.forEach((p, i) => p.classList.toggle('on', i === which));
    kIn.max = steps.length - 1;
    const n = Math.min(k.v, steps.length - 1), s = steps[n], nWords = s.words.reduce((t, w) => t + w.n, 0);
    last.innerHTML = '';
    last.append(el('span', { class: 'hint' }, n ? 'Merge ' + n + ': ' : 'No merges yet: every word is spelled symbol by symbol. '));
    if (n) last.append(el('span', { style: tokStyle + 'var(--wash-ochre)' }, s.merge.a), ' + ', el('span', { style: tokStyle + 'var(--wash-ochre)' }, s.merge.c), ' \u2192 ',
      el('span', { style: tokStyle + 'var(--wash-sage)' }, s.merge.a + s.merge.c), el('span', { class: 'hint' }, ' the pair occurred ' + s.merge.n + ' times'));
    seg.innerHTML = '';
    s.words.slice(0, 16).forEach((w) => {
      const g = el('span', { style: 'display:inline-block;margin:2px 14px 2px 0;white-space:nowrap' });
      w.sym.forEach((x) => g.append(el('span', { style: tokStyle + (n && x === s.merge.a + s.merge.c ? 'var(--wash-sage)' : 'var(--wash-indigo)') }, x)));
      g.append(el('small', { style: 'color:var(--ink-soft)' }, ' \u00d7' + w.n));
      seg.append(g);
    });
    const pts = steps.map((x) => [x.vocab, total(x)]);
    const x0 = steps[0].vocab - 1, span = 5 * Math.ceil((steps.length + 1) / 5);       // whole-number ticks
    P.range([x0, x0 + span], [0, Math.ceil(total(steps[0]) / 20) * 20]);
    P.clear(); P.line(pts, 'indigo'); P.dot(s.vocab, total(s), 'madder');
    st([['Vocabulary', String(s.vocab)], ['Tokens in corpus', String(total(s))], ['Tokens per word', fmt(total(s) / nWords, 2)], ['Merges', n + ' of ' + (steps.length - 1)]]);
    let sym = [...('Ġ' + (input.value.trim().toLowerCase().split(/\s+/)[0] || ''))];
    const known = new Set(steps[0].words.flatMap((w) => w.sym));
    steps.slice(1, n + 1).forEach((x) => { sym = mergeSym(sym, x.merge.a, x.merge.c); });
    const missing = sym.filter((x) => x.length === 1 && !known.has(x));
    out('<b>' + (input.value.trim() || '(empty)') + '</b> becomes ' + sym.length + ' token' + (sym.length === 1 ? '' : 's') + ': ' + sym.map((x) => '<code>' + x.replace(/[<&]/g, '') + '</code>').join(' ') + '. ' +
      (missing.length ? 'The corpus never contained <b>' + [...new Set(missing)].join(', ') + '</b>, so a character-level vocabulary built from it has no entry for it. Byte-level BPE avoids this by starting from all 256 byte values. '
        : n === steps.length - 1 ? 'No pair occurs twice any more, so training stops. Every extra merge bought a shorter corpus at the price of one more vocabulary entry. '
          : 'Each merge adds one entry to the vocabulary and removes one token from the corpus for every time the pair occurred. '));
  }
  draw();
});

reg('tokenisation-cost', (root) => {
  const b = frame(root, 'The same content, six token bills', 'measured ratios, one sentence');
  // tokens for Article 1 of the UDHR with SmolLM2's tokeniser (code example 3); English has 30 words
  const LANG = [['English', 32], ['French', 60], ['Afaan Oromoo', 84], ['Somali', 89], ['Amharic', 252], ['Tigrinya', 255]];
  const WINDOWS = [2048, 4096, 8192, 16384, 32768, 131072];
  const c = controls(b);
  const words = slider(c, { label: 'Length of the document, in English words: ', min: 250, max: 20000, step: 250, value: 3000, fmt: (v) => v.toLocaleString('en-GB') }, draw);
  const win = slider(c, { label: 'Context window, in tokens: ', min: 0, max: WINDOWS.length - 1, step: 1, value: 2, fmt: (v) => WINDOWS[v].toLocaleString('en-GB') }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    const W = WINDOWS[win.v], need = LANG.map(([name, t]) => [name, Math.round((words.v / 30) * t)]), mx = Math.max(...need.map((x) => x[1]), W);
    show(need.map(([name, t]) => ({ label: name, value: t, text: t.toLocaleString('en-GB') + (t > W ? ' (too long)' : ''), color: t > W ? 'madder' : 'indigo' })), mx);
    const fit = need.filter((x) => x[1] <= W).length, am = need[4][1], en = need[0][1];
    st([['Window', W.toLocaleString('en-GB') + ' tokens'], ['English', en.toLocaleString('en-GB')], ['Amharic', am.toLocaleString('en-GB')], ['Amharic / English', fmt(am / en, 1) + '\u00d7'], ['Languages that fit', fit + ' of 6']]);
    out('A text of <b>' + words.v.toLocaleString('en-GB') + '</b> English words needs about <b>' + en.toLocaleString('en-GB') + '</b> tokens. The same content in Amharic needs about <b>' + am.toLocaleString('en-GB') + '</b>, ' +
      (am > W && en <= W ? 'so it fits the window in English and overflows it in Amharic. Nothing about the model changed: only the tokeniser\u2019s training text.'
        : am > W ? 'and neither version fits this window.'
          : 'and both fit, but the Amharic version costs ' + fmt(am / en, 1) + ' times as much to read, to generate and to pay for.'));
  }
  draw();
});
}

/* embeddings */
{
/* L02. Two widgets: logits as dot products in a toy 2-D embedding space, and what a vocabulary costs in a real model. */
reg('embeddings-space', (root) => {
  const b = frame(root, 'Logits are dot products with token vectors', 'toy 2-D embedding, hand-placed');
  // toy output vectors (tied, so they are also the input rows); hand-placed, not learned
  const T = [['cat', [2.0, 1.0]], ['dog', [1.8, 1.3]], ['kitten', [2.3, 0.5]], ['sat', [-1.0, 2.0]],
    ['ran', [-1.5, 1.6]], ['the', [0.3, -2.2]], ['a', [-0.4, -1.7]], ['Paris', [-2.2, -0.7]]];
  const c = controls(b);
  const ang = slider(c, { label: 'Direction of the final vector h: ', min: 0, max: 355, step: 5, value: 45, fmt: (v) => v + '°' }, draw);
  const len = slider(c, { label: 'Length of h: ', min: 0.2, max: 3, step: 0.1, value: 1, fmt: (v) => fmt(v, 1) }, draw);
  const P = plot(b, { w: 460, h: 320, xr: [-4, 4], yr: [-2.7, 2.7], xl: 'dimension 1', yl: 'dimension 2',
    xt: [-4, -2, 0, 2, 4], yt: [-2, -1, 0, 1, 2], label: 'eight token vectors and the final vector h in two dimensions' });
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    P.clear();
    const a = (ang.v * Math.PI) / 180, h = [len.v * Math.cos(a), len.v * Math.sin(a)];
    const z = T.map(([, e]) => e[0] * h[0] + e[1] * h[1]);
    const p = softmax(z), top = p.indexOf(Math.max(...p));
    P.line([[0, 0], h], 'madder', { w: 3 });
    T.forEach(([w, e], i) => { P.dot(e[0], e[1], i === top ? 'ochre' : 'indigo', 5); P.text(e[0] + 0.15, e[1] + 0.12, w); });
    P.dot(h[0], h[1], 'madder', 4);
    P.text(h[0] + 0.12, h[1] - 0.3, 'h');
    const order = T.map((_, i) => i).sort((i, j) => p[j] - p[i]);
    show(order.map((i) => ({ label: T[i][0] + '  (logit ' + fmt(z[i], 2) + ')', value: p[i], text: pct(p[i]), color: i === top ? 'ochre' : 'indigo' })));
    const H = -p.reduce((s, q) => s + (q > 0 ? q * Math.log(q) : 0), 0);
    st([['Most likely', T[top][0]], ['Its probability', pct(p[top])], ['Spread (entropy)', fmt(H, 2) + ' of ' + fmt(Math.log(T.length), 2)]]);
    const second = order[1];
    out('Each logit is <b>h · u</b>: the length of h times the length of the token vector times the cosine between them. <b>' + T[top][0] + '</b> wins with ' + pct(p[top]) +
      ', and <b>' + T[second][0] + '</b> follows with ' + pct(p[second]) + '. ' +
      (len.v >= 2.2 ? 'At this length the softmax is sharp: lengthening h scales every logit by the same factor, like lowering the temperature.'
        : len.v <= 0.6 ? 'At this length every logit is small and the distribution is nearly flat, like a high temperature.'
          : 'Tokens whose vectors sit close together, such as cat and dog, always get close logits. Change the length of h to see the softmax sharpen or flatten.'));
  }
  draw();
});

reg('embeddings-share', (root) => {
  const b = frame(root, 'What a vocabulary costs', 'real configurations; compute counts weight multiply-adds only');
  // rest = all weights outside the embedding and output matrices, counted from the configurations
  const M = [
    { name: 'SmolLM2-135M', d: 576, rest: 106203456, V: 49152, tied: true },
    { name: 'Llama 3 8B', d: 4096, rest: 6979588096, V: 128256, tied: false },
  ];
  let mi = 0, tied = M[0].tied;
  const num = (v) => (v >= 1e9 ? fmt(v / 1e9, 2) + ' B' : fmt(v / 1e6, 1) + ' M');
  const r = row(b);
  const mbtn = M.map((m, i) => btn(r, m.name, () => { mi = i; tied = m.tied; voc.set(m.V); draw(); }));
  const tbtn = btn(r, '', () => { tied = !tied; draw(); });
  const c = controls(b);
  const voc = slider(c, { label: 'Vocabulary size V: ', min: 8192, max: 262144, step: 128, value: 49152, fmt: (v) => v.toLocaleString('en-GB') }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    const m = M[mi], V = voc.v, table = V * m.d, outm = tied ? 0 : table, total = m.rest + table + outm;
    mbtn.forEach((x, i) => { x.className = i === mi ? 'on' : ''; });
    tbtn.textContent = tied ? 'Weights: tied' : 'Weights: untied';
    show([
      { label: 'Input embedding', value: table / total, text: num(table) + ' (' + pct(table / total) + ')', color: 'indigo' },
      { label: 'Output matrix', value: outm / total, text: tied ? 'shared' : num(outm) + ' (' + pct(outm / total) + ')', color: 'madder' },
      { label: 'Blocks', value: m.rest / total, text: num(m.rest) + ' (' + pct(m.rest / total) + ')', color: 'sage' },
    ], 1);
    const outCost = V * m.d, share = outCost / (outCost + m.rest);
    st([['Total weights', num(total)], ['Multiply-adds per token, input', '0'], ['Multiply-adds per token, output', num(outCost)], ['Output share of compute', pct(share)]]);
    out(m.name + ' with ' + V.toLocaleString('en-GB') + ' tokens: the input table holds <b>' + pct(table / total) + '</b> of the weights' +
      (tied ? ' and doubles as the output matrix.' : ', and a separate output matrix as much again.') +
      ' Reading a row costs nothing, but scoring every token costs <b>' + pct(share) + '</b> of the multiply-adds of each token, before attention scores are counted.' +
      (V === m.V && tied === m.tied ? ' This is the released configuration.' : ''));
  }
  draw();
});
}

/* attention */
{
/* L03. Attention weights of one query over a toy sentence. The scores are hand-written, not learned. */
reg('attention-weights', (root) => {
  const b = frame(root, 'Who does this token read?', 'toy scores');
  const toks = ['The', 'cat', 'sat', 'on', 'the', 'mat'];
  // S[i][j]: raw query-key dot product when token i reads token j
  const S = [
    [2.0, 0.5, 0.2, 0.1, 0.6, 0.3],
    [1.6, 1.2, 0.3, 0.1, 0.4, 0.5],
    [0.4, 2.6, 1.0, 0.3, 0.2, 0.9],
    [0.2, 0.6, 1.9, 0.8, 0.3, 1.4],
    [0.9, 0.5, 0.3, 1.5, 0.8, 1.8],
    [0.3, 1.1, 1.4, 2.4, 1.7, 1.0],
  ];
  let qi = 2, causal = true;
  b.append(el('p', { class: 'hint' }, 'Pick the token that is reading.'));
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const c = controls(b);
  const scale = slider(c, { label: 'Multiply the scores by ', min: 0.25, max: 6, step: 0.25, value: 1, fmt: (v) => fmt(v, 2) }, draw);
  const r = row(b);
  const maskBtn = btn(r, 'Causal mask: on', () => { causal = !causal; maskBtn.textContent = 'Causal mask: ' + (causal ? 'on' : 'off'); draw(); });
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    chips.innerHTML = '';
    toks.forEach((t, i) => {
      const chip = el('button', { type: 'button', class: 'chip' + (i === qi ? ' pass' : '') }, t);
      chip.addEventListener('click', () => { qi = i; draw(); });
      chips.append(chip);
    });
    const open = toks.map((_, j) => !causal || j <= qi);
    const z = S[qi].map((s, j) => (open[j] ? s * scale.v : -Infinity));
    const w = softmax(z);
    show(toks.map((t, j) => ({ label: t + (j === qi ? ' (itself)' : ''), value: w[j], text: open[j] ? pct(w[j]) : 'masked', color: j === qi ? 'ochre' : 'indigo' })));
    const top = w.indexOf(Math.max(...w)), H = -w.reduce((a, p) => a + (p > 0 ? p * Math.log(p) : 0), 0), nOpen = open.filter(Boolean).length;
    st([['Reading', toks[qi]], ['Positions it may read', String(nOpen)], ['Largest weight', pct(w[top])], ['Spread (entropy)', fmt(H, 2) + ' of ' + fmt(Math.log(nOpen), 2)]]);
    out('<b>' + toks[qi] + '</b> takes ' + pct(w[top]) + ' of its new vector from <b>' + toks[top] + '</b>. ' +
      (scale.v >= 3 ? 'With scores this large the softmax is close to one-hot. This is what unscaled dot products do in a wide model.'
        : scale.v <= 0.5 ? 'With scores this small the weights are nearly equal, and the output is close to a plain average.'
          : 'Raise the multiplier to see the softmax saturate, or lower it to see the weights flatten.'));
  }
  draw();
});
}

/* heads */
{
/* L04. Two widgets: three toy heads reading one sentence, and what key-value heads cost in weights and cache. */
reg('heads-toy', (root) => {
  const b = frame(root, 'Three heads, or one?', 'toy scores');
  const toks = ['The', 'cat', 'sat', 'on', 'the', 'mat', 'because', 'it'];
  // raw scores when "it" reads each token, one row per head (hand-written, not learned)
  const H = [
    { name: 'Head 1: the referent', s: [0.2, 3.2, 0.3, 0.0, 0.2, 1.6, 0.1, 0.4] },
    { name: 'Head 2: the verb', s: [0.0, 0.4, 3.0, 0.5, 0.0, 0.3, 0.6, 0.2] },
    { name: 'Head 3: the previous token', s: [0.0, 0.1, 0.2, 0.3, 0.2, 0.5, 3.4, 0.6] },
  ];
  // one head that wants all three targets has to score each of them highly
  const one = toks.map((_, j) => Math.max(H[0].s[j], H[1].s[j], H[2].s[j]));
  const views = H.map((x) => x.name).concat(['One head doing all three jobs']);
  const targets = [1, 2, 6];
  let pick = 0;
  b.append(el('p', { class: 'hint' }, 'The token "it" is reading the sentence. Choose who does the reading.'));
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    chips.innerHTML = '';
    views.forEach((v, i) => {
      const chip = el('button', { type: 'button', class: 'chip' + (i === pick ? ' pass' : '') }, v);
      chip.addEventListener('click', () => { pick = i; draw(); });
      chips.append(chip);
    });
    const w = softmax(pick < 3 ? H[pick].s : one), top = w.indexOf(Math.max(...w));
    const want = pick < 3 ? [targets[pick]] : targets;
    show(toks.map((t, j) => ({ label: t + (j === 7 ? ' (itself)' : ''), value: w[j], text: pct(w[j]), color: want.includes(j) ? 'ochre' : 'indigo' })));
    const Hn = -w.reduce((a, p) => a + (p > 0 ? p * Math.log(p) : 0), 0);
    st([['Largest weight', pct(w[top]) + ' on ' + toks[top]], ['Weight on cat, sat, because', pct(w[1] + w[2] + w[6])], ['Spread (entropy)', fmt(Hn, 2) + ' of ' + fmt(Math.log(8), 2)]]);
    out(pick < 3
      ? 'This head has one job, so it can put <b>' + pct(w[top]) + '</b> of its weight on <b>' + toks[top] + '</b> and read that token through its own value projection. The other two jobs belong to the other heads.'
      : 'One head has one softmax. To serve three jobs it must score three tokens highly, so no token gets more than <b>' + pct(w[top]) + '</b>, and the three values come back blended into a single vector.');
  }
  draw();
});

reg('heads-kv', (root) => {
  const b = frame(root, 'What key-value heads cost', 'real configurations, 16-bit numbers');
  const M = [
    { name: 'SmolLM2-135M', d: 576, h: 9, dh: 64, L: 30, real: 3 },
    { name: 'Mistral 7B', d: 4096, h: 32, dh: 128, L: 32, real: 8 },
  ];
  let mi = 0, g = 3;
  const size = (bytes) => (bytes >= 1e9 ? fmt(bytes / 1e9, 2) + ' GB' : bytes >= 1e6 ? fmt(bytes / 1e6, 0) + ' MB' : fmt(bytes / 1e3, 0) + ' kB');
  const num = (v) => Math.round(v).toLocaleString('en-GB');
  const r = row(b);
  const mbtn = M.map((m, i) => btn(r, m.name, () => { mi = i; g = m.real; draw(); }));
  b.append(el('p', { class: 'hint' }, 'Key-value heads (the query heads stay as they are):'));
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const c = controls(b);
  const ctx = slider(c, { label: 'Tokens in the context: ', min: 10, max: 17, step: 1, value: 13, fmt: (v) => num(2 ** v) }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    const m = M[mi], n = 2 ** ctx.v;
    mbtn.forEach((x, i) => { x.className = i === mi ? 'on' : ''; });
    chips.innerHTML = '';
    for (let k = 1; k <= m.h; k++) {
      if (m.h % k) continue;
      const chip = el('button', { type: 'button', class: 'chip' + (k === g ? ' pass' : '') }, String(k) + (k === m.real ? ' (as released)' : ''));
      chip.addEventListener('click', () => { g = k; draw(); });
      chips.append(chip);
    }
    const perTok = (k) => 2 * k * m.dh * m.L, bytes = (k) => perTok(k) * n * 2;
    const weights = 2 * m.d * m.h * m.dh + 2 * m.d * g * m.dh;
    show([
      { label: 'Multi-head (' + m.h + ')', value: bytes(m.h), text: size(bytes(m.h)), color: 'ink-soft' },
      { label: 'Chosen (' + g + ')', value: bytes(g), text: size(bytes(g)), color: 'ochre' },
      { label: 'Multi-query (1)', value: bytes(1), text: size(bytes(1)), color: 'indigo' },
    ], bytes(m.h));
    st([['Query heads per key-value head', String(m.h / g)], ['Attention weights per layer', num(weights)],
      ['Cached per token', num(perTok(g)) + ' numbers'], ['Cache for this context', size(bytes(g))]]);
    out(m.name + ' has ' + m.h + ' query heads of size ' + m.dh + ' in ' + m.L + ' layers. With <b>' + g + '</b> key-value head' + (g === 1 ? '' : 's') + ', one conversation of ' + num(n) +
      ' tokens keeps <b>' + size(bytes(g)) + '</b> of keys and values, ' + (g === m.h ? 'the full multi-head amount.' : pct(g / m.h) + ' of the multi-head amount.') +
      (g === m.real ? ' This is the released configuration.' : ''));
  }
  draw();
});
}

/* positions */
{
/* L05. Two widgets: a heat map of sinusoidal encodings, and how an ALiBi head's penalty decides how far it sees. */
reg('positions-sinusoid', (root) => {
  const b = frame(root, 'Sinusoidal encodings as a picture', 'computed from the formula');
  const N = 64, W = 640, L = 46, T = 20, cw = (W - L - 8) / N;
  const num = (v) => Math.round(v).toLocaleString('en-GB');
  const c = controls(b);
  const dS = slider(c, { label: 'Vector size d: ', min: 4, max: 32, step: 4, value: 16 }, draw);
  const bS = slider(c, { label: 'Base: ', min: 1, max: 4, step: 0.5, value: 4, fmt: (v) => num(10 ** v) }, draw);
  const pS = slider(c, { label: 'Position: ', min: 0, max: 39, step: 1, value: 5 }, draw);
  const kS = slider(c, { label: 'Distance k: ', min: 0, max: 24, step: 1, value: 3 }, draw);
  const svg = RL.svg('svg', { class: 'plot', role: 'img', 'aria-label': 'Heat map of sinusoidal position encodings: one column per position, one row per dimension' });
  b.append(svg);
  legend(b, [['indigo', 'positive entry'], ['ochre', 'negative entry'], ['madder', 'the two positions being compared']]);
  const st = stats(b), out = readout(b);
  function draw() {
    const d = dS.v, base = 10 ** bS.v, p = pS.v, k = kS.v, ch = Math.min(14, 224 / d), H = T + d * ch + 24;
    const om = []; for (let i = 0; i < d / 2; i++) om.push(base ** (-2 * i / d));
    const pe = (pos, j) => (j % 2 ? Math.cos(pos * om[(j - 1) / 2]) : Math.sin(pos * om[j / 2]));
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = '';
    const tx = (x, y, s, a) => { const t = RL.svg('text', { x, y, 'text-anchor': a || 'middle' }); t.textContent = s; svg.append(t); };
    for (let j = 0; j < d; j++) {
      for (let pos = 0; pos < N; pos++) {
        const v = pe(pos, j);
        svg.append(RL.svg('rect', { x: (L + pos * cw).toFixed(1), y: (T + j * ch).toFixed(1), width: (cw - 0.6).toFixed(1), height: (ch - 0.6).toFixed(1), fill: RL.c(v >= 0 ? 'indigo' : 'ochre'), 'fill-opacity': (0.06 + 0.9 * Math.abs(v)).toFixed(2) }));
      }
      if (j % 2 === 0 && (d <= 16 || j % 4 === 0)) tx(L - 6, T + (j + 1) * ch + 4, 'pair ' + j / 2, 'end');
    }
    [p, p + k].forEach((q) => svg.append(RL.svg('rect', { x: (L + q * cw - 0.8).toFixed(1), y: T - 2, width: (cw + 1).toFixed(1), height: d * ch + 3, fill: 'none', stroke: RL.c('madder'), 'stroke-width': 2, rx: 2 })));
    for (let pos = 0; pos < N; pos += 8) tx(L + (pos + 0.5) * cw, 12, String(pos));
    tx(L + (N / 2) * cw, H - 6, 'position (columns), dimension (rows): each pair of rows is one clock hand, sin above cos');
    let dot = 0, sum = 0;
    for (let j = 0; j < d; j++) dot += pe(p, j) * pe(p + k, j);
    om.forEach((w) => { sum += Math.cos(k * w); });
    const slow = 2 * Math.PI / om[om.length - 1];
    st([['Fastest pair turns every', '6.28 positions'], ['Slowest pair turns every', num(slow) + ' positions'],
      ['PE[' + p + '] · PE[' + (p + k) + ']', fmt(dot, 3)], ['Predicted from k alone', fmt(sum, 3)]]);
    out('Positions <b>' + p + '</b> and <b>' + (p + k) + '</b> are ' + k + ' apart, and their dot product is <b>' + fmt(dot, 3) + '</b> out of a largest possible ' + d / 2 + '. Move the position slider: the two marked columns change, and the dot product does not. It is fixed by the distance alone.' +
      (slow < N ? ' With this base the slowest pair repeats inside the 64 positions shown, so two far-apart positions can get nearly the same vector.' : ' The top rows flicker from one position to the next. The bottom rows change so slowly that they only tell far-apart regions apart.'));
  }
  draw();
});

reg('positions-alibi', (root) => {
  const b = frame(root, 'How far can an ALiBi head see?', 'toy content scores');
  const N = 2048, slopes = [1, 2, 3, 4, 5, 6, 7, 8].map((h) => 2 ** -h);
  let hi = 2;
  b.append(el('p', { class: 'hint' }, 'One query reads 2,048 earlier tokens. All have the same content score, except one marked key that scores higher. Choose the head by its slope m.'));
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const c = controls(b);
  const dS = slider(c, { label: 'Marked key is this many tokens back: ', min: 0, max: 9, step: 1, value: 6, fmt: (v) => String(2 ** v) }, draw);
  const cS = slider(c, { label: 'Its content score is higher by ', min: 0, max: 12, step: 0.5, value: 4, fmt: (v) => fmt(v, 1) }, draw);
  const P = plot(b, { xr: [0, 9], yr: [0, 1], h: 250, xl: 'distance from the query, in tokens (log scale)', yl: 'weight relative to distance 0', xt: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], xf: (v) => String(2 ** v), label: 'Relative attention weight against distance for each ALiBi head' });
  legend(b, [['indigo', 'chosen head, equal content'], ['ink-soft', 'the other seven heads'], ['madder', 'the marked key']]);
  const st = stats(b), out = readout(b);
  function draw() {
    const m = slopes[hi], D = 2 ** dS.v, bonus = cS.v;
    chips.innerHTML = '';
    slopes.forEach((s, i) => {
      const chip = el('button', { type: 'button', class: 'chip' + (i === hi ? ' pass' : '') }, '1/' + 1 / s);
      chip.addEventListener('click', () => { hi = i; draw(); });
      chips.append(chip);
    });
    P.clear();
    slopes.forEach((s, i) => { if (i !== hi) P.line(curve((x) => Math.exp(-s * 2 ** x), 0, 9), 'ink-soft', { w: 1.2, o: 0.5 }); });
    P.line(curve((x) => Math.exp(-m * 2 ** x), 0, 9), 'indigo');
    const rel = Math.exp(bonus - m * D);
    P.vline(dS.v, 'madder');
    P.dot(dS.v, Math.min(rel, 1), 'madder');
    // softmax over distances 0..N-1, with the marked key raised by its bonus
    let z = 0, near = 0;
    for (let k = 0; k < N; k++) { const e = Math.exp(-m * k); z += e; if (k < 10 / m) near += e; }
    const plain = Math.exp(-m * D), share = rel / (z - plain + rel);
    st([['Bias on the marked key', fmt(-m * D, 2)], ['Its score after the bias', (bonus - m * D >= 0 ? '+' : '') + fmt(bonus - m * D, 2)],
      ['Its share of the attention', pct(share, share < 0.1 ? 1 : 0), share >= 0.5 ? 'sage' : share < 0.05 ? 'madder' : ''], ['Bias reaches −10 at', Math.round(10 / m) + ' tokens']]);
    out('Head with slope <b>1/' + 1 / m + '</b>: a key ' + D + ' tokens back pays a penalty of <b>' + fmt(m * D, 2) + '</b>. ' +
      (bonus - m * D >= 0
        ? 'Its content bonus of ' + fmt(bonus, 1) + ' is larger than the penalty, so it still stands out and takes <b>' + pct(share, share < 0.1 ? 1 : 0) + '</b> of the attention.'
        : 'Its content bonus of ' + fmt(bonus, 1) + ' is smaller than the penalty, so nearer tokens with plain content outscore it. It gets <b>' + pct(share, share < 0.1 ? 1 : 0) + '</b>.') +
      ' Try a flatter head, or move the key closer.');
  }
  draw();
});
}

/* rope */
{
/* L06. Two widgets: a query and a key rotating with position, and the frequency ladder against a window and its repairs. */
reg('rope-rotate', (root) => {
  const b = frame(root, 'Rotate a query and a key by their positions', 'toy vectors, d = 8, toy base 10');
  const d = 8, base = 10, th = [0, 1, 2, 3].map((i) => base ** (-2 * i / d));
  const q = [0.9, 0.3, -0.2, 0.8, 0.6, -0.5, 0.4, 0.7], k = [0.5, 0.7, 0.6, 0.1, -0.3, 0.8, 0.9, 0.2];
  const c = controls(b);
  const mS = slider(c, { label: 'Query position m: ', min: 0, max: 60, step: 1, value: 6 }, draw);
  const oS = slider(c, { label: 'Offset m − n: ', min: 0, max: 30, step: 1, value: 2 }, draw);
  const pS = slider(c, { label: 'Pair shown: ', min: 0, max: 3, step: 1, value: 0 }, draw);
  const W = 640, H = 260, cx = 150, cy = 130, R = 100;
  const svg = RL.svg('svg', { class: 'plot', viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'A circle with the rotated query and key of one pair, and bars with each pair\'s contribution to the score' });
  b.append(svg);
  legend(b, [['indigo', 'query, rotated by m·θᵢ'], ['ochre', 'key, rotated by n·θᵢ']]);
  const st = stats(b), out = readout(b);
  const rot = (v, i, a) => [v[2 * i] * Math.cos(a) - v[2 * i + 1] * Math.sin(a), v[2 * i] * Math.sin(a) + v[2 * i + 1] * Math.cos(a)];
  const tx = (x, y, s, a) => { const t = RL.svg('text', { x, y, 'text-anchor': a || 'middle' }); t.textContent = s; svg.append(t); };
  function draw() {
    const m = mS.v, n = m - oS.v, pi = pS.v;
    svg.innerHTML = '';
    svg.append(RL.svg('circle', { cx, cy, r: R, fill: 'none', stroke: RL.c('ink-soft'), 'stroke-width': 1, 'stroke-dasharray': '3 4' }));
    const parts = [0, 1, 2, 3].map((i) => { const a = rot(q, i, m * th[i]), bb = rot(k, i, n * th[i]); return a[0] * bb[0] + a[1] * bb[1]; });
    const qa = rot(q, pi, m * th[pi]), ka = rot(k, pi, n * th[pi]);
    [[qa, 'indigo'], [ka, 'ochre']].forEach(([v, col]) => {
      svg.append(RL.svg('line', { x1: cx, y1: cy, x2: cx + R * v[0], y2: cy - R * v[1], stroke: RL.c(col), 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
      svg.append(RL.svg('circle', { cx: cx + R * v[0], cy: cy - R * v[1], r: 5, fill: RL.c(col) }));
    });
    tx(cx, 252, 'pair ' + pi + ': turns ' + fmt(th[pi], 3) + ' rad per position');
    // bars: contribution of each pair to the score
    const bx = 330, bw = 280, mid = bx + bw / 2, mx = 1.4;
    tx(mid, 22, 'each pair\'s share of the score');
    svg.append(RL.svg('line', { x1: mid, x2: mid, y1: 34, y2: 214, stroke: RL.c('ink-soft'), 'stroke-width': 1 }));
    parts.forEach((p, i) => {
      const y = 40 + i * 44, w = Math.min(1, Math.abs(p) / mx) * bw / 2;
      svg.append(RL.svg('rect', { x: p >= 0 ? mid : mid - w, y, width: w, height: 28, rx: 3, fill: RL.c(i === pi ? 'indigo' : 'ink-soft'), 'fill-opacity': i === pi ? 0.8 : 0.35 }));
      tx(bx - 8, y + 19, 'pair ' + i, 'end');
      tx(bx + bw + 8, y + 19, fmt(p, 3), 'start');
    });
    const score = parts.reduce((a, x) => a + x, 0);
    tx(mid, 240, 'score = sum of the four = ' + fmt(score, 3));
    const gap = ((oS.v * th[pi]) * 180 / Math.PI) % 360;
    st([['Key position n', String(n)], ['Pair ' + pi + ' angle added to the gap', fmt(gap, 1) + '°'], ['Score q̃·k̃', fmt(score, 3)]]);
    out('Query at <b>' + m + '</b>, key at <b>' + n + '</b>. Move the query position: both arrows turn together and the score stays <b>' + fmt(score, 3) + '</b>, because it depends only on the offset ' + oS.v + '. Change the offset: the fast pair 0 swings round quickly while the slow pair 3 hardly moves.' + (n < 0 ? ' (A negative key position is fine for the arithmetic; a causal model would never look ahead.)' : ''));
  }
  draw();
});

reg('rope-ladder', (root) => {
  const b = frame(root, 'The frequency ladder against the window', 'from the formulas');
  const num = (v) => Math.round(v).toLocaleString('en-GB');
  const short = (v) => (v >= 1e6 ? Math.round(v / 1e6) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : String(Math.round(v)));
  let method = 0;
  const names = ['no repair', 'PI', 'NTK-aware', 'YaRN'];
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const c = controls(b);
  const bS = slider(c, { label: 'Base: ', min: 3, max: 7, step: 0.5, value: 5, fmt: (v) => num(10 ** v) }, draw);
  const dS = slider(c, { label: 'Head size d: ', min: 64, max: 128, step: 64, value: 64 }, draw);
  const lS = slider(c, { label: 'Trained window L: ', min: 11, max: 17, step: 1, value: 13, fmt: (v) => num(2 ** v) }, draw);
  const sS = slider(c, { label: 'Stretch factor s: ', min: 1, max: 32, step: 1, value: 4 }, draw);
  const P = plot(b, { xr: [0, 63], yr: [0, 8], h: 260, xl: 'pair i (fast on the left, slow on the right)', yl: 'positions per turn', xf: (v) => String(Math.round(v)), yt: [0, 2, 4, 6, 8], yf: (v) => short(10 ** v), label: 'Wavelength of each pair, log scale, with the trained and stretched windows' });
  legend(b, [['ink-soft', 'trained ladder'], ['indigo', 'after the repair'], ['madder', 'trained window L', true], ['sage', 'stretched window s·L', true]]);
  const st = stats(b), out = readout(b);
  function draw() {
    chips.innerHTML = '';
    names.forEach((nm, i) => { const ch = el('button', { type: 'button', class: 'chip' + (i === method ? ' pass' : '') }, nm); ch.addEventListener('click', () => { method = i; draw(); }); chips.append(ch); });
    const base = 10 ** bS.v, d = dS.v, L = 2 ** lS.v, s = sS.v, h = d / 2;
    P.range([0, h - 1], [0, 8]);
    const th = [], nw = [];
    for (let i = 0; i < h; i++) {
      const t = base ** (-2 * i / d);
      th.push(t);
      let r = t;
      if (method === 1) r = t / s;
      if (method === 2) r = (base * s ** (d / (d - 2))) ** (-2 * i / d);
      if (method === 3) { const turns = L / (2 * Math.PI / t), g = Math.min(1, Math.max(0, (turns - 1) / 31)); r = (1 - g) * t / s + g * t; }
      nw.push(r);
    }
    const lam = (t) => Math.log10(2 * Math.PI / t);
    P.clear();
    P.line(th.map((t, i) => [i, lam(t)]), 'ink-soft', { w: 2 });
    if (method) P.line(nw.map((t, i) => [i, lam(t)]), 'indigo');
    P.hline(Math.log10(L), 'madder');
    if (s > 1) P.hline(Math.log10(s * L), 'sage');
    const unseen = th.filter((t) => 2 * Math.PI / t > L).length;
    const after = nw.filter((t) => 2 * Math.PI / t > s * L).length;
    const fastLoss = th[0] / nw[0];
    st([['Pairs that never turn once in L', unseen + ' of ' + h], ['Slowest turn', num(2 * Math.PI / th[h - 1])],
      ['Pair 0 slowed by', fmt(fastLoss, 2) + '×', fastLoss > 1.5 ? 'madder' : ''], ['Slowest pair slowed by', fmt(th[h - 1] / nw[h - 1], 2) + '×']]);
    let msg = 'With base ' + num(base) + ' and d = ' + d + ', <b>' + unseen + '</b> of the ' + h + ' pairs never finish a turn inside ' + num(L) + ' tokens. Beyond L those pairs meet angles they never saw in training. ';
    if (method === 0) msg += 'Pick a repair to see how it slows the ladder so that s·L maps back onto seen angles.';
    if (method === 1) msg += 'PI slows every pair by ' + s + '. Pair 0 now turns only ' + fmt(57.3 / s, 1) + '° between neighbours: the model must relearn how to tell adjacent tokens apart.';
    if (method === 2) msg += 'NTK-aware raises the base to ' + num(base * s ** (d / (d - 2))) + '. Pair 0 is untouched and the slowest pair is slowed exactly ' + s + ' times.';
    if (method === 3) msg += 'YaRN leaves pairs that turn more than 32 times in L alone, slows pairs that never finish a turn by ' + s + ', and blends between. ' + after + ' pairs still never finish a turn in s·L, as in training.';
    out(msg);
  }
  draw();
});
}

/* block */
{
/* L07. Two widgets: pre-norm against post-norm through depth (toy), and a parameter calculator for one block. */
reg('block-depth', (root) => {
  const b = frame(root, 'Pre-norm or post-norm, through depth', 'toy model, independent branches');
  const c = controls(b);
  const depth = slider(c, { label: 'Blocks L: ', min: 2, max: 96, step: 2, value: 30 }, draw);
  const sig = slider(c, { label: 'Branch size σ: ', min: 0.1, max: 1, step: 0.05, value: 0.3, fmt: (v) => fmt(v, 2) }, draw);
  const P = plot(b, { w: 640, h: 260, xr: [0, 30], yr: [0, 1], xl: 'block', yl: 'share', yt: [0, 0.25, 0.5, 0.75, 1], yf: (v) => pct(v) });
  legend(b, [['indigo', 'pre-norm: input still in the stream'], ['indigo', 'pre-norm: what block ℓ adds, relative', true],
    ['madder', 'post-norm: input still in the stream'], ['madder', 'post-norm: what block ℓ adds, relative', true]]);
  b.append(el('p', { class: 'hint' }, 'Toy assumption: every branch adds an independent vector of length σ times the length of what it reads.'));
  const st = stats(b), out = readout(b);
  // pre-norm: the stream keeps x0 and gains L independent terms of size s, so |x_l|^2 = 1 + l s^2.
  // post-norm: each step divides by sqrt(1 + s^2), so x0's coefficient decays geometrically.
  const preIn = (l, s) => 1 / Math.sqrt(1 + l * s * s);
  const preAdd = (l, s) => s / Math.sqrt(1 + (l - 1) * s * s);
  const postIn = (l, s) => Math.pow(1 + s * s, -l / 2);
  const postAdd = (l, s) => s / Math.sqrt(1 + s * s);
  function draw() {
    const L = depth.v, s = sig.v;
    P.range([0, L], null); P.clear();
    P.line(curve((l) => preIn(l, s), 0, L), 'indigo');
    P.line(curve((l) => preAdd(Math.max(l, 1), s), 1, L), 'indigo', { dash: '6 5' });
    P.line(curve((l) => postIn(l, s), 0, L), 'madder');
    P.line(curve(() => postAdd(1, s), 1, L), 'madder', { dash: '6 5' });
    st([['Pre-norm: stream length at the top', fmt(Math.sqrt(1 + L * s * s), 2) + ' × input'],
      ['Pre-norm: last block adds', pct(preAdd(L, s))], ['Post-norm: input left at the top', postIn(L, s) < 0.001 ? '< 0.1%' : pct(postIn(L, s))]]);
    out('After ' + L + ' blocks, post-norm has divided the original input by a norm ' + L + ' times, and only <b>' + (postIn(L, s) < 0.001 ? 'under 0.1%' : pct(postIn(L, s))) +
      '</b> of it is left on the identity path: the same factor hits the gradient on its way back. Pre-norm keeps the input whole, but the stream grows to ' + fmt(Math.sqrt(1 + L * s * s), 1) +
      ' times its length, so the last block changes it by only <b>' + pct(preAdd(L, s)) + '</b>. ' +
      (L >= 60 ? 'This is the trade the 2025 Curse of Depth paper is about: deep pre-norm blocks add little.' : 'Raise the number of blocks to see both effects grow.'));
  }
  draw();
});

reg('block-params', (root) => {
  const b = frame(root, 'Build a block', 'weight matrices only, no biases');
  const M = [
    { name: 'SmolLM2-135M', d: 576, kv: 3, dff: 1536, gated: true, L: 30 },
    { name: 'Llama 3 8B', d: 4096, kv: 4, dff: 14336, gated: true, L: 32 },
    { name: '2017 base (decoder half)', d: 512, kv: 1, dff: 2048, gated: false, L: 6 },
  ];
  const KV = [1, 2, 3, 4, 8];        // query heads per key-value head
  let kv = 3, gated = true;
  const num = (v) => (v >= 1e9 ? fmt(v / 1e9, 2) + ' B' : v >= 1e6 ? fmt(v / 1e6, 2) + ' M' : Math.round(v).toLocaleString('en-GB'));
  const r = row(b);
  M.forEach((m) => btn(r, m.name, () => { d.set(m.d); dff.set(m.dff); L.set(m.L); kv = m.kv; gated = m.gated; draw(); }));
  const g = btn(r, '', () => { gated = !gated; draw(); });
  b.append(el('p', { class: 'hint' }, 'Query heads per key-value head (1 is full multi-head attention):'));
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const c = controls(b);
  const d = slider(c, { label: 'Width d: ', min: 256, max: 8192, step: 64, value: 576, fmt: (v) => v.toLocaleString('en-GB') }, draw);
  const dff = slider(c, { label: 'MLP width: ', min: 256, max: 32768, step: 64, value: 1536, fmt: (v) => v.toLocaleString('en-GB') }, draw);
  const L = slider(c, { label: 'Blocks: ', min: 1, max: 128, step: 1, value: 30 }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    g.textContent = gated ? 'MLP: SwiGLU (3 matrices)' : 'MLP: ReLU (2 matrices)';
    chips.innerHTML = '';
    KV.forEach((k) => {
      const chip = el('button', { type: 'button', class: 'chip' + (k === kv ? ' pass' : '') }, String(k));
      chip.addEventListener('click', () => { kv = k; draw(); });
      chips.append(chip);
    });
    const D = d.v, attn = 2 * D * D + 2 * D * (D / kv), mlp = (gated ? 3 : 2) * D * dff.v, norms = 2 * D, blk = attn + mlp + norms;
    show([
      { label: 'Attention', value: attn / blk, text: num(attn) + ' (' + pct(attn / blk) + ')', color: 'ochre' },
      { label: 'MLP', value: mlp / blk, text: num(mlp) + ' (' + pct(mlp / blk) + ')', color: 'sage' },
      { label: 'Norms', value: norms / blk, text: num(norms), color: 'indigo' },
    ], 1);
    const ratio = dff.v / D;
    st([['One block', num(blk)], ['All blocks', num(blk * L.v)], ['MLP width / d', fmt(ratio, 2)], ['MLP weights / d²', fmt(mlp / (D * D), 2)]]);
    const same = Math.abs(mlp / (D * D) - 8) < 0.15;
    out('The MLP is <b>' + pct(mlp / blk) + '</b> of the block. ' + (same ? 'Its weight count is about 8d², the same as a ReLU MLP of width 4d: the 8/3 rule (or 4d without a gate).'
      : 'A ReLU MLP of width 4d would hold 8d²; this one holds ' + fmt(mlp / (D * D), 1) + 'd².') +
      (kv > 1 ? ' Sharing each key-value head among ' + kv + ' query heads shrinks attention, so the MLP\'s share rises.' : ' With full multi-head attention, attention is 4d².'));
  }
  draw();
});
}

/* architectures */
{
/* L08. Who may read whom in each of the three architectures. Structure only: there are no weights here. */
reg('architectures-visibility', (root) => {
  const b = frame(root, 'Which positions can this one read?', 'structure, not weights');
  const toks = ['le', 'chat', 'dort', 'the', 'cat', 'sleeps'], nSrc = 3, n = toks.length;
  const names = { enc: 'Encoder-only', dec: 'Decoder-only', encdec: 'Encoder-decoder' };
  let arch = 'dec', qi = 4;
  const r = row(b), buttons = {};
  Object.keys(names).forEach((k) => { buttons[k] = btn(r, names[k], () => { arch = k; draw(); }); });
  b.append(el('p', { class: 'hint' }, 'Pick the position that is reading. "le chat dort" is the source, "the cat sleeps" is the text being written.'));
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const grid = el('div', {}); b.append(grid);
  const st = stats(b), out = readout(b);
  // what the link from reader i to position j is: '' closed, 'self' same sequence, 'cross' target reading source
  function kind(i, j) {
    if (arch === 'enc') return 'self';
    if (arch === 'dec') return j <= i ? 'self' : '';
    if (i < nSrc) return j < nSrc ? 'self' : '';
    return j < nSrc ? 'cross' : (j <= i ? 'self' : '');
  }
  function draw() {
    Object.keys(buttons).forEach((k) => { buttons[k].className = k === arch ? '' : 'ghost'; });
    chips.innerHTML = '';
    toks.forEach((t, i) => {
      const chip = el('button', { type: 'button', class: 'chip' + (i === qi ? ' pass' : '') }, t, el('small', {}, i < nSrc ? 'source' : 'target'));
      chip.addEventListener('click', () => { qi = i; draw(); });
      chips.append(chip);
    });
    const c = 40, x0 = 92, y0 = 34, W = x0 + n * c + 12, H = y0 + n * c + 10;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="grid of which position reads which" style="display:block;width:100%;max-width:400px;margin:10px auto 4px">';
    let open = 0, mine = [];
    for (let i = 0; i < n; i++) {
      s += '<text x="' + (x0 - 10) + '" y="' + (y0 + i * c + c / 2 + 4) + '" text-anchor="end" font-size="13" fill="var(--ink' + (i === qi ? '' : '-soft') + ')"' + (i === qi ? ' font-weight="700"' : '') + '>' + toks[i] + '</text>';
      s += '<text x="' + (x0 + i * c + c / 2) + '" y="' + (y0 - 10) + '" text-anchor="middle" font-size="12" fill="var(--ink-soft)">' + toks[i] + '</text>';
      for (let j = 0; j < n; j++) {
        const k = kind(i, j), col = k === 'cross' ? 'ochre' : 'indigo', on = i === qi;
        if (k) { open++; if (on) mine.push(j); }
        s += '<rect x="' + (x0 + j * c + 3) + '" y="' + (y0 + i * c + 3) + '" width="' + (c - 6) + '" height="' + (c - 6) + '" rx="5" ' +
          (k ? 'fill="var(--' + (on ? col : 'wash-' + col) + ')" stroke="var(--' + col + ')" stroke-width="' + (on ? 2 : 1) + '"'
            : 'fill="none" stroke="var(--rule)" stroke-dasharray="3 4"') + '/>';
      }
    }
    grid.innerHTML = s + '</svg>';
    const signals = arch === 'enc' ? 'about 1 of 6 (15% masked)' : arch === 'dec' ? '6 of 6' : '3 of 6 (the target)';
    st([['Reading', toks[qi]], ['It may read', mine.length + ' of ' + n], ['Open pairs', open + ' of ' + n * n], ['Positions with a loss', signals]]);
    const list = (js) => js.map((j) => toks[j]).join(', ');
    const src = mine.filter((j) => j < nSrc), tgt = mine.filter((j) => j >= nSrc);
    let msg;
    if (arch === 'enc') msg = '<b>' + toks[qi] + '</b> reads all six positions, including those after it. That is ideal for understanding a finished text. It cannot be used to write one, because the positions after it do not exist yet.';
    else if (arch === 'dec') msg = '<b>' + toks[qi] + '</b> reads ' + list(mine) + (mine.length < n ? ' and nothing after itself. Appending more text will never change its vector, so its keys and values can be cached.' : '. Only the last position sees everything, and its output is the prediction of the next token.');
    else if (qi < nSrc) msg = '<b>' + toks[qi] + '</b> is in the source. The encoder lets it read the whole source (' + list(src) + ') and nothing of the target. The encoder runs once.';
    else msg = '<b>' + toks[qi] + '</b> is in the target. Its self-attention reads the target so far (' + list(tgt) + '). Its cross-attention, in ochre, reads every source position (' + list(src) + ').';
    out(msg);
  }
  draw();
});

/* L08. How many positions an image takes in the sequence. Plain arithmetic: N = (side / patch)^2 / pool^2. */
reg('architectures-patches', (root) => {
  const b = frame(root, 'What an image costs in positions', 'arithmetic');
  const c = controls(b);
  const side = slider(c, { label: 'Image side, pixels: ', min: 224, max: 1344, step: 112, value: 896 }, draw);
  const patch = slider(c, { label: 'Patch side, pixels: ', min: 14, max: 32, step: 2, value: 14 }, draw);
  const pool = slider(c, { label: 'Pooling: merge k × k patch vectors, k = ', min: 1, max: 4, step: 1, value: 4 }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    const per = Math.floor(side.v / patch.v), N = per * per, kept = Math.floor(per / pool.v) ** 2, ctx = 8192;
    show([{ label: 'Patches from the encoder', value: N, text: N.toLocaleString('en-GB'), color: 'indigo' },
      { label: 'Positions in the language model', value: kept, text: kept.toLocaleString('en-GB'), color: 'ochre' },
      { label: 'A page of 500 words, in tokens', value: 667, text: '667', color: 'sage' }], Math.max(N, 667));
    st([['Patches per side', String(per)], ['Numbers per patch', (patch.v * patch.v * 3).toLocaleString('en-GB')], ['Positions per image', kept.toLocaleString('en-GB')], ['Share of an 8,192 context', pct(kept / ctx, 1)]]);
    out('A ' + side.v + ' pixel image cut into ' + patch.v + ' pixel patches gives <b>' + per + ' × ' + per + ' = ' + N.toLocaleString('en-GB') + '</b> patch vectors. ' +
      (pool.v > 1 ? 'Pooling ' + pool.v + ' × ' + pool.v + ' leaves <b>' + kept.toLocaleString('en-GB') + '</b> positions. ' : 'With no pooling, every one becomes a position. ') +
      (kept > 2000 ? 'That is most of a small context window for one image, and attention cost grows with the square of it.'
        : kept <= 300 ? 'That is cheaper than a page of text. The default setting is Gemma 3: 896 pixels, 4 × 4 pooling, 256 positions.'
          : 'Each position costs the decoder as much as a text token.'));
  }
  draw();
});
}

/* scale */
{
/* L09. Two demos: a parameter, memory and compute calculator, and spending a compute budget under the Chinchilla loss formula. */
reg('scale-calculator', (root) => {
  const b = frame(root, 'Parameters, memory and compute', 'presets from the model on disk and the Llama 3 paper');
  const pr = row(b);
  const c = controls(b);
  let tied = true;
  const L = slider(c, { label: 'Blocks L ', min: 2, max: 128, step: 1, value: 30 }, draw);
  const d = slider(c, { label: 'Width d ', min: 256, max: 16384, step: 64, value: 576, fmt: (v) => v.toLocaleString('en') }, draw);
  const fr = slider(c, { label: 'MLP hidden width f ', min: 256, max: 65536, step: 64, value: 1536, fmt: (v) => v.toLocaleString('en') }, draw);
  const kv = slider(c, { label: 'Key-value width d_kv ', min: 64, max: 16384, step: 64, value: 192, fmt: (v) => v.toLocaleString('en') }, draw);
  const V = slider(c, { label: 'Vocabulary V ', min: 8192, max: 262144, step: 1024, value: 49152, fmt: (v) => v.toLocaleString('en') }, draw);
  const n = slider(c, { label: 'Context n (for attention cost) ', min: 128, max: 131072, step: 128, value: 1024, fmt: (v) => v.toLocaleString('en') }, draw);
  const tr = row(b);
  const tieBtn = btn(tr, 'Output matrix: tied', () => { tied = !tied; draw(); }, 'ghost');
  const bar = bars(b, 1);
  const st = stats(b), out = readout(b);
  [['Model on disk (135M)', [30, 576, 1536, 192, 49152, true]],
    ['Llama 3 8B', [32, 4096, 14336, 1024, 128000, false]],
    ['Llama 3 70B', [80, 8192, 28672, 1024, 128000, false]],
    ['Llama 3 405B', [126, 16384, 53248, 1024, 128000, false]]].forEach(([label, p]) => btn(pr, label, () => {
    L.set(p[0]); d.set(p[1]); fr.set(p[2]); kv.set(p[3]); V.set(p[4]); tied = p[5]; draw();
  }, 'ghost'));
  const big = (x) => (x >= 1e12 ? fmt(x / 1e12, 2) + ' T' : x >= 1e9 ? fmt(x / 1e9, 2) + ' B' : x >= 1e6 ? fmt(x / 1e6, 1) + ' M' : Math.round(x).toLocaleString('en'));
  const gb = (x) => (x >= 1e12 ? fmt(x / 1e12, 2) + ' TB' : x >= 1e9 ? fmt(x / 1e9, 1) + ' GB' : fmt(x / 1e6, 0) + ' MB');
  function draw() {
    const Lv = L.v, dv = d.v, f = fr.v, dkv = Math.min(kv.v, dv), Vv = V.v;
    const emb = Vv * dv * (tied ? 1 : 2), attn = Lv * (2 * dv * dv + 2 * dv * dkv), mlp = Lv * 3 * dv * f, norms = Lv * 2 * dv + dv;
    const N = emb + attn + mlp + norms;
    tieBtn.textContent = tied ? 'Output matrix: tied to the embedding' : 'Output matrix: separate';
    bar([{ label: 'embedding' + (tied ? '' : ' + output'), value: emb / N, text: pct(emb / N, 1), color: 'ochre' },
      { label: 'attention', value: attn / N, text: pct(attn / N, 1), color: 'indigo' },
      { label: 'MLP', value: mlp / N, text: pct(mlp / N, 1), color: 'sage' }]);
    const fwd = 2 * N, att = 4 * Lv * n.v * dv;
    st([['Parameters N', big(N)], ['bfloat16 weights', gb(2 * N)], ['AdamW training state', gb(16 * N)], ['Forward FLOPs per token', big(fwd + att)], ['Attention share at n', pct(att / (fwd + att), 1)]]);
    out('This model has <b>' + Math.round(N).toLocaleString('en') + '</b> weights. Serving it in bfloat16 takes <b>' + gb(2 * N) + '</b> before the key-value cache; training it with AdamW in mixed precision takes about <b>' + gb(16 * N) +
      '</b> of weights, gradients and optimiser state. Each token costs about <b>' + big(fwd) + '</b> FLOPs in the weights (2N) plus <b>' + big(att) + '</b> in attention at ' + n.v.toLocaleString('en') + ' tokens of context. Width d/L = ' + fmt(dv / Lv, 1) + '.');
  }
  draw();
});

reg('scale-chinchilla', (root) => {
  const b = frame(root, 'Spending a compute budget', 'loss from the fitted Chinchilla formula; read only the differences');
  const FITS = { hoffmann: { E: 1.69, A: 406.4, B: 410.7, a: 0.34, b: 0.28, name: 'Hoffmann et al. 2022' }, refit: { E: 1.8172, A: 482.01, B: 2085.43, a: 0.3478, b: 0.3658, name: 'replication, 2024' } };
  let fit = 'refit';
  const c = controls(b);
  const C = slider(c, { label: 'Compute C = 10^', min: 19, max: 26, step: 0.1, value: 21.2, fmt: (v) => fmt(v, 1) + ' FLOPs' }, draw);
  const N = slider(c, { label: 'Your model size N = 10^', min: 7, max: 12, step: 0.01, value: 8.13, fmt: (v) => fmt(v, 2) }, draw);
  const r = row(b);
  const fb = [['refit', 'Refitted constants (2024)'], ['hoffmann', 'Original constants (2022)']].map(([k, l]) => btn(r, l, () => { fit = k; draw(); }, 'ghost'));
  const P = plot(b, { h: 250, xr: [7, 12], yr: [1.5, 4.5], xl: 'parameters N (log₁₀) on a fixed budget: D = C / 6N', yl: 'predicted loss', xf: (v) => '10^' + fmt(v, 0), yf: (v) => fmt(v, 1), yt: [1.5, 2, 2.5, 3, 3.5, 4, 4.5], label: 'Predicted loss against model size at fixed compute' });
  legend(b, [['indigo', 'loss along the budget'], ['sage', 'compute-optimal'], ['madder', 'your choice']]);
  const st = stats(b), out = readout(b);
  const big = (x) => (x >= 1e12 ? fmt(x / 1e12, 1) + ' T' : x >= 1e9 ? fmt(x / 1e9, 1) + ' B' : fmt(x / 1e6, 0) + ' M');
  function draw() {
    const F = FITS[fit], c0 = Math.pow(10, C.v);
    const loss = (lg) => { const n = Math.pow(10, lg), dd = c0 / 6 / n; return F.E + F.A / Math.pow(n, F.a) + F.B / Math.pow(dd, F.b); };
    let best = 7, bl = 1e9;
    for (let lg = 7; lg <= 12; lg += 0.005) { const l = loss(lg); if (l < bl) { bl = l; best = lg; } }
    P.clear();
    P.line(curve(loss, 7, 12, 300), 'indigo');
    P.vline(best, 'sage');
    P.hline(F.E, 'ink-soft');
    const mine = loss(N.v), Nm = Math.pow(10, N.v), Dm = c0 / 6 / Nm, Nb = Math.pow(10, best), Db = c0 / 6 / Nb;
    P.dot(N.v, mine, 'madder');
    fb.forEach((x, i) => x.classList.toggle('on', ['refit', 'hoffmann'][i] === fit));
    st([['Optimal N', big(Nb)], ['Optimal D', big(Db)], ['Optimal tokens / parameter', fmt(Db / Nb, 0)], ['Your tokens / parameter', Dm / Nm >= 100 ? Math.round(Dm / Nm).toLocaleString('en') : fmt(Dm / Nm, 1)], ['Your loss − optimal', '+' + fmt(mine - bl, 3)]]);
    out('With ' + F.name + ' constants, a budget of 10^' + fmt(C.v, 1) + ' FLOPs is best spent on <b>' + big(Nb) + '</b> parameters and <b>' + big(Db) + '</b> tokens, ' + fmt(Db / Nb, 0) + ' tokens per parameter. Your model of ' + big(Nm) + ' parameters sees ' + big(Dm) + ' tokens and is predicted <b>' + fmt(mine - bl, 3) + '</b> worse, but costs <b>' + fmt(Nb / Nm, Nb / Nm >= 10 ? 0 : 1) + '×</b> ' + (Nm < Nb ? 'less' : 'more') + ' per generated token. The grey line is E, the loss no model reaches. ' +
      (fit === 'hoffmann' ? 'These constants recommend far more than 20 tokens per parameter, which the paper\'s other two methods do not: this is the inconsistency the replication found.' : 'These constants agree with the paper\'s other methods: about 20 tokens per parameter.'));
  }
  draw();
});
}

/* inference */
{
/* L10. Two widgets: what fits on one GPU (weights against key-value cache), and what one decode step costs. */
reg('inference-memory', (root) => {
  const b = frame(root, 'What fits on one 80 GB GPU', 'real configurations; ignores activations and overheads');
  const M = [
    { name: 'SmolLM2-135M', P: 134515008, L: 30, kv: 3, dh: 64 },
    { name: 'Mistral 7B', P: 7241732096, L: 32, kv: 8, dh: 128 },
  ];
  const GPU = 80e9;
  let mi = 1, wb = 2, cb = 2;
  const size = (x) => (x >= 1e9 ? fmt(x / 1e9, 1) + ' GB' : x >= 1e6 ? fmt(x / 1e6, 0) + ' MB' : fmt(x / 1e3, 0) + ' kB');
  const num = (v) => Math.round(v).toLocaleString('en-GB');
  const r = row(b);
  const mb = M.map((m, i) => btn(r, m.name, () => { mi = i; draw(); }));
  const r2 = row(b);
  const wbtn = [[2, 'weights 16-bit'], [1, 'weights 8-bit'], [0.5625, 'weights 4-bit']].map(([v, t]) => btn(r2, t, () => { wb = v; draw(); }));
  const cbtn = [[2, 'cache 16-bit'], [1, 'cache 8-bit']].map(([v, t]) => btn(r2, t, () => { cb = v; draw(); }));
  const c = controls(b);
  const ctx = slider(c, { label: 'Tokens per sequence: ', min: 9, max: 15, step: 1, value: 13, fmt: (v) => num(2 ** v) }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    const m = M[mi], n = 2 ** ctx.v;
    mb.forEach((x, i) => { x.className = i === mi ? 'on' : ''; });
    wbtn.forEach((x, i) => { x.className = [2, 1, 0.5625][i] === wb ? 'on' : ''; });
    cbtn.forEach((x, i) => { x.className = [2, 1][i] === cb ? 'on' : ''; });
    const W = m.P * wb, perTok = 2 * m.L * m.kv * m.dh, seq = perTok * n * cb;
    const fit = Math.max(0, Math.floor((GPU - W) / seq));
    show([
      { label: 'Weights', value: W, text: size(W), color: 'indigo' },
      { label: 'Cache, 1 sequence', value: seq, text: size(seq), color: 'ochre' },
      { label: 'Cache, ' + num(fit) + ' sequences', value: fit * seq, text: size(fit * seq), color: 'sage' },
    ], GPU);
    st([['Cached numbers per token', num(perTok)], ['Cache bytes per token', size(perTok * cb)], ['Sequences that fit', num(fit)]]);
    out(m.name + ' with ' + num(n) + '-token sequences: the weights take <b>' + size(W) + '</b>, and each sequence adds <b>' + size(seq) +
      '</b> of keys and values. About <b>' + num(fit) + '</b> sequences fit in what is left. ' +
      (seq > W ? 'One sequence\'s cache is now larger than the whole model.' : 'Halving the cache precision would fit about twice as many.'));
  }
  draw();
});

reg('inference-step', (root) => {
  const b = frame(root, 'What one decode step costs', 'Mistral 7B, 16-bit, on an H100: ideal lower bounds');
  const P = 7241732096, L = 32, h = 32, kv = 8, dh = 128, BW = 3.35e12, F = 990e12, GPU = 80e9;
  const Wb = 2 * P, cacheTok = 2 * L * kv * dh * 2; // bytes of weights; bytes of cache per token
  let cache = true;
  const num = (v) => Math.round(v).toLocaleString('en-GB');
  const ms = (t) => (t >= 1 ? fmt(t, 2) + ' s' : t * 1e3 >= 0.1 ? fmt(t * 1e3, 1) + ' ms' : fmt(t * 1e6, 0) + ' µs');
  const r = row(b);
  const on = btn(r, 'with cache', () => { cache = true; draw(); });
  const off = btn(r, 'without cache', () => { cache = false; draw(); });
  const c = controls(b);
  const bs = slider(c, { label: 'Sequences in the batch: ', min: 0, max: 8, step: 1, value: 0, fmt: (v) => num(2 ** v) }, draw);
  const ctx = slider(c, { label: 'Tokens already in each sequence: ', min: 9, max: 15, step: 1, value: 12, fmt: (v) => num(2 ** v) }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    const B = 2 ** bs.v, n = 2 ** ctx.v;
    on.className = cache ? 'on' : ''; off.className = cache ? '' : 'on';
    let bytesW = Wb, bytesC, flops;
    if (cache) {
      bytesC = B * n * cacheTok;
      flops = B * (2 * P + 4 * L * h * dh * n); // weights once per token, plus q·k and weights·v over n cached positions
    } else {
      bytesC = 0;
      flops = B * (2 * P * n + 2 * L * h * dh * n * n); // the whole sequence again, with causal attention over it
    }
    const tW = bytesW / BW, tC = bytesC / BW, tF = flops / F, step = Math.max(tW + tC, tF);
    const mem = Wb + B * n * cacheTok;
    show([
      { label: 'Read weights', value: tW, text: ms(tW), color: 'indigo' },
      { label: 'Read cache', value: tC, text: ms(tC), color: 'ochre' },
      { label: 'Arithmetic', value: tF, text: ms(tF), color: 'madder' },
    ], Math.max(tW + tC, tF));
    const bound = tF > tW + tC ? 'compute' : 'memory';
    st([['Time per step', ms(step)], ['Tokens/s per sequence', num(1 / step)], ['Tokens/s in total', num(B / step)], ['Limited by', bound]]);
    const fits = mem <= GPU;
    out((cache
      ? (B === 1 ? 'Each step reads all the weights and the cache to make one token. ' : 'Each step reads the weights once for all <b>' + B + '</b> sequences, and every sequence\'s own cache. ')
      : 'Without a cache every step re-processes all ' + num(n) + ' tokens of every sequence, so arithmetic explodes. ') +
      'The step is <b>' + bound + '-bound</b>: ' + ms(step) + ' per token, ' + num(B / step) + ' tokens per second in total.' +
      (cache && !fits ? ' <b>But the caches need ' + fmt(mem / 1e9, 0) + ' GB: this does not fit in 80 GB.</b>' : ''));
  }
  draw();
});
}

/* long-context */
{
/* L11. Two widgets: what a longer context costs for real model shapes, and a toy curve of recall against the depth of the answer. */
reg('long-context-cost', (root) => {
  const b = frame(root, 'What a longer context costs', 'computed from published model shapes, 16-bit cache');
  const models = [
    { name: 'SmolLM2-135M', L: 30, kv: 3, hd: 64, w: 576, P: 134.5e6 },
    { name: 'Llama 3 8B', L: 32, kv: 8, hd: 128, w: 4096, P: 8.0e9 },
    { name: 'Llama 3 405B', L: 126, kv: 8, hd: 128, w: 16384, P: 405e9 },
  ];
  let mi = 1, local = false;
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const c = controls(b);
  const nS = slider(c, { label: 'Context length n: ', min: 10, max: 20, step: 0.5, value: 17, fmt: (v) => Math.round(2 ** v).toLocaleString('en-GB') }, draw);
  const P = plot(b, { xr: [10, 20], yr: [0, 1], h: 240, xl: 'context length (tokens, log scale)', yl: 'attention share', xt: [10, 12, 14, 16, 18, 20], xf: (v) => { const n = 2 ** v; return n >= 1e6 ? '1M' : Math.round(n / 1024) + 'k'; }, yf: (v) => Math.round(v * 100) + '%', label: 'Share of each new token\'s compute spent on attention, against context length' });
  legend(b, [['indigo', 'every layer global'], ['sage', '5 local layers (window 1,024) per global layer']]);
  const st = stats(b), out = readout(b);
  const gib = (x) => (x >= 1024 ** 3 ? fmt(x / 1024 ** 3, 1) + ' GiB' : fmt(x / 1024 ** 2, 0) + ' MiB');
  function draw() {
    chips.innerHTML = '';
    models.forEach((m, i) => { const ch = el('button', { type: 'button', class: 'chip' + (i === mi ? ' pass' : '') }, m.name); ch.addEventListener('click', () => { mi = i; draw(); }); chips.append(ch); });
    const lc = el('button', { type: 'button', class: 'chip' + (local ? ' pass' : '') }, local ? 'local layers: on' : 'local layers: off');
    lc.addEventListener('click', () => { local = !local; draw(); }); chips.append(lc);
    const m = models[mi], n = 2 ** nS.v;
    // keys read per new token, summed over layers: global layers read n, local layers read min(n, 1024)
    const reach = (n, loc) => (loc ? (m.L / 6) * n + (5 * m.L / 6) * Math.min(n, 1024) : m.L * n);
    const share = (n, loc) => { const a = 4 * m.w * reach(n, loc); return a / (a + 2 * m.P); };
    P.clear();
    P.line(curve((x) => share(2 ** x, false), 10, 20), 'indigo');
    P.line(curve((x) => share(2 ** x, true), 10, 20), 'sage', { dash: '6 4' });
    P.vline(nS.v, 'madder');
    P.dot(nS.v, share(n, local), local ? 'sage' : 'indigo');
    const kvBytes = 2 * m.kv * m.hd * 2 * reach(n, local);
    const weights = m.P * 2;
    const half = 2 * m.P / (4 * m.w * m.L);
    st([['KV cache for one sequence', gib(kvBytes)], ['Weights in 16-bit', gib(weights)],
      ['Attention share, next token', pct(share(n, local), 0)], ['Half-way point, all global', Math.round(half).toLocaleString('en-GB') + ' tokens']]);
    out(m.name + ' at <b>' + Math.round(n).toLocaleString('en-GB') + '</b> tokens: the cache for one sequence is <b>' + gib(kvBytes) + '</b>, ' + (kvBytes > weights ? 'more than' : fmt(100 * kvBytes / weights, 0) + '% of') + ' the weights, and attention takes <b>' + pct(share(n, local), 0) + '</b> of each new token\'s compute. ' +
      (local ? 'With five of every six layers looking only 1,024 tokens back, both fall sharply; the global layers still grow with n.' : 'Turn on local layers to see what a Gemma 3 style 5:1 mix saves (an illustration: the real Llama 3 uses global attention in every layer).'));
  }
  draw();
});

reg('long-context-recall', (root) => {
  const b = frame(root, 'Where is the answer, and is it found?', 'toy curve: shape after the lost-in-the-middle finding, numbers made up');
  const c = controls(b);
  const nS = slider(c, { label: 'Context length: ', min: 0, max: 7, step: 1, value: 4, fmt: (v) => ['1k', '2k', '4k', '8k', '16k', '32k', '64k', '128k'][v] }, draw);
  const dS = slider(c, { label: 'Distractors and paraphrase (0 = literal match): ', min: 0, max: 1, step: 0.05, value: 0.4, fmt: (v) => fmt(v, 2) }, draw);
  const P = plot(b, { xr: [0, 1], yr: [0, 1], h: 240, xl: 'depth of the answer in the context (0 = start, 1 = end)', yl: 'recall', xf: (v) => pct(v), yf: (v) => pct(v), label: 'Toy recall against the depth of the answer' });
  legend(b, [['indigo', 'recall at the chosen length'], ['ink-soft', 'at 1k tokens']]);
  const st = stats(b), out = readout(b);
  // toy model: a middle dip that deepens with log length and with difficulty; the end is read best
  const recall = (x, k, h) => {
    const m = Math.min(0.85, (0.04 + 0.5 * h) * (k + 1) / 4);
    const dip = Math.pow(Math.sin(Math.PI * x), 0.8);
    return Math.max(0.02, 1 - 0.05 * h - m * (0.75 * dip + 0.25 * (1 - x)));
  };
  function draw() {
    const k = nS.v, h = dS.v;
    P.clear();
    P.line(curve((x) => recall(x, 0, h), 0, 1), 'ink-soft', { w: 1.6, dash: '5 4' });
    P.line(curve((x) => recall(x, k, h), 0, 1), 'indigo');
    let lo = 1, at = 0, avg = 0;
    for (let i = 0; i <= 100; i++) { const r = recall(i / 100, k, h); avg += r / 101; if (r < lo) { lo = r; at = i / 100; } }
    P.dot(at, lo, 'madder');
    st([['At the start', pct(recall(0, k, h))], ['Worst depth', pct(at) + ': ' + pct(lo), lo < 0.5 ? 'madder' : ''], ['At the end', pct(recall(1, k, h))], ['Average over depths', pct(avg)]]);
    const LBL = ['1k', '2k', '4k', '8k', '16k', '32k', '64k', '128k'];
    out('At ' + LBL[k] + ' tokens this toy model finds the answer ' + pct(recall(1, k, h)) + ' of the time when it is at the end, and ' + pct(lo) + ' when it sits ' + pct(at) + ' of the way in. ' +
      (h < 0.1 ? 'With a literal match and no distractors the dip is shallow: this is the needle-in-a-haystack setting most models pass.' : 'Raise the difficulty or the length and the middle sinks first. Real curves differ by model and task: measure yours.'));
  }
  draw();
});
}

/* pretraining */
{
/* L12. Two demos: the learning-rate schedule of a pretraining run, and what a loss value means. */
reg('pretraining-schedule', (root) => {
  const b = frame(root, 'Learning-rate schedule explorer', 'presets are published recipes');
  const SHAPES = [['cosine', 'Cosine decay'], ['linear', 'Linear decay'], ['hold', 'Hold, then decay'], ['rsqrt', 'Inverse square root']];
  let shape = 'cosine', tail = 0.1, zoom = false;
  b.append(el('p', { class: 'hint' }, 'Start from a published recipe, then change it.'));
  const pr = row(b);
  const c = controls(b);
  const peak = slider(c, { label: 'Peak rate ', min: 0.5, max: 10, step: 0.5, value: 3, fmt: (v) => fmt(v, 1) + ' \u00d7 10\u207b\u2074' }, draw);
  const total = slider(c, { label: 'Total steps ', min: 50, max: 6000, step: 50, value: 250, fmt: (v) => (v * 1000).toLocaleString('en') }, draw);
  const warm = slider(c, { label: 'Warm-up steps ', min: 0, max: 20000, step: 500, value: 2000, fmt: (v) => v.toLocaleString('en') }, draw);
  const floor = slider(c, { label: 'Final rate, share of peak ', min: 0, max: 100, step: 5, value: 10, fmt: (v) => v + '%' }, draw);
  const sr = row(b);
  const shapeBtns = SHAPES.map(([k, label]) => btn(sr, label, () => { shape = k; draw(); }, 'ghost'));
  const zoomBtn = btn(sr, 'Zoom: whole run', () => { zoom = !zoom; draw(); });
  const P = plot(b, { h: 250, xr: [0, 250000], yr: [0, 3.3], xl: 'optimiser step', yl: 'learning rate (\u00d7 10\u207b\u2074)', xf: (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : String(Math.round(v))), yf: (v) => fmt(v, 1), label: 'Learning rate against optimiser step' });
  const st = stats(b), out = readout(b);
  [['LLaMA 7B, 2023', { p: 3, s: 250, w: 2000, f: 10, sh: 'cosine' }],
    ['SmolLM2 1.7B, 2025', { p: 5, s: 5500, w: 2000, f: 0, sh: 'hold', t: 0.1 }],
    ['Transformer base, 2017', { p: 7, s: 100, w: 4000, f: 0, sh: 'rsqrt' }]].forEach(([label, o]) => btn(pr, label, () => {
    peak.set(o.p); total.set(o.s); warm.set(o.w); floor.set(o.f); shape = o.sh; tail = o.t || 0.1; zoom = false; draw();
  }, 'ghost'));
  function lr(t, S, W, pk, fl) {
    if (t < W) return pk * (t / W);
    const p = S > W ? (t - W) / (S - W) : 1;
    if (shape === 'cosine') return fl + (pk - fl) * 0.5 * (1 + Math.cos(Math.PI * p));
    if (shape === 'linear') return pk - (pk - fl) * p;
    if (shape === 'rsqrt') return pk * Math.sqrt(Math.max(W, 1) / Math.max(t, 1));
    const start = S * (1 - tail);
    return t < start ? pk : pk - (pk - fl) * ((t - start) / (S - start));
  }
  const sci = (v) => fmt(v, 2) + ' \u00d7 10\u207b\u2074';
  function draw() {
    const S = total.v * 1000, W = Math.min(warm.v, S), pk = peak.v, fl = shape === 'rsqrt' ? 0 : (pk * floor.v) / 100;
    const f = (t) => lr(t, S, W, pk, fl);
    const xmax = zoom ? S * 0.05 : S;
    P.range([0, xmax], [0, pk * 1.1]); P.clear();
    P.line(curve(f, 0, xmax, 400), 'indigo');
    if (W > 0 && W <= xmax) P.vline(W, 'ochre');
    let area = 0; const n = 2000;
    for (let i = 0; i < n; i++) area += f(((i + 0.5) / n) * S);
    const mean = area / n / pk, last = f(S);
    shapeBtns.forEach((bt, i) => bt.classList.toggle('on', SHAPES[i][0] === shape));
    zoomBtn.textContent = zoom ? 'Zoom: first 5%' : 'Zoom: whole run';
    st([['Warm-up share of run', pct(W / S, 2)], ['Rate at 10% of run', sci(f(0.1 * S))], ['Rate at 50%', sci(f(0.5 * S))], ['Rate at 90%', sci(f(0.9 * S))], ['Average rate / peak', pct(mean)]]);
    const what = { cosine: 'The cosine curve leaves the peak slowly, falls fastest in the middle and flattens again at the end.',
      linear: 'A straight line gives up the peak rate at once and keeps a steady slope to the end.',
      hold: 'The rate stays at its peak for ' + pct(1 - tail) + ' of the run and falls only in the last ' + pct(tail) + '.',
      rsqrt: 'After warm-up the rate falls as one over the square root of the step, so it never reaches a floor. The final-rate slider has no effect on this shape.' }[shape];
    out('Warm-up takes <b>' + W.toLocaleString('en') + '</b> of ' + S.toLocaleString('en') + ' steps. ' + what + ' Averaged over the run, the model trains at <b>' + pct(mean) + '</b> of the peak rate and finishes at <b>' + sci(last) + '</b>.' +
      (W === 0 ? ' With no warm-up, the first update is taken at the full rate, before Adam has averaged more than one batch.' : '') + (zoom ? ' The ochre line marks the end of warm-up.' : ' Zoom in to see the warm-up, which is too short to see at this scale.'));
  }
  draw();
});

reg('pretraining-perplexity', (root) => {
  const b = frame(root, 'What a loss value means', 'vocabulary of the model on disk');
  const V = 49152, lnV = Math.log(V);
  const pr = row(b);
  const c = controls(b);
  const L = slider(c, { label: 'Loss, in nats per token ', min: 0, max: 12, step: 0.01, value: 2.36, fmt: (v) => fmt(v, 2) }, draw);
  const P = plot(b, { h: 230, xr: [0, 12], yr: [0, 1], xl: 'loss (average negative log-probability of the true token)', yl: 'probability given to the true token', yf: (v) => pct(v), xt: [0, 2, 4, 6, 8, 10, 12], label: 'Average probability of the true token against loss' });
  const st = stats(b), out = readout(b);
  [['Uniform guess: 10.80', lnV], ['Fresh weights: 11.34', 11.34], ['Model on disk, Nile paragraph: 2.36', 2.36], ['Perfect: 0', 0]].forEach(([label, v]) => btn(pr, label, () => { L.set(Math.round(v * 100) / 100); draw(); }, 'ghost'));
  const big = (x) => (x >= 1000 ? Math.round(x).toLocaleString('en') : x >= 10 ? fmt(x, 1) : fmt(x, 2));
  function draw() {
    const l = L.v, ppl = Math.exp(l), p = Math.exp(-l);
    P.clear();
    P.line(curve((x) => Math.exp(-x), 0, 12, 240), 'indigo');
    P.vline(lnV, 'ochre');
    P.dot(l, p, 'madder');
    st([['Perplexity', big(ppl)], ['Bits per token', fmt(l / Math.LN2, 2)], ['Typical probability of the true token', p >= 0.001 ? pct(p, 1) : p.toExponential(1)], ['Loss after halving perplexity', fmt(Math.max(0, l - Math.LN2), 2)]]);
    out('A loss of <b>' + fmt(l, 2) + '</b> means the model is as unsure as a fair pick among <b>' + big(ppl) + '</b> tokens. ' +
      (l > lnV + 0.005 ? 'That is worse than guessing evenly over all 49,152 tokens (the ochre line): the model is confident and wrong.'
        : l > lnV - 0.3 ? 'That is where a model with no knowledge sits: an even guess over all 49,152 tokens (the ochre line).'
          : l < 0.05 ? 'The model is all but certain of every token. On new text, no model gets here. On training text, it means memorisation.'
            : 'Every drop of 0.69 in the loss halves the perplexity, wherever you start.'));
  }
  draw();
});
}

/* finetuning */
{
/* L13. LoRA calculator: rank and target modules give trained weights, adapter size and the memory to fine-tune. */
reg('finetuning-lora', (root) => {
  const b = frame(root, 'LoRA calculator', 'memory excludes activations; shapes from the model on disk and Llama 3 8B');
  const MODELS = {
    small: { name: 'model on disk', L: 30, d: 576, kv: 192, f: 1536, N: 134515008 },
    llama: { name: 'Llama 3 8B', L: 32, d: 4096, kv: 1024, f: 14336, N: 8028164096 },
  };
  const MODS = [['q', 'Wq'], ['k', 'Wk'], ['v', 'Wv'], ['o', 'Wo'], ['gate', 'gate'], ['up', 'up'], ['down', 'down']];
  let model = 'small';
  const on = { q: true, k: false, v: true, o: false, gate: false, up: false, down: false };
  const mr = row(b);
  const mb = [['small', 'Model on disk (135M)'], ['llama', 'Llama 3 8B']].map(([k, l]) => btn(mr, l, () => { model = k; draw(); }, 'ghost'));
  const tr = row(b);
  const tb = MODS.map(([k, l]) => btn(tr, l, () => { on[k] = !on[k]; draw(); }, 'ghost'));
  const pr = row(b);
  btn(pr, 'Original LoRA: q, v', () => { MODS.forEach(([k]) => { on[k] = k === 'q' || k === 'v'; }); draw(); }, 'ghost');
  btn(pr, 'All linear (QLoRA)', () => { MODS.forEach(([k]) => { on[k] = true; }); draw(); }, 'ghost');
  btn(pr, 'MLP only', () => { MODS.forEach(([k]) => { on[k] = ['gate', 'up', 'down'].includes(k); }); draw(); }, 'ghost');
  const c = controls(b);
  const R = slider(c, { label: 'Rank r = 2^', min: 0, max: 8, step: 1, value: 3, fmt: (v) => String(Math.pow(2, v)) }, draw);
  const bar = bars(b, 1);
  const st = stats(b), out = readout(b);
  const gb = (x) => (x >= 1e9 ? fmt(x / 1e9, 1) + ' GB' : x >= 1e6 ? fmt(x / 1e6, 1) + ' MB' : fmt(x / 1e3, 0) + ' kB');
  const big = (x) => (x >= 1e9 ? fmt(x / 1e9, 2) + ' B' : x >= 1e6 ? fmt(x / 1e6, 2) + ' M' : Math.round(x).toLocaleString('en'));
  function draw() {
    const M = MODELS[model], r = Math.pow(2, R.v);
    const io = { q: M.d + M.d, k: M.d + M.kv, v: M.d + M.kv, o: M.d + M.d, gate: M.d + M.f, up: M.d + M.f, down: M.f + M.d };
    const per = MODS.reduce((s, [k]) => s + (on[k] ? r * io[k] : 0), 0);
    const T = per * M.L;
    mb.forEach((x, i) => x.classList.toggle('on', ['small', 'llama'][i] === model));
    tb.forEach((x, i) => x.classList.toggle('on', on[MODS[i][0]]));
    const full = 16 * M.N, lora = 2 * M.N + 16 * T, qlora = (4.127 / 8) * M.N + 16 * T;
    bar([{ label: 'full fine-tuning', value: full / full, text: gb(full), color: 'madder' },
      { label: 'LoRA (16-bit base)', value: lora / full, text: gb(lora), color: 'indigo' },
      { label: 'QLoRA (NF4 base)', value: qlora / full, text: gb(qlora), color: 'sage' }]);
    st([['Trained weights', big(T)], ['Share of the model', pct(T / M.N, 2)], ['Per block', per.toLocaleString('en')], ['Adapter file (bf16)', gb(2 * T)]]);
    out(T === 0 ? 'Choose at least one matrix to adapt.' :
      'At rank <b>' + r + '</b> on ' + MODS.filter(([k]) => on[k]).map(([, l]) => l).join(', ') + ', LoRA trains <b>' + T.toLocaleString('en') + '</b> weights in the ' + M.name + ', ' + pct(T / M.N, 2) + ' of it. Each matrix costs r × (inputs + outputs). The adapter file is <b>' + gb(2 * T) +
      '</b>; fine-tuning needs about <b>' + gb(lora) + '</b> with a 16-bit base and <b>' + gb(qlora) + '</b> with a 4-bit one, against ' + gb(full) + ' for full fine-tuning, before activations.' +
      (r >= 128 ? ' At this rank the adapter starts to cost real memory, and the usual α/r scaling slows its learning (rsLoRA uses α/√r).' : ''));
  }
  draw();
});
}

/* interp-map */
{
/* I01. One widget: knock out one sub-layer of the model on disk and see what happens to the next token.
   The numbers were computed with the code of this post on "The Eiffel Tower is in the city of" (precomputed, not toy). */
reg('interp-map-ablate', (root) => {
  // rows: [block, kind, direct contribution to the Paris logit, zero KL, zero P(Paris), zero top-4, mean KL, mean P(Paris), mean top-4]
  const D = {"clean":[[" Paris",0.9553],[" Mont",0.008],[" T",0.0054],[" Mar",0.0026]],"rows":[[1,"attn",0.0,6.087,0.0017,[[" the",0.0626],[" a",0.0315],[" which",0.0288],[" and",0.0191]],2.428,0.0712,[[" Paris",0.0712],[" Kyoto",0.0502],[" Prague",0.0206],[" ",0.0199]]],[1,"mlp",-0.19,10.16,0.0,[["us",0.0051],[" dock",0.0044],["â",0.0034],[" noticed",0.003]],13.502,0.0,[["\n",0.0653],[" of",0.0202],[" the",0.0199],[",",0.0191]]],[2,"attn",-0.17,4.895,0.0066,[[" the",0.5196],[" all",0.0888],[" town",0.0592],[" ",0.0289]],0.023,0.9152,[[" Paris",0.9152],[" Mont",0.0284],[" T",0.0078],[" Mar",0.0053]]],[2,"mlp",-0.33,0.256,0.6788,[[" Paris",0.6788],[" Mont",0.09],[" Mon",0.025],[" Mar",0.0234]],0.152,0.7682,[[" Paris",0.7682],[" Mont",0.0436],[" Mar",0.028],[" T",0.0199]]],[3,"attn",0.01,0.017,0.9186,[[" Paris",0.9186],[" T",0.0131],[" Mont",0.0111],[" St",0.0068]],0.004,0.9485,[[" Paris",0.9485],[" T",0.0067],[" Mont",0.0058],[" St",0.0044]]],[3,"mlp",-0.39,0.479,0.5447,[[" Paris",0.5447],[" Rome",0.033],[" Mont",0.0188],[" New",0.0173]],0.954,0.3338,[[" Paris",0.3338],[" Rome",0.0287],[" New",0.0255],[" San",0.0236]]],[4,"attn",-0.06,0.003,0.957,[[" Paris",0.957],[" Mont",0.0078],[" T",0.0037],[" St",0.0031]],0.006,0.967,[[" Paris",0.967],[" Mont",0.0054],[" T",0.0032],[" St",0.0028]]],[4,"mlp",-0.09,0.047,0.8908,[[" Paris",0.8908],[" Saint",0.0092],[" Mont",0.0087],[" St",0.0056]],0.079,0.843,[[" Paris",0.843],[" Mont",0.0251],[" La",0.009],[" Saint",0.0087]]],[5,"attn",0.11,0.019,0.9104,[[" Paris",0.9104],[" Mont",0.0219],[" T",0.0091],[" Mar",0.0052]],0.006,0.9371,[[" Paris",0.9371],[" Mont",0.012],[" T",0.0073],[" Mar",0.005]]],[5,"mlp",0.0,0.191,0.7237,[[" Paris",0.7237],[" Mont",0.0412],[" St",0.0251],[" T",0.0156]],0.26,0.6694,[[" Paris",0.6694],[" Mont",0.041],[" St",0.0311],[" La",0.0183]]],[6,"attn",-0.06,0.0,0.955,[[" Paris",0.955],[" Mont",0.0077],[" T",0.0053],[" Mar",0.0029]],0.001,0.9575,[[" Paris",0.9575],[" Mont",0.0064],[" T",0.0049],[" Mar",0.0024]]],[6,"mlp",0.19,0.087,0.8432,[[" Paris",0.8432],[" Mont",0.0264],[" Montreal",0.0103],[" Versailles",0.0089]],0.048,0.8937,[[" Paris",0.8937],[" Mont",0.0179],[" Montreal",0.0084],[" Versailles",0.0056]]],[7,"attn",-0.0,0.006,0.9723,[[" Paris",0.9723],[" T",0.0041],[" Mont",0.0037],[" Mar",0.002]],0.01,0.9766,[[" Paris",0.9766],[" Mont",0.0036],[" T",0.0035],[" Mar",0.0017]]],[7,"mlp",-0.08,0.043,0.8773,[[" Paris",0.8773],[" Mont",0.0178],[" T",0.012],[" St",0.0086]],0.054,0.8612,[[" Paris",0.8612],[" Mont",0.0176],[" T",0.014],[" St",0.0094]]],[8,"attn",-0.06,0.001,0.9586,[[" Paris",0.9586],[" Mont",0.0077],[" T",0.0051],[" Mar",0.0028]],0.001,0.9502,[[" Paris",0.9502],[" Mont",0.0105],[" T",0.0048],[" Mar",0.0032]]],[8,"mlp",0.19,0.018,0.936,[[" Paris",0.936],[" Mont",0.0074],[" New",0.0064],[" La",0.0032]],0.012,0.9506,[[" Paris",0.9506],[" New",0.0048],[" Mont",0.0048],[" T",0.0027]]],[9,"attn",-0.01,0.002,0.9425,[[" Paris",0.9425],[" Mont",0.009],[" T",0.0057],[" St",0.0036]],0.002,0.9442,[[" Paris",0.9442],[" Mont",0.0114],[" T",0.0054],[" Mar",0.0029]]],[9,"mlp",-0.04,0.013,0.9484,[[" Paris",0.9484],[" T",0.006],[" Mont",0.0039],[" the",0.0031]],0.046,0.884,[[" Paris",0.884],[" Mont",0.0103],[" the",0.0093],[" T",0.0072]]],[10,"attn",-0.13,0.013,0.9641,[[" Paris",0.9641],[" Mont",0.0031],[" Rome",0.0023],[" T",0.0019]],0.025,0.9299,[[" Paris",0.9299],[" Mont",0.0048],[" the",0.0043],[" Rome",0.0041]]],[10,"mlp",-0.22,0.052,0.9036,[[" Paris",0.9036],[" New",0.0064],[" Rome",0.0062],[" Berlin",0.0042]],0.058,0.8928,[[" Paris",0.8928],[" New",0.0065],[" St",0.0056],[" Berlin",0.0052]]],[11,"attn",-0.25,0.018,0.9251,[[" Paris",0.9251],[" Mont",0.0092],[" the",0.0048],[" Rome",0.0037]],0.031,0.8996,[[" Paris",0.8996],[" Mont",0.0147],[" Rome",0.0054],[" the",0.0053]]],[11,"mlp",0.14,0.579,0.5091,[[" Paris",0.5091],[" France",0.1],[" New",0.0308],[" Rome",0.0239]],0.598,0.5002,[[" Paris",0.5002],[" France",0.0465],[" New",0.0349],[" Rome",0.027]]],[12,"attn",0.02,0.013,0.9277,[[" Paris",0.9277],[" T",0.0129],[" Mont",0.0085],[" St",0.0046]],0.007,0.9403,[[" Paris",0.9403],[" T",0.0092],[" Mont",0.0072],[" St",0.0037]]],[12,"mlp",-0.66,1.452,0.2222,[[" Paris",0.2222],[" the",0.1082],[" ",0.0765],[".",0.0339]],0.914,0.393,[[" Paris",0.393],[" the",0.105],[" ",0.0377],[" E",0.0342]]],[13,"attn",0.02,0.006,0.9712,[[" Paris",0.9712],[" Mont",0.0069],[" T",0.0033],[" Mar",0.0017]],0.002,0.9594,[[" Paris",0.9594],[" Mont",0.0104],[" T",0.0047],[" Mar",0.0028]]],[13,"mlp",0.42,0.02,0.9131,[[" Paris",0.9131],[" Mont",0.0093],[" T",0.0091],[" Rome",0.0067]],0.043,0.882,[[" Paris",0.882],[" Mont",0.0109],[" T",0.0107],[" Rome",0.0081]]],[14,"attn",-0.03,0.088,0.8242,[[" Paris",0.8242],[" Mont",0.0323],[" T",0.0075],[" Rome",0.0071]],0.183,0.7301,[[" Paris",0.7301],[" Mont",0.0551],[" Saint",0.0131],[" T",0.0129]]],[14,"mlp",0.21,0.028,0.9373,[[" Paris",0.9373],[" Rome",0.0096],[" Mont",0.0038],[" St",0.003]],0.013,0.939,[[" Paris",0.939],[" Mont",0.0063],[" Rome",0.0061],[" St",0.0041]]],[15,"attn",0.09,0.004,0.9677,[[" Paris",0.9677],[" Mont",0.0071],[" T",0.0032],[" St",0.0019]],0.002,0.9534,[[" Paris",0.9534],[" Mont",0.009],[" T",0.0043],[" St",0.0027]]],[15,"mlp",-0.48,0.071,0.8459,[[" Paris",0.8459],[" Mont",0.0172],[" ",0.0089],[" T",0.0083]],0.047,0.8741,[[" Paris",0.8741],[" Mont",0.0136],[" T",0.0068],[" St",0.006]]],[16,"attn",0.0,0.012,0.9434,[[" Paris",0.9434],[" Mont",0.0074],[" Rome",0.0035],[" St",0.003]],0.046,0.8716,[[" Paris",0.8716],[" Mont",0.0246],[" T",0.0079],[" Rome",0.0053]]],[16,"mlp",-0.54,0.015,0.9445,[[" Paris",0.9445],[" Mont",0.0112],[" France",0.0032],[" T",0.0028]],0.011,0.9361,[[" Paris",0.9361],[" Mont",0.0203],[" T",0.0045],[" Mar",0.0023]]],[17,"attn",-0.38,0.026,0.896,[[" Paris",0.896],[" Mont",0.024],[" T",0.0091],[" Mar",0.0065]],0.032,0.8879,[[" Paris",0.8879],[" Mont",0.0235],[" T",0.0085],[" Mar",0.0067]]],[17,"mlp",0.15,0.012,0.9221,[[" Paris",0.9221],[" Mont",0.0185],[" T",0.0063],[" Mar",0.0042]],0.004,0.9402,[[" Paris",0.9402],[" Mont",0.0134],[" T",0.0062],[" Mar",0.0039]]],[18,"attn",0.0,0.001,0.9598,[[" Paris",0.9598],[" Mont",0.0068],[" T",0.0058],[" Mar",0.0027]],0.002,0.9418,[[" Paris",0.9418],[" Mont",0.0106],[" T",0.0069],[" Mar",0.0039]]],[18,"mlp",-0.1,0.059,0.853,[[" Paris",0.853],[" Mont",0.0343],[" T",0.0118],[" Mar",0.0089]],0.009,0.9271,[[" Paris",0.9271],[" Mont",0.0105],[" T",0.007],[" Mar",0.0044]]],[19,"attn",0.02,0.007,0.932,[[" Paris",0.932],[" Mont",0.0127],[" T",0.0056],[" Mar",0.0034]],0.014,0.9148,[[" Paris",0.9148],[" Mont",0.0175],[" T",0.007],[" Mar",0.0046]]],[19,"mlp",-0.1,0.005,0.9687,[[" Paris",0.9687],[" Mont",0.0054],[" T",0.0037],[" Rome",0.0022]],0.026,0.9858,[[" Paris",0.9858],[" Mont",0.0025],[" T",0.0016],[" Rome",0.001]]],[20,"attn",-0.47,0.007,0.9699,[[" Paris",0.9699],[" Mont",0.0059],[" T",0.0028],[" Mar",0.0027]],0.009,0.9269,[[" Paris",0.9269],[" Mont",0.0149],[" T",0.0064],[" Mar",0.0039]]],[20,"mlp",-0.37,0.007,0.9651,[[" Paris",0.9651],[" Mont",0.0048],[" Mar",0.0022],[" T",0.0021]],0.008,0.9657,[[" Paris",0.9657],[" Mont",0.004],[" T",0.0027],[" Versailles",0.002]]],[21,"attn",-0.09,0.002,0.9463,[[" Paris",0.9463],[" Mont",0.0093],[" T",0.0061],[" Mar",0.0026]],0.01,0.922,[[" Paris",0.922],[" Mont",0.0156],[" T",0.0082],[" Mar",0.0038]]],[21,"mlp",-1.38,0.017,0.9561,[[" Paris",0.9561],[" T",0.0064],[" ",0.0042],[" Mont",0.0034]],0.02,0.9228,[[" Paris",0.9228],[" T",0.0112],[" Mont",0.0069],[" the",0.0036]]],[22,"attn",-0.05,0.251,0.6739,[[" Paris",0.6739],[" Mont",0.051],[" T",0.0363],[" Saint",0.0153]],0.116,0.7936,[[" Paris",0.7936],[" Mont",0.0258],[" T",0.0202],[" Saint",0.011]]],[22,"mlp",-0.31,0.02,0.9436,[[" Paris",0.9436],[" T",0.0106],[" France",0.0049],[" Mont",0.0041]],0.018,0.9289,[[" Paris",0.9289],[" T",0.0121],[" Mont",0.0066],[" Versailles",0.0043]]],[23,"attn",0.05,0.003,0.95,[[" Paris",0.95],[" Mont",0.0075],[" T",0.007],[" Rome",0.0025]],0.012,0.9242,[[" Paris",0.9242],[" Mont",0.0098],[" T",0.0097],[" St",0.0054]]],[23,"mlp",-1.29,0.082,0.8397,[[" Paris",0.8397],[" Mont",0.0322],[" T",0.0265],[" St",0.0144]],0.05,0.8789,[[" Paris",0.8789],[" Mont",0.0246],[" T",0.019],[" the",0.0073]]],[24,"attn",6.49,0.881,0.3744,[[" Paris",0.3744],[" Tokyo",0.0591],[" Barcelona",0.0348],[" New",0.029]],0.984,0.3334,[[" Paris",0.3334],[" Barcelona",0.0297],[" New",0.0296],[" Tokyo",0.0283]]],[24,"mlp",1.52,0.011,0.9503,[[" Paris",0.9503],[" Mont",0.005],[" St",0.0038],[" Mar",0.0037]],0.024,0.9289,[[" Paris",0.9289],[" T",0.0055],[" St",0.0054],[" Mont",0.0039]]],[25,"attn",0.71,0.08,0.8655,[[" Paris",0.8655],[" T",0.0221],[" St",0.0176],[" what",0.0131]],0.02,0.9808,[[" Paris",0.9808],[" T",0.003],[" Mont",0.0014],[" St",0.0012]]],[25,"mlp",1.74,0.166,0.7651,[[" Paris",0.7651],[" Mont",0.0448],[" T",0.0343],[" the",0.0177]],0.069,0.8756,[[" Paris",0.8756],[" the",0.0131],[" T",0.0124],[" Mont",0.0118]]],[26,"attn",0.06,0.001,0.9546,[[" Paris",0.9546],[" Mont",0.009],[" T",0.0061],[" Mar",0.003]],0.002,0.9646,[[" Paris",0.9646],[" Mont",0.0054],[" T",0.0042],[" St",0.0019]]],[26,"mlp",1.81,0.036,0.9053,[[" Paris",0.9053],[" Rome",0.0164],[" Mont",0.015],[" T",0.0109]],0.047,0.8865,[[" Paris",0.8865],[" Rome",0.0199],[" Mont",0.0177],[" T",0.0125]]],[27,"attn",0.6,0.002,0.9465,[[" Paris",0.9465],[" Mont",0.0116],[" T",0.0073],[" St",0.0029]],0.002,0.9521,[[" Paris",0.9521],[" Mont",0.01],[" T",0.0067],[" St",0.0026]]],[27,"mlp",1.29,0.054,0.8971,[[" Paris",0.8971],[" T",0.0104],[" St",0.0071],[" Saint",0.0067]],0.05,0.9001,[[" Paris",0.9001],[" T",0.0101],[" Saint",0.0072],[" St",0.0049]]],[28,"attn",0.04,0.017,0.9181,[[" Paris",0.9181],[" T",0.0169],[" Mont",0.0093],[" Mar",0.0054]],0.005,0.9428,[[" Paris",0.9428],[" Mont",0.0067],[" T",0.0061],[" St",0.0031]]],[28,"mlp",2.54,0.046,0.9588,[[" Paris",0.9588],[" Mont",0.008],[" New",0.0034],[" Port",0.0032]],0.064,0.9622,[[" Paris",0.9622],[" Port",0.0086],[" Rome",0.003],[" the",0.0025]]],[29,"attn",-0.2,0.019,0.9104,[[" Paris",0.9104],[" Mont",0.0207],[" T",0.0136],[" Mar",0.0063]],0.001,0.9522,[[" Paris",0.9522],[" Mont",0.0107],[" T",0.005],[" Mar",0.0028]]],[29,"mlp",3.18,0.108,0.9017,[[" Paris",0.9017],["Paris",0.023],[" Rome",0.0098],[" Brussels",0.005]],0.063,0.8688,[[" Paris",0.8688],[" T",0.0145],[" Mont",0.0094],[" New",0.0088]]],[30,"attn",-0.61,0.022,0.9062,[[" Paris",0.9062],[" Mont",0.0271],[" T",0.0123],[" Mar",0.005]],0.018,0.9108,[[" Paris",0.9108],[" Mont",0.0198],[" T",0.0119],[" St",0.005]]],[30,"mlp",3.39,0.19,0.7623,[[" Paris",0.7623],[" Mar",0.0173],[" Le",0.0092],[" Saint",0.0078]],0.18,0.8715,[[" Paris",0.8715],[" France",0.0106],[" sunrise",0.0087],[" town",0.0055]]]]};
  const b = frame(root, 'Knock out one sub-layer of SmolLM2-135M', 'real numbers, precomputed on one prompt');
  let kind = 'mlp', mode = 'z';
  const r = row(b);
  const kb = [['attn', 'attention'], ['mlp', 'MLP']].map(([k, t]) => btn(r, t, () => { kind = k; draw(); }));
  const r2 = row(b);
  const mb = [['z', 'zero ablation'], ['m', 'mean ablation']].map(([k, t]) => btn(r2, t, () => { mode = k; draw(); }));
  const c = controls(b);
  const blk = slider(c, { label: 'Block: ', min: 1, max: 30, step: 1, value: 1 }, draw);
  const P = plot(b, { w: 640, h: 200, xr: [0.5, 30.5], yr: [0, 14], xl: 'block (bars: KL of this ablation, nats)', yl: 'KL',
    xt: [1, 5, 10, 15, 20, 25, 30], yt: [0, 4, 8, 12], label: 'KL divergence for ablating each block of the chosen kind' });
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    kb.forEach((x, i) => { x.className = ['attn', 'mlp'][i] === kind ? 'on' : ''; });
    mb.forEach((x, i) => { x.className = ['z', 'm'][i] === mode ? 'on' : ''; });
    const sel = D.rows.filter((q) => q[1] === kind);
    P.clear();
    sel.forEach((q) => {
      const kl = mode === 'z' ? q[3] : q[6];
      P.line([[q[0], 0], [q[0], Math.min(kl, 14)]], q[0] === blk.v ? 'madder' : 'indigo', { w: 9 });
    });
    const q = sel[blk.v - 1], kl = mode === 'z' ? q[3] : q[6], p = mode === 'z' ? q[4] : q[7], top = mode === 'z' ? q[5] : q[8];
    show(top.map(([t, v]) => ({ label: JSON.stringify(t), value: v, text: pct(v, 1), color: t === ' Paris' ? 'ochre' : 'indigo' })));
    st([['Clean P(Paris)', pct(D.clean[0][1], 1)], ['Ablated P(Paris)', pct(p, 1)], ['KL from clean', fmt(kl, 2) + ' nats'], ['Direct share of logit', (q[2] >= 0 ? '+' : '') + fmt(q[2], 2)]]);
    const name = (kind === 'mlp' ? 'the MLP' : 'attention') + ' of block ' + blk.v;
    out('With ' + name + (mode === 'z' ? ' set to zeros' : ' set to its mean over neutral text') + ', the next token is <b>' + JSON.stringify(top[0][0]) +
      '</b> and P(Paris) is ' + pct(p, 1) + '. ' +
      (kl > 2 ? 'The output depends heavily on this sub-layer under this intervention.' : kl > 0.3 ? 'A real but partial effect: the answer survives, weakened.' : 'Almost no effect: on this prompt the model does not need this sub-layer, or something else makes up for it.') +
      ' Observation alone gave it ' + (q[2] >= 0 ? '+' : '') + fmt(q[2], 2) + ' of the 15.83 logit.' +
      (Math.abs(q[3] - q[6]) > 1.5 ? ' Zero and mean ablation disagree strongly here: try the other button.' : ''));
  }
  draw();
});
}

/* probing */
{
/* I02. Two widgets: the logit lens and an affine lens on the model on disk (real, precomputed), and why a probe's
   training accuracy means nothing when dimensions outnumber examples (toy data). */
reg('probing-lens', (root) => {
  // per prompt: rows for depth 0..29 (embedding, after block 1..29) and 30 (the model's output);
  // each row: [logit-lens top-4, affine-lens top-4, logit-lens rank of the answer, affine-lens rank]
  const D = [{"p":"The capital of Kenya is the city of","a":" Nairobi","r":[[[[" of",1.0],[" in",0.0],[" and",0.0],[" for",0.0]],[[" the",0.441],[" a",0.111],[" ",0.035],[" our",0.011]],31274,11311],[[[" my",0.658],[" the",0.142],[" a",0.048],[" such",0.037]],[[" the",0.496],[" a",0.099],[" our",0.027],[" what",0.011]],36988,4726],[[[",",0.489],[" a",0.317],[" the",0.035],[" (",0.031]],[[" the",0.04],[" New",0.033],[" a",0.023],[" San",0.013]],39339,1045],[[[",",0.654],[" and",0.067],[" ",0.058],[" at",0.054]],[[" New",0.189],[" the",0.07],[" Oak",0.044],[" Ash",0.019]],39662,182],[[[",",0.502],[" (",0.258],[" and",0.105],[" ",0.038]],[[" New",0.069],[" the",0.035],[" children",0.012],[" E",0.011]],34442,175],[[[",",0.435],[" (",0.321],["-",0.129],[" and",0.06]],[[" the",0.203],[" a",0.03],[" its",0.018],[" U",0.016]],36008,2128],[[[" (",0.586],[",",0.318],["-",0.052],[" and",0.015]],[[" the",0.256],[" a",0.085],[" its",0.04],[" an",0.023]],39096,1121],[[[" (",0.605],[",",0.235],["-",0.062],[" and",0.039]],[[" the",0.239],[" a",0.091],[" its",0.083],[" ",0.027]],40698,976],[[[" (",0.531],[",",0.311],[" and",0.055],["-",0.038]],[[" the",0.439],[" a",0.111],[" its",0.033],[" many",0.023]],39434,4941],[[[",",0.518],[" (",0.311],[" ",0.071],[" and",0.066]],[[" the",0.492],[" a",0.05],[" New",0.034],[" ",0.015]],39610,2091],[[[",",0.595],[" (",0.246],[" and",0.125],[".",0.012]],[[" the",0.417],[" New",0.025],[" water",0.022],[" T",0.016]],34270,3094],[[[" and",0.328],[",",0.292],[" ",0.142],[".",0.091]],[[" the",0.322],[" two",0.076],[" one",0.045],[" ",0.04]],29255,1599],[[[" and",0.376],[",",0.266],[" ",0.159],[".",0.112]],[[" the",0.364],[" a",0.139],[" an",0.03],[" ",0.026]],32557,1036],[[[",",0.312],[" and",0.231],[".",0.173],[" ",0.159]],[[" the",0.206],[" a",0.123],[" ",0.052],[" one",0.05]],28946,1244],[[[",",0.677],[".",0.136],[" in",0.073],[" (",0.038]],[[" the",0.22],[" a",0.121],[" ",0.069],[" two",0.016]],26026,1882],[[[",",0.649],[".",0.125],[" ",0.069],[" and",0.055]],[[" a",0.348],[" the",0.098],[" ",0.065],[" an",0.03]],29170,1145],[[[",",0.593],[".",0.143],[" ",0.121],[" and",0.056]],[[" ",0.167],[" the",0.154],[" a",0.118],[" [",0.018]],28469,2157],[[[",",0.668],[" ",0.099],[" (",0.062],[" \"",0.06]],[[" the",0.171],[" ",0.129],[" a",0.071],[" [",0.024]],30650,2725],[[[",",0.477],[" \"",0.27],[" ",0.14],[" (",0.047]],[[" ",0.307],[" the",0.071],[" a",0.054],[" In",0.011]],31611,2388],[[[",",0.61],[" ",0.227],[" \"",0.102],[" and",0.022]],[[" ",0.218],[" the",0.174],[" a",0.038],[" New",0.009]],31811,2175],[[[" ",0.418],[",",0.272],[".",0.17],[" \"",0.046]],[[" ",0.194],[" the",0.102],[" a",0.034],[" C",0.021]],36402,2640],[[[" ",0.459],[",",0.2],[".",0.195],["\n",0.089]],[[" ",0.357],[" the",0.022],[" [",0.022],[" \"",0.017]],35123,3326],[[[".",0.479],[",",0.299],[" ",0.119],["\n",0.076]],[[" ",0.358],[" the",0.033],[" [",0.021],[" T",0.019]],33063,711],[[[".",0.766],[",",0.169],["\n",0.033],[" ",0.02]],[[" [",0.181],[" Port",0.067],[" St",0.035],[" Saint",0.027]],28093,429],[[[".",0.738],[",",0.178],[";",0.027],["\n",0.018]],[[" Kenya",0.711],[" Ken",0.036],[" South",0.03],[" Bant",0.019]],670,16],[[[" capital",0.239],[" New",0.186],["\n",0.057],[" central",0.054]],[[" Nairobi",0.347],[" Bad",0.071],[" Rio",0.051],[" Rol",0.031]],14,0],[[[" city",0.252],[" New",0.141],[" Nairobi",0.067],[" new",0.048]],[[" Nairobi",0.943],[" Cairo",0.031],[" Kingston",0.005],["airobi",0.004]],2,0],[[["airobi",0.372],[" Nairobi",0.242],[" central",0.089],[" city",0.025]],[[" Nairobi",0.992],[" Kenya",0.004],[" Cairo",0.002],[" Johannesburg",0.001]],1,0],[[[" Nairobi",0.373],[" New",0.066],[" Lake",0.059],[" M",0.049]],[[" Nairobi",0.993],[" Kenya",0.004],[" Mount",0.0],[" K",0.0]],0,0],[[[" Nairobi",0.502],[" Lady",0.068],[" Lake",0.043],[" Eld",0.037]],[[" Nairobi",0.988],[" M",0.002],[" K",0.002],[" J",0.001]],0,0],[[[" Nairobi",0.846],[" M",0.086],[" J",0.01],[" K",0.006]],[[" Nairobi",0.846],[" M",0.086],[" J",0.01],[" K",0.006]],0,0]]},{"p":"The Eiffel Tower is in the city of","a":" Paris","r":[[[[" of",1.0],[" in",0.0],[" and",0.0],[" for",0.0]],[[" the",0.441],[" a",0.111],[" ",0.035],[" our",0.011]],2860,409],[[[" my",0.688],[" the",0.123],[" a",0.04],[" such",0.039]],[[" the",0.458],[" a",0.099],[" our",0.029],[" what",0.011]],14157,449],[[[",",0.509],[" a",0.253],[" (",0.045],[" ",0.043]],[[" the",0.09],[" a",0.033],[" angels",0.018],[" ",0.015]],10729,57],[[[",",0.472],[" ",0.17],[" at",0.102],[" a",0.069]],[[" the",0.306],[" New",0.084],[" El",0.011],[" Old",0.01]],12415,117],[[[",",0.497],[" (",0.229],[" ",0.126],[" and",0.071]],[[" New",0.127],[" the",0.087],[" Westminster",0.011],[" Ash",0.011]],12813,66],[[[" (",0.436],[",",0.295],["-",0.123],[" ",0.084]],[[" the",0.479],[" its",0.021],[" New",0.019],[" a",0.018]],10920,37],[[[" (",0.671],[",",0.228],["-",0.04],[" ",0.029]],[[" the",0.376],[" a",0.038],[" its",0.026],[" Z",0.01]],8265,23],[[[" (",0.548],[",",0.306],[" ",0.05],["-",0.036]],[[" the",0.378],[" a",0.058],[" New",0.034],[" London",0.024]],7485,7],[[[" (",0.488],[",",0.349],[" ",0.071],[" and",0.047]],[[" the",0.664],[" a",0.067],[" its",0.019],[" New",0.012]],6410,34],[[[",",0.562],[" (",0.21],[" ",0.181],[" and",0.024]],[[" the",0.771],[" a",0.041],[" New",0.009],[" Z",0.005]],5602,15],[[[",",0.796],[" (",0.1],[" and",0.073],[".",0.012]],[[" the",0.413],[" New",0.028],[" T",0.019],[" Z",0.015]],8749,238],[[[".",0.362],[",",0.305],[" and",0.158],[" (",0.091]],[[" the",0.564],[" one",0.039],[" a",0.03],[" two",0.028]],6461,22],[[[" and",0.373],[".",0.29],[",",0.204],[" ",0.064]],[[" the",0.494],[" a",0.075],[" ",0.071],[" E",0.013]],6361,52],[[[" and",0.356],[".",0.319],[",",0.18],[" ",0.064]],[[" the",0.509],[" a",0.2],[" an",0.012],[" one",0.011]],5655,89],[[[",",0.475],[".",0.332],["-",0.089],[" and",0.054]],[[" the",0.585],[" a",0.15],[" an",0.009],[" ",0.009]],5227,125],[[[",",0.521],[" and",0.189],[".",0.167],["-",0.062]],[[" the",0.545],[" a",0.144],[" what",0.014],[" an",0.013]],5200,92],[[[",",0.526],[".",0.348],[" and",0.057],["-",0.041]],[[" the",0.438],[" a",0.099],[" ",0.073],[" [",0.02]],4728,34],[[[",",0.65],[".",0.281],[" and",0.032],["-",0.011]],[[" the",0.311],[" a",0.091],[" ",0.089],[" [",0.022]],4134,42],[[[",",0.672],[".",0.233],[" ",0.017],["\n",0.016]],[[" ",0.211],[" the",0.074],[" a",0.06],[" In",0.023]],4014,50],[[[",",0.761],[".",0.127],[" ",0.028],[" \"",0.025]],[[" the",0.137],[" ",0.117],[" a",0.039],[" [",0.016]],4056,61],[[[".",0.464],[",",0.378],["\n",0.076],[" ",0.043]],[[" the",0.365],[" a",0.068],[" ",0.035],[" C",0.022]],4785,51],[[[".",0.508],[",",0.34],["\n",0.078],[" ",0.037]],[[" the",0.068],[" ",0.049],[" [",0.031],[" California",0.017]],5954,14],[[[".",0.494],[",",0.451],["\n",0.037],[" ",0.008]],[[" the",0.118],[" Venice",0.079],[" ",0.053],[" New",0.026]],4147,10],[[[".",0.605],[",",0.383],["\n",0.005],[" ",0.002]],[[" the",0.361],[" New",0.057],[" a",0.039],[" Mar",0.024]],4796,9],[[[",",0.639],[".",0.344],["\n",0.007],[":",0.002]],[[" Paris",0.684],[" France",0.2],[" Europe",0.053],[" Berlin",0.007]],117,0],[[[",",0.793],[".",0.077],["\n",0.064],[" ",0.012]],[[" Paris",0.895],[" Montreal",0.044],[" Amsterdam",0.016],[" Rome",0.009]],10,0],[[[",",0.762],[".",0.058],[" ",0.048],["\n",0.032]],[[" Paris",0.956],[" Montreal",0.01],[" Rome",0.009],[" Amsterdam",0.005]],4,0],[[[",",0.528],[" Paris",0.16],[".",0.09],[" ",0.043]],[[" Paris",0.969],[" Montreal",0.013],[" Rome",0.007],[" Mont",0.003]],1,0],[[[" Paris",0.75],[",",0.047],[" T",0.023],[" Mar",0.016]],[[" Paris",0.982],[" France",0.011],[" Montreal",0.002],[" Rome",0.001]],0,0],[[[" Paris",0.789],[" Saint",0.018],[" Mar",0.013],[" Cher",0.012]],[[" Paris",0.983],[" France",0.006],[" Mont",0.002],[" Montreal",0.001]],0,0],[[[" Paris",0.955],[" Mont",0.008],[" T",0.005],[" Mar",0.003]],[[" Paris",0.955],[" Mont",0.008],[" T",0.005],[" Mar",0.003]],0,0]]},{"p":"Water is made of hydrogen and","a":" oxygen","r":[[[[" and",1.0],[" or",0.0],[",",0.0],[" in",0.0]],[[" the",0.341],[" a",0.169],[" even",0.022],[" I",0.02]],2644,5213],[[[" I",0.838],[" ",0.099],[" ",0.021],[" so",0.021]],[[" the",0.287],[" a",0.116],[" its",0.034],[" people",0.023]],2156,4414],[[[" (",0.399],[" ",0.332],[",",0.216],[" I",0.038]],[[" a",0.175],[" the",0.157],[" their",0.033],[" often",0.024]],2237,1407],[[[",",0.582],[" (",0.203],[" ",0.196],[" I",0.009]],[[" my",0.077],[" I",0.067],[" a",0.062],[" the",0.048]],2358,728],[[[",",0.382],[" (",0.301],[" ",0.293],[" I",0.011]],[[" a",0.359],[" ",0.089],[" the",0.057],[" their",0.052]],2358,1162],[[[",",0.475],[" ",0.311],[" (",0.196],[" I",0.007]],[[" a",0.247],[" the",0.167],[" their",0.102],[" some",0.066]],2375,2786],[[[",",0.499],[" ",0.29],[" (",0.192],[" I",0.007]],[[" the",0.3],[" a",0.209],[" their",0.06],[" my",0.03]],2503,1084],[[[",",0.428],[" ",0.29],[" (",0.267],[" I",0.008]],[[" a",0.186],[" the",0.094],[" I",0.061],[" their",0.056]],2429,1065],[[[" ",0.445],[",",0.34],[" (",0.198],[" I",0.009]],[[" a",0.13],[" the",0.121],[" I",0.043],[" my",0.022]],2118,2336],[[[",",0.417],[" ",0.328],[" (",0.222],[" I",0.011]],[[" a",0.288],[" the",0.202],[" I",0.037],[" their",0.023]],2315,1309],[[[" ",0.556],[",",0.299],[" (",0.129],["/",0.005]],[[" a",0.323],[" the",0.21],[" ",0.03],[" some",0.026]],2071,965],[[[" ",0.584],[",",0.281],[" (",0.12],[".",0.005]],[[" the",0.366],[" a",0.212],[" ",0.024],[" then",0.019]],2232,2595],[[[" ",0.466],[",",0.296],[" (",0.229],["/",0.004]],[[" the",0.23],[" a",0.177],[" ",0.098],[" their",0.022]],1797,2985],[[[",",0.648],[" ",0.23],[" (",0.098],["/",0.016]],[[" the",0.355],[" a",0.117],[" ",0.072],[" other",0.035]],1898,1377],[[[",",0.532],[" ",0.28],[" (",0.14],["/",0.036]],[[" the",0.216],[" a",0.113],[" other",0.071],[" ",0.046]],1917,1569],[[[",",0.608],[" ",0.245],[" (",0.087],["/",0.04]],[[" the",0.258],[" a",0.1],[" other",0.05],[" ",0.036]],2227,1242],[[[" ",0.622],[",",0.267],[" (",0.065],[".",0.023]],[[" the",0.271],[" a",0.087],[" other",0.069],[" then",0.027]],2416,1594],[[[",",0.401],[" ",0.277],["\n",0.163],[" (",0.12]],[[" the",0.141],[" other",0.101],[" a",0.085],[" ",0.046]],2301,1515],[[["\n",0.343],[",",0.308],[" ",0.169],[" (",0.129]],[[" the",0.17],[" other",0.126],[" a",0.086],[" ",0.03]],2596,2315],[[[",",0.629],[" ",0.209],[" (",0.066],["\n",0.059]],[[" other",0.176],[" the",0.105],[" a",0.087],[" also",0.032]],2496,1577],[[[",",0.486],[" ",0.291],["\n",0.124],[" (",0.036]],[[" other",0.172],[" a",0.156],[" the",0.096],[" another",0.024]],2386,1960],[[[",",0.533],[" ",0.138],["\n",0.137],[" a",0.069]],[[" other",0.166],[" its",0.065],[" the",0.056],[" a",0.044]],1997,1058],[[[",",0.483],["\n",0.208],[" (",0.129],[" ",0.088]],[[" that",0.101],[" other",0.097],[" ",0.041],[" a",0.036]],1604,392],[[[",",0.739],[" a",0.061],[" ",0.057],["\n",0.047]],[[" to",0.099],[" that",0.058],[" other",0.042],[" the",0.026]],755,77],[[[",",0.678],["\n",0.135],[" (",0.059],[" the",0.048]],[[" liquid",0.19],[" f",0.074],[" r",0.063],[" nitrogen",0.044]],490,126],[[[",",0.336],["\n",0.291],[" a",0.212],[" the",0.119]],[[" nitrogen",0.208],[" water",0.162],[" liquid",0.115],[" hydrogen",0.086]],383,4],[[[" a",0.404],[",",0.184],[" the",0.165],["\n",0.163]],[[" oxygen",0.298],[" hydrogen",0.137],[" water",0.1],[" carbon",0.07]],246,0],[[[" a",0.424],["\n",0.201],[",",0.188],[" the",0.094]],[[" hydrogen",0.39],[" oxygen",0.254],[" carbon",0.075],[" nitrogen",0.039]],212,1],[[[" a",0.491],[" the",0.197],[",",0.061],[" is",0.037]],[[" oxygen",0.937],[" air",0.01],[" helium",0.01],[" hydrogen",0.007]],64,0],[[[" de",0.365],[" a",0.189],[" H",0.073],[" water",0.042]],[[" oxygen",0.842],[" helium",0.07],[" air",0.024],[" carbon",0.018]],17,0],[[[" oxygen",0.423],[" helium",0.373],[" carbon",0.051],[" air",0.023]],[[" oxygen",0.423],[" helium",0.373],[" carbon",0.051],[" air",0.023]],0,0]]},{"p":"Monday, Tuesday, Wednesday,","a":" Thursday","r":[[[[",",1.0],[" and",0.0],[".",0.0],[" (",0.0]],[[" and",0.539],[" a",0.069],[" the",0.056],[" as",0.029]],11233,7243],[[[" ",0.74],[" I",0.182],[" so",0.031],[" a",0.018]],[[" and",0.656],[" a",0.091],[" ",0.037],[" the",0.021]],20425,5378],[[[" ",0.974],[" (",0.009],[" and",0.007],[" I",0.004]],[[" and",0.205],[" my",0.161],[" a",0.149],[" the",0.098]],11923,1575],[[[" ",0.931],[" (",0.028],[" and",0.022],[" a",0.007]],[[" and",0.605],[" the",0.056],[" I",0.052],[" a",0.039]],12937,1221],[[[" ",0.507],[" and",0.394],[" (",0.073],[" in",0.009]],[[" and",0.814],[" a",0.039],[" ",0.026],[" or",0.012]],10490,742],[[[" ",0.732],[" and",0.227],[" (",0.029],[" in",0.007]],[[" and",0.561],[" a",0.194],[" ",0.133],[" or",0.013]],10029,2361],[[[" ",0.947],[" and",0.036],[" (",0.013],[" in",0.002]],[[" and",0.897],[" a",0.015],[" ",0.012],[" or",0.007]],9910,2650],[[[" ",0.756],[" and",0.202],[" (",0.033],[" in",0.003]],[[" and",0.869],[" as",0.048],[" a",0.02],[" ",0.007]],8357,2047],[[[" and",0.636],[" ",0.346],[" (",0.013],[" in",0.002]],[[" and",0.546],[" a",0.096],[" the",0.063],[" as",0.02]],12290,2491],[[[" and",0.5],[" ",0.486],[" (",0.006],[" in",0.003]],[[" and",0.648],[" a",0.025],[" I",0.022],[" ",0.013]],11150,2931],[[[" ",0.841],[" and",0.157],[" (",0.001],[" in",0.0]],[[" and",0.373],[" ",0.13],[" a",0.058],[" the",0.035]],10213,6474],[[[" and",0.609],[" ",0.387],[" in",0.002],[" (",0.001]],[[" and",0.865],[" the",0.025],[" but",0.01],[" a",0.009]],6681,1010],[[[" ",0.94],[" and",0.056],[" in",0.002],[" (",0.001]],[[" and",0.616],[" ",0.08],[" a",0.024],[" the",0.016]],6025,2492],[[[" ",0.999],[" and",0.001],["\n",0.0],[" (",0.0]],[[" ",0.521],[" and",0.281],[" or",0.023],[" the",0.011]],6048,697],[[[" ",0.992],[" and",0.007],["\n",0.0],[" in",0.0]],[[" and",0.423],[" ",0.392],[" or",0.021],[" with",0.015]],7710,702],[[[" ",0.973],[" and",0.027],["\n",0.0],[" (",0.0]],[[" and",0.739],[" ",0.158],[" or",0.018],[" I",0.013]],8457,1131],[[[" ",0.558],[" and",0.441],["\n",0.0],[" (",0.0]],[[" and",0.962],[" ",0.023],[" or",0.01],[" &",0.001]],7644,460],[[[" ",0.889],[" and",0.11],["\n",0.001],[" (",0.0]],[[" and",0.72],[" ",0.248],[" or",0.009],[" I",0.003]],7494,88],[[[" ",0.518],[" and",0.475],["\n",0.007],[" (",0.0]],[[" and",0.772],[" ",0.218],[" or",0.006],[" (",0.0]],6693,228],[[[" ",0.871],[" and",0.127],[" (",0.001],["\n",0.0]],[[" and",0.9],[" ",0.077],[" or",0.006],[" (",0.001]],5322,198],[[[" and",0.803],[" ",0.195],["\n",0.001],[" or",0.0]],[[" and",0.786],[" ",0.185],[" or",0.01],[" etc",0.002]],4241,278],[[[" and",0.999],[" ",0.0],[" or",0.0],["\n",0.0]],[[" and",0.966],[" ",0.024],[" or",0.003],[" etc",0.001]],1586,87],[[[" and",0.999],[" or",0.001],[" ",0.0],[" (",0.0]],[[" and",0.951],[" or",0.015],[" ",0.009],[" etc",0.005]],1282,51],[[[" and",1.0],[" or",0.0],[" ",0.0],["\n",0.0]],[[" and",0.986],[" ",0.005],[" or",0.002],[" Day",0.001]],439,13],[[[" and",1.0],[" or",0.0],[" ",0.0],["\n",0.0]],[[" and",0.633],[" Thursday",0.168],[" Friday",0.14],[" Saturday",0.014]],36,1],[[[" and",0.998],[" or",0.002],[" ",0.0],[" D",0.0]],[[" and",0.739],[" Thursday",0.102],[" Friday",0.064],[" May",0.021]],14,1],[[[" and",0.997],[" or",0.003],[" ",0.0],[" the",0.0]],[[" Thursday",0.412],[" and",0.241],[" Friday",0.177],[" Saturday",0.063]],10,0],[[[" and",0.991],[" or",0.009],[" Thursday",0.0],[" a",0.0]],[[" Thursday",0.772],[" Friday",0.12],[" and",0.037],[" Saturday",0.031]],2,0],[[[" and",0.977],[" or",0.017],[" Thursday",0.003],[" Friday",0.001]],[[" Thursday",0.65],[" Friday",0.255],[" Saturday",0.031],[" and",0.018]],2,0],[[[" and",0.938],[" Thursday",0.024],[" or",0.02],[" Friday",0.014]],[[" Thursday",0.64],[" Friday",0.312],[" and",0.012],[" Saturday",0.012]],1,0],[[[" Thursday",0.44],[" and",0.299],[" Friday",0.165],[" or",0.066]],[[" Thursday",0.44],[" and",0.299],[" Friday",0.165],[" or",0.066]],0,0]]},{"p":"def add(a, b):\n    return","a":" a","r":[[[[" return",1.0],["return",0.0],[" returns",0.0],[" Return",0.0]],[[" from",0.97],[" and",0.027],[",",0.001],[" earlier",0.001]],22513,30],[[["ing",0.99],["ed",0.008],[".",0.001],["-",0.001]],[[" depression",0.112],["atus",0.11],[" Stanton",0.055],[" Hadrian",0.053]],14,21564],[[[".",0.548],["-",0.18],[",",0.091],[" (",0.062]],[[" U",0.143],[" $",0.091],[" United",0.073],[" Middle",0.07]],9,240],[[[".",0.508],[",",0.288],["-",0.08],[" (",0.061]],[["<|im_end|>",0.207],[" Garlic",0.147],["pulumi",0.136],[" ",0.071]],12,105],[[["-",0.337],[".",0.299],[",",0.153],[" ",0.098]],[[" itertools",0.657],[" Middle",0.038],[" $",0.022],["  ",0.02]],20,34],[[["-",0.295],[" ",0.276],[",",0.233],[".",0.11]],[[" weak",0.105],[" if",0.085],[" any",0.08],[" transformation",0.059]],13,61],[[["-",0.843],[".",0.056],[" ",0.042],[",",0.028]],[[" past",0.286],[" structure",0.075],[" raising",0.066],[" action",0.062]],10,61],[[["-",0.866],[" ",0.062],[" (",0.028],[".",0.026]],[[" home",0.11],[" walking",0.09],[" past",0.07],[" a",0.056]],8,3],[[["-",0.557],[".",0.181],[",",0.135],[" (",0.06]],[[" shopping",0.6],[" general",0.185],[" grocery",0.02],[" navigation",0.015]],8,200],[[[" ",0.463],[".",0.25],["-",0.173],[",",0.078]],[[" baking",0.353],[" cooking",0.059],[" fresh",0.051],[" shaking",0.048]],5,43],[[[" ",0.643],[".",0.145],["-",0.144],[",",0.031]],[[" #",0.073],[" cong",0.064],[" Tom",0.038],[" person",0.025]],5,7176],[[[" ",0.707],[" (",0.083],["-",0.082],[".",0.06]],[[" hope",0.132],[" this",0.101],[" [",0.042],[" \"",0.042]],5,27],[[[" ",0.76],[".",0.086],["-",0.076],[" (",0.037]],[[" food",0.122],[" \"",0.055],[" one",0.045],[" a",0.037]],5,3],[[[" ",0.633],["es",0.113],[".",0.111],["-",0.103]],[[" ",0.176],[" \"",0.14],[" one",0.074],[" food",0.059]],8,4],[[[" ",0.836],["-",0.064],["es",0.049],[".",0.027]],[[" \"",0.103],[" a",0.1],[" one",0.043],[" ",0.04]],9,1],[[[" ",0.868],[".",0.084],["-",0.018],[" (",0.016]],[[" \"",0.155],[" using",0.09],[" ",0.064],[" a",0.042]],6,3],[[[" ",0.95],[".",0.037],[",",0.004],["-",0.004]],[[" \"",0.217],[" #",0.058],[" '",0.045],[" ",0.037]],5,4],[[[" ",0.864],[".",0.085],["-",0.017],[" (",0.015]],[[" the",0.109],[" ",0.038],[" a",0.036],[" baking",0.029]],5,2],[[[" ",0.488],[".",0.352],[",",0.066],[" (",0.031]],[[" [",0.078],[" a",0.073],[" ",0.071],[" using",0.041]],5,1],[[[" ",0.62],[" (",0.141],[".",0.112],["-",0.08]],[[" using",0.115],[" [",0.055],[" the",0.021],[" baking",0.019]],7,28],[[[" ",0.591],["-",0.35],[".",0.029],[" (",0.01]],[[" [",0.086],[" {",0.063],[" \"",0.056],[" **",0.049]],11,23],[[["-",0.505],[" ",0.423],[" (",0.016],[".",0.011]],[[" the",0.074],[" ",0.069],[" this",0.051],[" pizza",0.042]],6,13],[[[" ",0.821],["-",0.163],[" (",0.01],[" a",0.001]],[[" *",0.066],[" ",0.065],[" one",0.051],[" (",0.038]],3,148],[[[" ",0.912],[" \"",0.038],[" a",0.018],["-",0.012]],[[" *",0.425],[" \"",0.107],[" {",0.059],[" `",0.03]],2,172],[[[" A",0.523],[" ",0.259],[" \"",0.078],[" a",0.051]],[[" \"",0.259],[" *",0.049],[" sum",0.03],[" [",0.029]],3,386],[[[" A",0.263],[" S",0.096],[" \"",0.084],[" F",0.082]],[[" b",0.141],[" \"",0.062],[" sum",0.057],[" add",0.045]],7,56],[[[" A",0.304],[" B",0.105],[" \"",0.087],[" S",0.066]],[[" sum",0.084],[" value",0.073],[" b",0.066],[" average",0.043]],6,85],[[[" a",0.998],["a",0.002],[" A",0.0],[" b",0.0]],[[" a",0.959],[" A",0.007],[" b",0.005],[" sum",0.003]],0,0],[[[" a",0.991],["a",0.008],[" f",0.0],[" b",0.0]],[[" a",0.785],[" sum",0.085],[" b",0.014],[" max",0.012]],0,0],[[[" a",0.818],[" b",0.034],["a",0.027],[" f",0.025]],[[" a",0.524],[" sum",0.08],[" c",0.072],[" add",0.053]],0,0],[[[" a",0.837],[" '",0.019],[" (",0.018],[" \"",0.018]],[[" a",0.837],[" '",0.019],[" (",0.018],[" \"",0.018]],0,0]]}];
  const b = frame(root, 'Read the stream of SmolLM2-135M at any depth', 'real numbers, precomputed with this post\'s first code example');
  let pi = 0, lens = 0;
  const r = row(b);
  const pb = D.map((d, i) => btn(r, d.p.replace(/\n.*/s, ' …').slice(0, 24) + (d.p.length > 24 ? '…' : ''), () => { pi = i; draw(); }));
  const r2 = row(b);
  const lb = ['logit lens', 'affine lens'].map((t, i) => btn(r2, t, () => { lens = i; draw(); }));
  const c = controls(b);
  const dep = slider(c, { label: 'Depth: ', min: 0, max: 30, step: 1, value: 24,
    fmt: (v) => (v === 0 ? 'embedding' : v === 30 ? 'model output' : 'after block ' + v) }, draw);
  const P = plot(b, { w: 640, h: 190, xr: [0, 30], yr: [0, 5], xl: 'depth (block)', yl: 'log10 rank + 1',
    xt: [0, 5, 10, 15, 20, 25, 30], yt: [0, 1, 2, 3, 4, 5], label: 'rank of the answer at each depth under both lenses' });
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    pb.forEach((x, i) => { x.className = i === pi ? 'on' : ''; });
    lb.forEach((x, i) => { x.className = i === lens ? 'on' : ''; });
    const d = D[pi], row_ = d.r[dep.v];
    P.clear();
    P.line(d.r.map((q, k) => [k, Math.log10(q[2] + 1)]), 'indigo', { dash: '5 4' });
    P.line(d.r.map((q, k) => [k, Math.log10(q[3] + 1)]), 'ochre');
    P.vline(dep.v, 'madder');
    P.text(6, 0.5, 'dashed: logit lens   solid: affine lens');
    const top = row_[lens];
    show(top.map(([t, v]) => ({ label: JSON.stringify(t), value: v, text: pct(v, 1), color: t === d.a ? 'ochre' : 'indigo' })));
    const rank = row_[2 + lens];
    st([['Model\'s answer', JSON.stringify(d.a)], ['Rank under this lens', rank === 0 ? 'top' : rank.toLocaleString('en-GB')], ['Other lens', row_[3 - lens] === 0 ? 'top' : row_[3 - lens].toLocaleString('en-GB')]]);
    out('At ' + (dep.v === 0 ? 'the embedding' : dep.v === 30 ? 'the output' : 'block ' + dep.v) + ' the ' + ['logit', 'affine'][lens] + ' lens puts <b>' + JSON.stringify(top[0][0]) + '</b> first. ' +
      (rank === 0 ? 'That is the model\'s final answer.' : 'The final answer, ' + JSON.stringify(d.a) + ', is ' + rank.toLocaleString('en-GB') + ' places down.') +
      (dep.v < 20 ? ' In the middle of the network both lenses are nearly blind on these prompts.' : row_[3] < row_[2] ? ' The affine lens reads the answer earlier, but it is a probe with 332,352 weights per block and may add computation of its own.' : ''));
  }
  draw();
});

reg('probing-control', (root) => {
  const b = frame(root, 'Can a probe fit random labels?', 'toy data: two Gaussian classes, one informative dimension');
  const c = controls(b);
  const dim = slider(c, { label: 'Dimensions of the activation: ', min: 2, max: 160, step: 2, value: 120 }, draw);
  const nn = slider(c, { label: 'Training examples: ', min: 10, max: 200, step: 2, value: 60 }, draw);
  const sig = slider(c, { label: 'Signal (gap between class means): ', min: 0, max: 3, step: 0.1, value: 1.5, fmt: (v) => fmt(v, 1) }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function data(n, d, s, r) {
    const X = [], y = [];
    for (let i = 0; i < n; i++) {
      const lab = i % 2, x = [];
      for (let j = 0; j < d; j++) x.push(RL.randn(r));
      x[0] += (lab ? 1 : -1) * s / 2;
      x.push(1); X.push(x); y.push(lab ? 1 : -1);
    }
    return [X, y];
  }
  function fit(X, y) {             // ridge least squares on +-1 targets: (XtX + lam I) w = Xt y
    const m = X[0].length, A = [], v = [];
    for (let i = 0; i < m; i++) { A.push(new Array(m).fill(0)); v.push(0); }
    X.forEach((x, k) => { for (let i = 0; i < m; i++) { v[i] += x[i] * y[k]; for (let j = i; j < m; j++) A[i][j] += x[i] * x[j]; } });
    for (let i = 0; i < m; i++) { A[i][i] += 1e-3; for (let j = 0; j < i; j++) A[i][j] = A[j][i]; }
    for (let i = 0; i < m; i++) {  // Gaussian elimination (A is positive definite)
      for (let k = i + 1; k < m; k++) { const f = A[k][i] / A[i][i]; if (!f) continue; for (let j = i; j < m; j++) A[k][j] -= f * A[i][j]; v[k] -= f * v[i]; }
    }
    const w = new Array(m).fill(0);
    for (let i = m - 1; i >= 0; i--) { let s = v[i]; for (let j = i + 1; j < m; j++) s -= A[i][j] * w[j]; w[i] = s / A[i][i]; }
    return w;
  }
  const acc = (X, y, w) => X.filter((x, k) => Math.sign(x.reduce((s, xi, i) => s + xi * w[i], 0)) === y[k]).length / X.length;
  function draw() {
    const d = dim.v, n = nn.v, r = rng(7);
    const [X, y] = data(n, d, sig.v, r), [Xt, yt] = data(400, d, sig.v, r);
    const ysh = y.slice(); for (let i = ysh.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ysh[i], ysh[j]] = [ysh[j], ysh[i]]; }
    const w = fit(X, y), ws = fit(X, ysh);
    const a = [acc(X, y, w), acc(Xt, yt, w), acc(X, ysh, ws), acc(Xt, yt, ws)];
    show([
      { label: 'real labels, training', value: a[0], text: pct(a[0]), color: 'sage' },
      { label: 'real labels, held out', value: a[1], text: pct(a[1]), color: 'sage' },
      { label: 'shuffled labels, training', value: a[2], text: pct(a[2]), color: 'madder' },
      { label: 'shuffled labels, held out', value: a[3], text: pct(a[3]), color: 'madder' },
    ]);
    st([['Parameters (dims + bias)', String(d + 1)], ['Training examples', String(n)], ['Selectivity (held out)', fmt(100 * (a[1] - a[3]), 0) + ' points']]);
    out((d + 1 >= n ? 'The probe has at least as many parameters as training examples, so it fits <b>shuffled</b> labels at ' + pct(a[2]) + ' on its training set. '
      : 'With more examples than parameters, the shuffled probe can only reach ' + pct(a[2]) + ' on its training set. ') +
      'Held out, the shuffled probe sits near chance (' + pct(a[3]) + ') and the real one reaches ' + pct(a[1]) + '. ' +
      (sig.v < 0.3 ? 'With no signal, even real labels give nothing held out: a high training score here would be pure memorisation.' : 'Only the held-out gap between the two says anything about the representation.'));
  }
  draw();
});
}

/* attribution */
{
/* I03. Four attribution methods on a two-input toy function, with the integrated-gradients step count. Toy functions, exact maths. */
reg('attribution-toy', (root) => {
  const b = frame(root, 'Four answers to "which input mattered?"', 'toy functions, baseline (0, 0)');
  const F = {
    'capped sum: min(1, x1 + x2)': {
      f: (a, c) => Math.min(1, a + c),
      g: (a, c) => (a + c < 1 ? [1, 1] : [0, 0]),
      note: 'Past the cap the function is flat: gradients see nothing, and with both inputs high each is redundant given the other, so occlusion sees nothing either.',
    },
    'product: x1 · x2': {
      f: (a, c) => a * c,
      g: (a, c) => [c, a],
      note: 'Each input matters only together with the other. Gradient × input and occlusion both hand the whole interaction to each input and so count it twice.',
    },
    'weighted sum: 0.6 x1 + 0.3 x2': {
      f: (a, c) => 0.6 * a + 0.3 * c,
      g: () => [0.6, 0.3],
      note: 'For a linear function every method agrees and every method adds up. The disagreements come from curvature and interaction.',
    },
  };
  let which = Object.keys(F)[0];
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const c = controls(b);
  const s1 = slider(c, { label: 'x1 = ', min: 0, max: 2, step: 0.05, value: 1, fmt: (v) => fmt(v, 2) }, draw);
  const s2 = slider(c, { label: 'x2 = ', min: 0, max: 2, step: 0.05, value: 1, fmt: (v) => fmt(v, 2) }, draw);
  const sm = slider(c, { label: 'IG steps m = ', min: 1, max: 64, step: 1, value: 4 }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function ig(fn, x1, x2, m) {          // midpoint Riemann sum on the straight path from (0, 0)
    let a1 = 0, a2 = 0;
    for (let k = 0; k < m; k++) {
      const al = (k + 0.5) / m, gr = fn.g(al * x1, al * x2);
      a1 += gr[0] / m; a2 += gr[1] / m;
    }
    return [a1 * x1, a2 * x2];
  }
  function draw() {
    chips.innerHTML = '';
    Object.keys(F).forEach((k) => {
      const chip = el('button', { type: 'button', class: 'chip' + (k === which ? ' pass' : '') }, k);
      chip.addEventListener('click', () => { which = k; draw(); });
      chips.append(chip);
    });
    const fn = F[which], x1 = s1.v, x2 = s2.v, m = sm.v;
    const total = fn.f(x1, x2) - fn.f(0, 0);
    const g = fn.g(x1, x2), gxi = [g[0] * x1, g[1] * x2];
    const occ = [fn.f(x1, x2) - fn.f(0, x2), fn.f(x1, x2) - fn.f(x1, 0)];
    const igm = ig(fn, x1, x2, m), ige = ig(fn, x1, x2, 4000);
    const shap = [0.5 * ((fn.f(x1, 0) - fn.f(0, 0)) + (fn.f(x1, x2) - fn.f(0, x2))), 0.5 * ((fn.f(0, x2) - fn.f(0, 0)) + (fn.f(x1, x2) - fn.f(x1, 0)))];
    const rows = [['gradient × input', gxi, 'ochre'], ['occlusion', occ, 'madder'], ['IG, ' + m + ' steps', igm, 'indigo'], ['Shapley value', shap, 'sage']];
    const mx = Math.max(1, ...rows.flatMap((r) => r[1].map(Math.abs)));
    const items = [];
    rows.forEach(([lab, v, col]) => {
      items.push({ label: lab + ': x1', value: v[0], text: fmt(v[0], 2), color: col });
      items.push({ label: lab + ': x2', value: v[1], text: fmt(v[1], 2), color: col });
    });
    show(items, mx);
    const sum = (v) => v[0] + v[1];
    const err = Math.abs(total) > 1e-9 ? (sum(igm) - total) / Math.abs(total) : 0;
    st([['f(x) − f(0)', fmt(total, 2)], ['Sum, gradient × input', fmt(sum(gxi), 2)], ['Sum, occlusion', fmt(sum(occ), 2)],
      ['Sum, IG (error)', fmt(sum(igm), 2) + ' (' + (err >= 0 ? '+' : '') + pct(err, 0) + ')'], ['IG with many steps', fmt(ige[0], 2) + ', ' + fmt(ige[1], 2)]]);
    out(fn.note + ' ' + (Math.abs(err) > 0.02
      ? 'With ' + m + ' steps the IG sum is off by ' + pct(Math.abs(err), 0) + ': raise m until it matches f(x) − f(0).'
      : 'Integrated gradients and Shapley values both add up to f(x) − f(0).'));
  }
  draw();
});
}

/* patching */
{
/* I04. Denoising and noising on a two-component toy: an OR, an AND, and a main path with a backup. Toy functions, exact maths. */
reg('patching-andor', (root) => {
  const b = frame(root, 'Denoising and noising disagree', 'toy model: two components A and B, clean = 1, corrupted = 0');
  const M = {
    'OR: either is enough': {
      f: (a, c) => Math.max(a, c),
      note: 'Either component alone restores the output, so denoising finds both. Removing one leaves the other, so noising one at a time finds neither.',
    },
    'AND: both are needed': {
      f: (a, c) => Math.min(a, c),
      note: 'One component alone restores nothing, so denoising one at a time finds neither. Removing either breaks the output, so noising finds both.',
    },
    'backup: B steps in when A is off': {
      f: (a, c, s) => a + (1 - a) * s * c,
      note: 'A does the job; B only acts when A is missing. Noising B costs nothing, so B looks irrelevant, and noising A understates A because B covers for it. Denoising shows B can carry most of the answer.',
    },
  };
  let which = Object.keys(M)[0];
  const chips = el('div', { class: 'chips' }); b.append(chips);
  const c = controls(b);
  const ss = slider(c, { label: 'backup strength s = ', min: 0, max: 1, step: 0.05, value: 0.8, fmt: (v) => fmt(v, 2) }, draw);
  const show = bars(b, 1), st = stats(b), out = readout(b);
  function draw() {
    chips.innerHTML = '';
    Object.keys(M).forEach((k) => {
      const chip = el('button', { type: 'button', class: 'chip' + (k === which ? ' pass' : '') }, k);
      chip.addEventListener('click', () => { which = k; draw(); });
      chips.append(chip);
    });
    const s = ss.v, f = (a, cc) => M[which].f(a, cc, s);
    const clean = f(1, 1), corr = f(0, 0), gap = clean - corr;
    const den = { A: f(1, 0), B: f(0, 1), 'A and B': f(1, 1) };
    const noi = { A: f(0, 1), B: f(1, 0), 'A and B': f(0, 0) };
    const items = [];
    Object.keys(den).forEach((k) => {
      const r = (den[k] - corr) / gap, n = (clean - noi[k]) / gap;
      items.push({ label: 'denoise ' + k + ' (restored)', value: r, text: pct(r, 0), color: 'sage' });
      items.push({ label: 'noise ' + k + ' (lost)', value: n, text: pct(n, 0), color: 'madder' });
    });
    show(items, 1);
    st([['clean output', fmt(clean, 2)], ['corrupted output', fmt(corr, 2)], ['denoise A, B', pct((den.A - corr) / gap, 0) + ', ' + pct((den.B - corr) / gap, 0)],
      ['noise A, B', pct((clean - noi.A) / gap, 0) + ', ' + pct((clean - noi.B) / gap, 0)]]);
    out(M[which].note + (which.startsWith('backup') ? ' The strength slider sets how much of the answer B can carry alone.' : ''));
  }
  draw();
});
}
})();
