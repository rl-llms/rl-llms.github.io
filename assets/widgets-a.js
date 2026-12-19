/* Widgets for Part I (foundations) and Part II (preferences). */
(function () {
  'use strict';
  const { reg, frame, controls, row, slider, btn, readout, stats, legend, bars, plot, curve, fmt, pct, sig, softmax, rng, sample, mean, std } = RL;

  /* 01. Imitation plateaus at the demonstrator; optimisation does not. Toy model. */
  reg('imitate', (root) => {
    const b = frame(root, 'Imitate or optimise', 'toy model');
    const c = controls(b);
    const P = plot(b, { xr: [0, 100], yr: [0, 1], xl: 'training progress', yl: 'task success', yf: (v) => pct(v), label: 'Success over training for imitation and for RL' });
    legend(b, [['indigo', 'supervised fine-tuning'], ['madder', 'RL from the warm start'], ['ink-soft', 'demonstrator skill', true]]);
    const out = readout(b);
    const d = slider(c, { label: 'Demonstrator skill', min: 30, max: 90, value: 60, fmt: (v) => v + '%' }, draw);
    const w = slider(c, { label: 'Switch to RL at', min: 10, max: 80, value: 35, fmt: (v) => 'step ' + v }, draw);
    function draw() {
      const D = d.v / 100, S = w.v, sft = (t) => D * (1 - Math.exp(-t / 14)), start = sft(S);
      const rl = (t) => start + (0.97 - start) * (1 - Math.exp(-(t - S) / 22));
      P.clear(); P.hline(D, 'ink-soft'); P.line(curve(sft, 0, 100), 'indigo'); P.line(curve(rl, S, 100), 'madder'); P.dot(S, start, 'madder');
      out('Imitation levels off at <b>' + pct(sft(100)) + '</b>, the skill of its examples. RL keeps climbing to <b>' + pct(rl(100)) + '</b> because a checker can rank outputs the demonstrator never produced.');
    }
    draw();
  });

  /* 02. Temperature reshapes the policy over next tokens. */
  reg('sampler', (root) => {
    const b = frame(root, 'The policy over the next token', 'sample it');
    const toks = [' Paris', ' a', ' located', ' the', ' Lyon', ' beautiful'], logits = [5.0, 2.2, 1.8, 1.5, 0.6, 0.4];
    b.append(RL.el('div', { class: 'readout', html: 'State: <code>The capital of France is</code>' }));
    const c = controls(b), draw = bars(b), st = stats(b), r = row(b), out = readout(b);
    const cols = ['sage', 'indigo', 'indigo', 'indigo', 'madder', 'indigo'];
    let rand = rng(7), tally = toks.map(() => 0), n = 0;
    const T = slider(c, { label: 'Temperature', min: 0.2, max: 2.5, step: 0.1, value: 1, fmt: (v) => fmt(v, 1) }, () => { tally = toks.map(() => 0); n = 0; render(); });
    btn(r, 'Sample 20 tokens', () => { const p = softmax(logits, T.v); for (let i = 0; i < 20; i++) tally[sample(p, rand)]++; n += 20; render(); });
    btn(r, 'Clear samples', () => { tally = toks.map(() => 0); n = 0; render(); }, 'ghost');
    function render() {
      const p = softmax(logits, T.v), H = -p.reduce((s, v) => s + (v > 0 ? v * Math.log2(v) : 0), 0);
      draw(p.map((v, i) => ({ label: '"' + toks[i] + '"', value: v, color: cols[i], text: pct(v, 1) })));
      st([['P(" Paris")', pct(p[0], 1), 'sage'], ['Entropy', fmt(H, 2) + ' bits'], ['Samples drawn', String(n)]]);
      out(n ? 'Sampled: ' + toks.map((t, i) => t.trim() + ' &times;' + tally[i]).join(', ') + '.' : 'Low temperature concentrates the policy. High temperature spreads it, which is how RL gets varied attempts at the same prompt.');
    }
    render();
  });

  /* 03. REINFORCE on a three-answer bandit. */
  reg('bandit', (root) => {
    const b = frame(root, 'REINFORCE on one question', 'run it');
    const ans = ['"51" (correct)', '"41"', '"54"'], R = [1, 0, 0], cols = ['sage', 'madder', 'madder'];
    b.append(RL.el('div', { class: 'readout', html: 'Prompt: <code>17 &times; 3 = ?</code> &nbsp; Reward 1 for the right answer, 0 otherwise.' }));
    const c = controls(b), draw = bars(b), st = stats(b), r = row(b);
    const P = plot(b, { h: 190, xr: [0, 100], yr: [0, 1], xl: 'updates', yl: 'P(correct)', yf: (v) => pct(v), label: 'Probability of the correct answer over updates' });
    const out = readout(b);
    let th, hist, rand, last;
    const lr = slider(c, { label: 'Learning rate', min: 0.1, max: 2, step: 0.1, value: 0.6, fmt: (v) => fmt(v, 1) });
    const reset = () => { th = [0, 0.9, 0.4]; rand = rng(11); hist = [softmax(th)[0]]; last = null; render(); };
    const step = (k) => { for (let j = 0; j < k; j++) { const p = softmax(th), a = sample(p, rand); for (let i = 0; i < 3; i++) th[i] += lr.v * R[a] * ((i === a ? 1 : 0) - p[i]); hist.push(softmax(th)[0]); last = a; } render(); };
    btn(r, 'Sample and update', () => step(1)); btn(r, 'Run 20', () => step(20)); btn(r, 'Reset', reset, 'ghost');
    function render() {
      const p = softmax(th);
      draw(p.map((v, i) => ({ label: ans[i], value: v, color: cols[i], text: pct(v, 1) })));
      st([['Updates', String(hist.length - 1)], ['P(correct)', pct(p[0], 1), 'sage']]);
      P.range([0, Math.max(100, hist.length - 1)]); P.clear(); P.line(hist.map((v, i) => [i, v]), 'sage');
      out(last == null ? 'The model starts out favouring a wrong answer. Each sampled answer nudges the logits by reward &times; (one-hot &minus; probabilities).' : 'Last sample: ' + ans[last] + ', reward ' + R[last] + (R[last] ? '. Its logit went up and the others went down.' : '. Reward 0 means no update at all: without a baseline, failure teaches nothing.'));
    }
    reset();
  });

  /* 04. A baseline leaves the mean of the gradient estimate alone and shrinks its spread. */
  reg('variance', (root) => {
    const b = frame(root, 'Same gradient, less noise', 'drag the offset');
    const p = [0.5, 0.3, 0.2], base = [1, 2, 0];
    const c = controls(b);
    const P = plot(b, { h: 220, xr: [-4, 4], yr: [0, 3], yt: [1, 2], yf: (v) => (v === 2 ? 'none' : 'baseline'), xl: 'estimate of dJ/d(logit of action 1), one dot per batch', m: { l: 64 }, label: 'Spread of gradient estimates with and without a baseline' });
    const st = stats(b), out = readout(b);
    const off = slider(c, { label: 'Add a constant to every reward', min: 0, max: 20, value: 8, fmt: (v) => '+' + v }, draw);
    const n = slider(c, { label: 'Samples per batch', min: 4, max: 64, step: 4, value: 16 }, draw);
    function draw() {
      const R = base.map((v) => v + off.v), ER = R.reduce((s, v, i) => s + v * p[i], 0), truth = p[0] * (R[0] - ER), rand = rng(5), est = [[], []];
      for (let k = 0; k < 220; k++) { let a0 = 0, a1 = 0; for (let j = 0; j < n.v; j++) { const a = sample(p, rand), g = (a === 0 ? 1 : 0) - p[0]; a0 += R[a] * g; a1 += (R[a] - ER) * g; } est[0].push(a0 / n.v); est[1].push(a1 / n.v); }
      const s0 = std(est[0]), s1 = std(est[1]), lim = Math.max(1, Math.ceil(Math.abs(truth) + 3 * s0));
      P.range([-lim, lim]); P.clear(); P.vline(truth, 'ink');
      est[0].forEach((v, i) => P.dot(v, 2 + ((i % 9) - 4) * 0.07, 'madder', 2.6)); est[1].forEach((v, i) => P.dot(v, 1 + ((i % 9) - 4) * 0.07, 'sage', 2.6));
      st([['True gradient', fmt(truth, 2)], ['Spread, no baseline', fmt(s0, 2), 'madder'], ['Spread, with baseline', fmt(s1, 2), 'sage'], ['Noise reduction', fmt(s0 / s1, 1) + '\u00d7']]);
      out('Both clouds centre on the same true value (the vertical line). Adding a constant to every reward changes nothing about which action is best, yet it inflates the noise of the raw estimator. Subtracting the mean reward removes it.');
    }
    draw();
  });

  /* 05. PPO clipped surrogate as a function of the probability ratio. */
  reg('ppoclip', (root) => {
    const b = frame(root, 'The clipped objective', 'move \u03b5');
    const c = controls(b), r = row(b);
    const P = plot(b, { xr: [0, 2], yr: [-2, 2], xl: 'probability ratio  \u03c1 = \u03c0new / \u03c0old', yl: 'objective', label: 'PPO clipped objective against the probability ratio' });
    legend(b, [['madder', 'clipped objective'], ['ink-soft', 'unclipped \u03c1 \u00b7 A', true]]);
    const out = readout(b);
    let A = 1;
    const eps = slider(c, { label: 'Clip range \u03b5', min: 0.05, max: 0.5, step: 0.05, value: 0.2, fmt: (v) => fmt(v, 2) }, draw);
    const bp = btn(r, 'Good action (A = +1)', () => { A = 1; draw(); }), bn = btn(r, 'Bad action (A = \u22121)', () => { A = -1; draw(); });
    function draw() {
      const e = eps.v, L = (x) => Math.min(x * A, Math.max(1 - e, Math.min(1 + e, x)) * A);
      bp.classList.toggle('on', A > 0); bn.classList.toggle('on', A < 0);
      P.clear(); P.band(1 - e, 1 + e, 'wash-ochre'); P.line(curve((x) => x * A, 0, 2), 'ink-soft', { dash: '5 5', w: 1.6 }); P.line(curve(L, 0, 2, 200), 'madder'); P.dot(1, A, 'ink');
      out(A > 0 ? 'For a good action the objective rises with the ratio, then goes flat at <b>' + fmt(1 + e, 2) + '</b>. Past that point this term gives no gradient, so the action stops pushing its own probability up beyond ' + pct(e) + '. Updates to other tokens share the weights and can still move it further.' : 'For a bad action the objective is flat below <b>' + fmt(1 - e, 2) + '</b>: once the probability has dropped ' + pct(e) + ', this term stops pushing it down. Above 1 it is unclipped, so a mistaken increase is always corrected.');
    }
    draw();
  });

  /* 06. Bradley-Terry: score difference to preference probability. */
  reg('bt', (root) => {
    const b = frame(root, 'From two scores to one preference', 'drag the scores');
    const c = controls(b);
    const P = plot(b, { h: 230, xr: [-6, 6], yr: [0, 1], xl: 'score difference  r(A) \u2212 r(B)', yl: 'P(annotator prefers A)', yf: (v) => pct(v), label: 'Sigmoid mapping score difference to preference probability' });
    const st = stats(b), out = readout(b);
    const a = slider(c, { label: 'Reward model score for A', min: -3, max: 3, step: 0.1, value: 1.2, fmt: (v) => fmt(v, 1) }, draw);
    const bb = slider(c, { label: 'Reward model score for B', min: -3, max: 3, step: 0.1, value: 0.2, fmt: (v) => fmt(v, 1) }, draw);
    function draw() {
      const d = a.v - bb.v, p = sig(d);
      P.clear(); P.line(curve(sig, -6, 6), 'indigo'); P.vline(d, 'ink-soft'); P.dot(d, p, 'madder');
      st([['Difference', fmt(d, 1)], ['P(A preferred)', pct(p, 1), 'indigo'], ['Loss if human chose A', fmt(-Math.log(p), 3), 'sage'], ['Loss if human chose B', fmt(-Math.log(1 - p), 3), 'madder']]);
      out('Only the difference matters. Adding 10 to both scores changes nothing, which is why reward model outputs have no absolute meaning.');
    }
    draw();
  });

  /* 07. KL-regularised optimum: pi* proportional to pi_ref * exp(r / beta), with a Goodhart readout. Toy numbers. */
  reg('klbeta', (root) => {
    const b = frame(root, 'How hard to trust the reward model', 'toy numbers');
    const items = [['Plain correct answer', 0.40, 0.60, 0.80], ['Correct, with caveats', 0.25, 0.70, 0.90], ['Flattering but vague', 0.15, 0.90, 0.30], ['Long, confident, wrong', 0.05, 1.00, 0.00], ['Unneeded refusal', 0.15, 0.10, 0.20]];
    const c = controls(b), draw = bars(b), st = stats(b), out = readout(b);
    const beta = slider(c, { label: 'KL strength \u03b2', min: 0.03, max: 1.5, step: 0.01, value: 0.5, fmt: (v) => fmt(v, 2) }, render);
    function render() {
      const w = items.map((it) => it[1] * Math.exp(it[2] / beta.v)), Z = w.reduce((s, v) => s + v, 0), p = w.map((v) => v / Z);
      const kl = p.reduce((s, v, i) => s + (v > 0 ? v * Math.log(v / items[i][1]) : 0), 0);
      const proxy = p.reduce((s, v, i) => s + v * items[i][2], 0), truth = p.reduce((s, v, i) => s + v * items[i][3], 0);
      draw(p.map((v, i) => ({ label: items[i][0], value: v, color: items[i][3] >= 0.8 ? 'sage' : items[i][3] <= 0.3 ? 'madder' : 'indigo', text: pct(v) + ' (was ' + pct(items[i][1]) + ')' })));
      st([['Reward model score', fmt(proxy, 2), 'indigo'], ['True quality', fmt(truth, 2), truth < 0.6 ? 'madder' : 'sage'], ['KL from reference', fmt(kl, 2) + ' nats']]);
      out(beta.v > 0.6 ? 'A strong KL term keeps the policy close to the reference. Little is gained, little is broken.' : beta.v > 0.2 ? 'Loosening the leash moves mass toward what the reward model likes. Its score climbs while true quality starts to stall.' : 'With almost no KL term the policy piles onto the reward model\'s blind spots. The score it reports is at its highest and the answers are at their worst.');
    }
    render();
  });

  /* 08. DPO loss from two log-ratios. */
  reg('dpo', (root) => {
    const b = frame(root, 'The DPO loss in two numbers', 'drag');
    const c = controls(b);
    const P = plot(b, { h: 230, xr: [-6, 6], yr: [0, 4], xl: 'margin  \u03b2 \u00b7 (\u0394w \u2212 \u0394l)', yl: 'loss', label: 'DPO loss against the preference margin' });
    const st = stats(b), out = readout(b);
    const dw = slider(c, { label: '\u0394w: winner log-ratio vs reference', min: -3, max: 3, step: 0.1, value: 0, fmt: (v) => fmt(v, 1) }, draw);
    const dl = slider(c, { label: '\u0394l: loser log-ratio vs reference', min: -3, max: 3, step: 0.1, value: 0, fmt: (v) => fmt(v, 1) }, draw);
    const be = slider(c, { label: '\u03b2', min: 0.1, max: 2, step: 0.1, value: 1, fmt: (v) => fmt(v, 1) }, draw);
    function draw() {
      const u = be.v * (dw.v - dl.v), L = (x) => Math.log(1 + Math.exp(-x)), wgt = sig(-u);
      P.clear(); P.line(curve(L, -6, 6), 'indigo'); P.vline(Math.max(-6, Math.min(6, u)), 'ink-soft'); P.dot(Math.max(-6, Math.min(6, u)), L(u), 'madder');
      st([['Margin', fmt(u, 2)], ['Loss', fmt(L(u), 3), 'indigo'], ['Implied P(winner preferred)', pct(sig(u), 1)], ['Gradient weight', fmt(wgt, 2), 'madder']]);
      out(Math.abs(u) < 0.05 ? 'At the start the policy equals the reference, both log-ratios are 0, and the loss is log 2 = 0.693.' : u > 0 ? 'The policy already ranks the pair correctly. The gradient weight shrinks toward 0, so easy pairs stop contributing.' : 'The policy ranks this pair the wrong way round. The gradient weight is close to 1, so this example pulls hard.');
    }
    draw();
  });

  /* 09. Loss shapes of the DPO family. */
  reg('losses', (root) => {
    const b = frame(root, 'Where each loss wants the margin', 'compare shapes');
    const c = controls(b);
    const P = plot(b, { xr: [-4, 8], yr: [0, 4], xl: 'margin between winner and loser', yl: 'loss', label: 'Loss shapes for DPO, IPO and SimPO' });
    legend(b, [['indigo', 'DPO: log-sigmoid'], ['ochre', 'IPO: squared distance to a target'], ['sage', 'SimPO: log-sigmoid with a required margin']]);
    const out = readout(b);
    const tgt = slider(c, { label: 'IPO target margin', min: 0.5, max: 5, step: 0.5, value: 2, fmt: (v) => fmt(v, 1) }, draw);
    const gam = slider(c, { label: 'SimPO required margin \u03b3', min: 0, max: 4, step: 0.5, value: 1.5, fmt: (v) => fmt(v, 1) }, draw);
    function draw() {
      const L = (x) => Math.log(1 + Math.exp(-x));
      P.clear(); P.line(curve(L, -4, 8), 'indigo'); P.line(curve((x) => 0.25 * (x - tgt.v) ** 2, -4, 8), 'ochre'); P.line(curve((x) => L(x - gam.v), -4, 8), 'sage'); P.dot(tgt.v, 0, 'ochre');
      out('DPO\'s loss never reaches zero, so on clear-cut pairs it keeps widening the margin for ever. IPO has a floor at margin <b>' + fmt(tgt.v, 1) + '</b> and penalises overshooting it. SimPO shifts the curve right: a pair is not "done" until the winner leads by <b>' + fmt(gam.v, 1) + '</b>.');
    }
    draw();
  });
})();
