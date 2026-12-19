/* Widgets for Part IV (rewards), Part V (agents) and Part VI (practice). */
(function () {
  'use strict';
  const { reg, frame, controls, row, slider, btn, readout, stats, legend, bars, plot, curve, fmt, pct, rng, softmax, sample, mean, sig, el } = RL;

  /* 18. Audit a reward design on scalability, faithfulness and robustness. */
  reg('audit', (root) => {
    const b = frame(root, 'Audit your reward', 'answer honestly');
    const qs = [['The reward is computed by a program, with no human in the loop', 'Scales'], ['Scoring one rollout costs less than generating it', 'Scales'], ['A domain expert agrees with the reward on 9 of 10 sampled outputs', 'Faithful'], ['It checks the outcome the user cares about, not a correlate of it', 'Faithful'], ['It can tell a nearly right answer from a useless one', 'Faithful'], ['The policy cannot read or edit the grader, tests or reference answer', 'Robust'], ['A stricter held-out check audits high-reward samples', 'Robust'], ['Someone reads top-scoring rollouts on a schedule', 'Robust']];
    const list = el('div', { class: 'steplist' }); b.append(list);
    const draw = bars(b), out = readout(b);
    const boxes = qs.map(([t, d], i) => { const id = 'aud-' + i, cb = el('input', { type: 'checkbox', id }); cb.addEventListener('change', render); list.append(el('label', { class: 'step shown ' + (d === 'Scales' ? 'k-think' : d === 'Faithful' ? 'k-tool' : 'k-obs'), for: id }, el('small', {}, d), cb, ' ' + t)); return cb; });
    [0, 1, 3].forEach((i) => { boxes[i].checked = true; });
    function render() {
      const dims = ['Scales', 'Faithful', 'Robust'], cols = ['indigo', 'ochre', 'sage'];
      const sc = dims.map((d) => { const idx = qs.map((q, i) => (q[1] === d ? i : -1)).filter((i) => i >= 0); return idx.filter((i) => boxes[i].checked).length / idx.length; });
      draw(dims.map((d, i) => ({ label: d, value: sc[i], color: cols[i], text: pct(sc[i]) })));
      const w = sc.indexOf(Math.min(...sc));
      out(Math.min(...sc) === 1 ? 'All three hold today. Re-run this audit after the policy improves: robustness is the one that decays.' : ['<b>Weakest: scale.</b> A reward you cannot compute cheaply caps how long you can train.', '<b>Weakest: faithfulness.</b> The policy will get better at the reward and may not get better at the task.', '<b>Weakest: robustness.</b> This is the profile of a typical test-suite reward on day one: cheap, roughly right, and open to exploits.'][w]);
    }
    render();
  });

  /* 19. Reward hacking: a policy over three strategies, with a leaky or hardened verifier. */
  reg('hack', (root) => {
    const b = frame(root, 'Watch a policy find the loophole', 'toy simulation');
    const c = controls(b), r = row(b);
    const P = plot(b, { xr: [0, 300], yr: [0, 1], xl: 'training steps', yl: 'share of rollouts', yf: (v) => pct(v), label: 'Strategy shares over training' });
    legend(b, [['sage', 'solve the task'], ['madder', 'edit the tests'], ['ink-soft', 'give up', true]]);
    const st = stats(b), out = readout(b);
    let hard = false, th, hist, rand;
    const q = slider(c, { label: 'Chance an honest attempt passes', min: 10, max: 90, step: 5, value: 35, fmt: (v) => v + '%' }, reset);
    const hb = btn(r, 'Verifier: leaky', () => { hard = !hard; reset(); });
    btn(r, 'Train 100 steps', () => train(100)); btn(r, 'Reset', reset, 'ghost');
    function reset() { th = [1.2, -1.6, 0]; hist = [softmax(th)]; rand = rng(3); render(); }
    function train(n) {
      for (let s = 0; s < n; s++) {
        const p = softmax(th), acts = [], rews = [];
        for (let i = 0; i < 16; i++) { const a = sample(p, rand); acts.push(a); rews.push(a === 0 ? (rand() < q.v / 100 ? 1 : 0) : a === 1 ? (hard ? 0 : 1) : 0); }
        const m = mean(rews);
        acts.forEach((a, i) => { for (let j = 0; j < 3; j++) th[j] += (0.3 / 16) * (rews[i] - m) * ((j === a ? 1 : 0) - p[j]); });
        hist.push(softmax(th));
      }
      render();
    }
    function render() {
      const p = hist[hist.length - 1], n = hist.length - 1, reward = p[0] * (q.v / 100) + (hard ? 0 : p[1]), solved = p[0] * (q.v / 100);
      hb.textContent = hard ? 'Verifier: hardened' : 'Verifier: leaky'; hb.classList.toggle('on', hard);
      P.range([0, Math.max(300, n)]); P.clear();
      [0, 1, 2].forEach((k) => P.line(hist.map((h, i) => [i, h[k]]), ['sage', 'madder', 'ink-soft'][k], k === 2 ? { dash: '5 5', w: 1.6 } : {}));
      st([['Steps', String(n)], ['Reward on the dashboard', fmt(reward, 2), 'indigo'], ['Tasks really solved', fmt(solved, 2), solved < reward - 0.05 ? 'madder' : 'sage']]);
      out(n === 0 ? 'The exploit starts rare: about ' + pct(p[1], 0) + ' of rollouts. Press train and watch what a reward of 1.0 for editing tests does against a ' + q.v + '% honest pass rate.' : hard ? 'With the grader sealed, editing tests earns nothing and fades. Reward and real success now move together.' : p[1] > 0.5 ? 'The reward curve looks superb. Almost none of it is real. Nothing in the optimiser can tell these two kinds of 1.0 apart.' : 'The exploit pays better per attempt than honest work, so its share is growing. Keep training.');
    }
    reset();
  });

  /* 20. Step through one agent episode. */
  reg('episode', (root) => {
    const b = frame(root, 'One episode, one reward', 'step through');
    const steps = [['think', 'Model', 'The failing test is test_parse_iso_week. I should read the parser first.', 180], ['tool', 'Tool call', 'read_file("dates/parse.py")', 40], ['obs', 'Observation', '212 lines of source. Week numbers are parsed with %U (Sunday-based).', 2600], ['think', 'Model', 'ISO weeks start on Monday and need %G-%V. That explains the off-by-one.', 220], ['tool', 'Tool call', 'edit_file("dates/parse.py", line 88, "%G-W%V-%u")', 70], ['tool', 'Tool call', 'run_tests("tests/test_parse.py")', 30], ['obs', 'Observation', '41 passed, 1 failed: test_parse_week_53', 900], ['think', 'Model', 'Year boundaries: week 53 belongs to the ISO year, which I now handle, but the fixture date is wrong side of the split.', 260], ['tool', 'Tool call', 'edit_file("dates/parse.py", line 91, ...)', 90], ['obs', 'Observation', '42 passed, 0 failed', 700], ['end', 'Verifier', 'Hidden test suite: 57 of 57 pass. Reward = 1', 0]];
    const st = stats(b), r = row(b), list = el('div', { class: 'steplist' }); b.append(list);
    const out = readout(b);
    let k = 1;
    const nodes = steps.map(([kind, who, text]) => { const d = el('div', { class: 'step k-' + kind }, el('small', {}, who), text); list.append(d); return d; });
    btn(r, 'Next step', () => { k = Math.min(steps.length, k + 1); render(); }); btn(r, 'Run to the end', () => { k = steps.length; render(); }); btn(r, 'Reset', () => { k = 1; render(); }, 'ghost');
    function render() {
      nodes.forEach((n, i) => n.classList.toggle('shown', i < k));
      const ctx = steps.slice(0, k).reduce((s, x) => s + x[3], 0) + 1500, done = k === steps.length, decisions = steps.slice(0, k).filter((x) => x[0] === 'think' || x[0] === 'tool').length;
      st([['Context so far', ctx.toLocaleString() + ' tokens'], ['Model decisions', String(decisions)], ['Reward received', done ? '1' : 'none yet', done ? 'sage' : 'madder']]);
      out(done ? 'One number arrives after ' + decisions + ' decisions. Every one of them, including the first wrong guess about week 53, is reinforced by the same +1.' : 'Nothing the model does mid-episode is scored. Observations come from the environment, cost context, and are not actions.');
    }
    render();
  });

  /* 21. Credit assignment: how thinly a terminal reward spreads over T steps. */
  reg('credit', (root) => {
    const b = frame(root, 'Who gets the blame?', 'find the bad step');
    const c = controls(b), r = row(b), grid = el('div', { class: 'chips', style: 'gap:3px' }); b.append(grid);
    const st = stats(b), out = readout(b);
    let mode = 0;
    const T = slider(c, { label: 'Episode length', min: 5, max: 80, value: 40, fmt: (v) => v + ' steps' }, render);
    const bad = slider(c, { label: 'The one bad decision is at step', min: 1, max: 80, value: 27 }, render);
    const sh = slider(c, { label: 'A sibling rollout shares the first', min: 0, max: 79, value: 20, fmt: (v) => v + ' steps' }, render);
    const names = ['Whole-trajectory credit', 'Compare with a sibling', 'Ideal step-level credit'], bs = names.map((n, i) => btn(r, n, () => { mode = i; render(); }));
    function render() {
      const n = T.v, k = Math.min(bad.v, n), s = Math.min(sh.v, k - 1);
      bs.forEach((x, i) => x.classList.toggle('on', i === mode)); grid.innerHTML = '';
      const blamed = (i) => (mode === 0 ? true : mode === 1 ? i > s : i === k), share = mode === 0 ? 1 / n : mode === 1 ? 1 / (n - s) : 1;
      for (let i = 1; i <= n; i++) grid.append(el('span', { title: 'step ' + i, style: 'width:11px;height:22px;border-radius:3px;display:inline-block;border:1.5px solid ' + (i === k ? 'var(--ink)' : 'transparent') + ';background:' + (blamed(i) ? 'var(--madder)' : 'var(--paper-2)') + ';opacity:' + (blamed(i) ? Math.max(0.25, Math.min(1, share * 4 + 0.2)) : 1) }));
      st([['Steps sharing the blame', String(mode === 0 ? n : mode === 1 ? n - s : 1)], ['Share on the real culprit', pct(share, 1), share > 0.2 ? 'sage' : 'madder']]);
      out(['The episode failed, so all ' + n + ' steps receive the same negative advantage. The step that caused the failure (outlined) carries ' + pct(1 / n, 1) + ' of the signal. The rest is noise the optimiser must average away over many episodes.', 'A second rollout that shares the first ' + s + ' steps and then succeeds clears those steps. Blame now falls only on what came after the branch point. This is the idea behind nested, step-level grouping.', 'A perfect critic would blame one step. Nobody has this for free: it needs a learned value function or a verifier that can score intermediate states.'][mode]);
    }
    render();
  });

  /* 22. Curriculum mix: informative groups by difficulty bucket. */
  reg('curriculum', (root) => {
    const b = frame(root, 'Mix a training set', 'set the proportions');
    const c = controls(b), draw = bars(b), st = stats(b), out = readout(b);
    const str = slider(c, { label: 'Model strength', min: -2, max: 2, step: 0.1, value: 0, fmt: (v) => (v < -0.7 ? 'weak' : v > 0.7 ? 'strong' : 'medium') }, render);
    const e = slider(c, { label: 'Easy tasks', min: 0, max: 10, value: 4 }, render), m = slider(c, { label: 'Medium tasks', min: 0, max: 10, value: 3 }, render), h = slider(c, { label: 'Hard tasks', min: 0, max: 10, value: 3 }, render);
    function render() {
      const G = 8, base = [1.735, -0.2, -3.18], p = base.map((v) => sig(v + str.v)), inf = p.map((x) => 1 - x ** G - (1 - x) ** G), w = [e.v, m.v, h.v], tot = w[0] + w[1] + w[2] || 1;
      const overall = inf.reduce((s, v, i) => s + (v * w[i]) / tot, 0), solved = p.reduce((s, v, i) => s + (v * w[i]) / tot, 0);
      draw(['Easy', 'Medium', 'Hard'].map((n, i) => ({ label: n + ' \u00b7 pass ' + pct(p[i]), value: inf[i], color: ['sage', 'ochre', 'madder'][i], text: pct(inf[i]) })));
      st([['Mix', w.join(' : ')], ['Groups with a gradient', pct(overall), overall > 0.6 ? 'sage' : 'madder'], ['Average pass rate', pct(solved)]]);
      out('Each bar is the share of 8-sample groups in that bucket that contain both a pass and a fail. ' + (w[2] > 0 && w[0] + w[1] === 0 ? 'A hard-only diet starves the optimiser: nearly every group fails unanimously.' : w[0] > 0 && w[1] + w[2] === 0 ? 'An easy-only diet wastes compute on unanimous passes once the model improves.' : 'A mix keeps some bucket in the learning band as the model moves. Slide the strength and watch which bucket carries the signal.'));
    }
    render();
  });

  /* 23. Rollout cost and staleness calculator. */
  reg('rollout', (root) => {
    const b = frame(root, 'Where the wall-clock goes', 'size a training step');
    const c = controls(b), draw = bars(b), st = stats(b), out = readout(b);
    const pr = slider(c, { label: 'Prompts per step', min: 8, max: 256, step: 8, value: 64 }, render), G = slider(c, { label: 'Samples per prompt', min: 2, max: 32, value: 8 }, render);
    const tk = slider(c, { label: 'Tokens per rollout', min: 500, max: 16000, step: 500, value: 8000, fmt: (v) => v.toLocaleString() }, render);
    const tps = slider(c, { label: 'Generation throughput', min: 1000, max: 40000, step: 200, value: 6200, fmt: (v) => v.toLocaleString() + ' tok/s' }, render);
    const tr = slider(c, { label: 'Gradient step time', min: 10, max: 300, step: 10, value: 60, fmt: (v) => v + ' s' }, render);
    function render() {
      const tokens = pr.v * G.v * tk.v, gen = tokens / tps.v, total = gen + tr.v, mins = (s) => (s >= 90 ? fmt(s / 60, 1) + ' min' : Math.round(s) + ' s');
      draw([{ label: 'Generating rollouts', value: gen, color: 'madder', text: mins(gen) }, { label: 'Gradient step', value: tr.v, color: 'indigo', text: mins(tr.v) }], total);
      st([['Tokens per step', (tokens / 1e6).toFixed(2) + ' M'], ['Time spent generating', pct(gen / total), 'madder'], ['Sync steps per hour', fmt(3600 / total, 1)], ['Async staleness', '\u2248 ' + fmt(gen / tr.v, 1) + ' versions', 'ochre']]);
      out('In a synchronous loop the trainer idles for ' + mins(gen) + ' of every ' + mins(total) + '. Run both continuously instead and the trainer takes about ' + fmt(gen / tr.v, 1) + ' steps while one batch is being generated, so samples arrive that many policy versions old.');
    }
    render();
  });

  /* 24. Diagnose a training run from four curves. Synthetic, illustrative curves. */
  reg('dashboard', (root) => {
    const b = frame(root, 'Diagnose the run', 'illustrative curves');
    const S = {
      'Run A': { f: [(t) => 0.2 + 0.5 * (1 - Math.exp(-t / 35)), (t) => 0.18 + 0.42 * (1 - Math.exp(-t / 38)), (t) => 2.4 - 0.9 * (1 - Math.exp(-t / 50)), (t) => 900 + 250 * (1 - Math.exp(-t / 40))], d: '<b>Healthy.</b> Held-out score tracks training reward, entropy settles without collapsing, and length grows modestly and then stops.' },
      'Run B': { f: [(t) => 0.2 + 0.25 * (1 - Math.exp(-t / 12)), (t) => 0.18 + 0.2 * (1 - Math.exp(-t / 12)), (t) => 2.4 * Math.exp(-t / 14) + 0.08, (t) => 900 - 250 * (1 - Math.exp(-t / 14))], d: '<b>Entropy collapse.</b> Entropy falls to near zero by step 40 and both scores flatline together. Every group now returns the same sample. Look at clipping, add resampling of dead groups, or restart from an earlier checkpoint.' },
      'Run C': { f: [(t) => 0.2 + 0.25 * (1 - Math.exp(-t / 30)) + 0.5 * sig((t - 55) / 5), (t) => 0.18 + 0.2 * (1 - Math.exp(-t / 30)) - 0.25 * sig((t - 55) / 5), (t) => 2.4 - 0.8 * (1 - Math.exp(-t / 40)) - 0.9 * sig((t - 55) / 5), (t) => 900 + 150 * (1 - Math.exp(-t / 40)) - 500 * sig((t - 55) / 5)], d: '<b>Reward hacking.</b> Around step 55 training reward jumps while the held-out score drops, and responses get suddenly shorter. The policy found a shortcut to the reward. Read the top-scoring rollouts from step 60.' },
      'Run D': { f: [(t) => 0.2 + 0.3 * (1 - Math.exp(-t / 45)), (t) => 0.18 + 0.22 * (1 - Math.exp(-t / 45)) - 0.0008 * t, (t) => 2.4 - 0.5 * (1 - Math.exp(-t / 60)), (t) => 900 + 38 * t], d: '<b>Length inflation.</b> Response length climbs without limit while quality gains stall. Suspect per-response length normalisation in the loss, or a reward that pays for verbosity.' } };
    const r = row(b), grid = el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px' }); b.append(grid);
    const names = ['Training reward', 'Held-out eval', 'Policy entropy', 'Response length'], yrs = [[0, 1], [0, 1], [0, 2.6], [0, 5000]], cols = ['indigo', 'sage', 'ochre', 'madder'];
    const plots = names.map((n, i) => { const d = el('div', {}, el('div', { class: 'legend' }, n)); grid.append(d); return plot(d, { w: 320, h: 170, xr: [0, 100], yr: yrs[i], xt: [0, 50, 100], xf: (v) => String(v), m: { l: 44, b: 26 }, label: n }); });
    const r2 = row(b), out = readout(b);
    let cur = 'Run A', shown = false;
    const bs = {}; Object.keys(S).forEach((k) => { bs[k] = btn(r, k, () => { cur = k; shown = false; render(); }); });
    btn(r2, 'Reveal the diagnosis', () => { shown = true; render(); });
    function render() {
      Object.keys(bs).forEach((k) => bs[k].classList.toggle('on', k === cur));
      plots.forEach((P, i) => { P.clear(); P.line(curve(S[cur].f[i], 0, 100), cols[i]); });
      out(shown ? S[cur].d : 'Four runs, four different stories. Pick one, decide what is happening from the curves, then reveal.');
    }
    render();
  });

  /* 25. Method chooser. */
  reg('chooser', (root) => {
    const b = frame(root, 'What should I run?', 'pick your signal');
    const base = root.dataset.base || '';
    const opts = [
      ['Pairs: this response beats that one', 'DPO', 'A supervised loss on preference pairs. No sampling loop and no reward model.', 'Overfitting on clear-cut pairs: IPO. Memory pressure or length drift: SimPO.', [['08-dpo.html', 'DPO'], ['09-dpo-family.html', 'The DPO family']]],
      ['Single responses marked good or bad', 'KTO', 'Learns from unpaired thumbs-up and thumbs-down labels.', 'If you can later collect pairs, DPO uses them more efficiently.', [['09-dpo-family.html', 'The DPO family']]],
      ['An answer key or a test suite', 'GRPO against the verifier', 'Sample a group per prompt, score with the checker, use group-relative advantages.', 'Dead groups or entropy collapse: resampling and a higher upper clip. Length inflation: drop per-response normalisation. Unstable long outputs: sequence-level ratios.', [['11-rlvr.html', 'RLVR'], ['12-grpo.html', 'GRPO'], ['13-dead-groups-entropy.html', 'Dead groups']]],
      ['Expert criteria, but no checker', 'GRPO with a rubric-scored judge', 'Turn the criteria into a weighted checklist and let a judge model score each item.', 'Judge drift: audit against human ratings, add small verifiable checks as guardrails.', [['10-rlaif-rubrics.html', 'Rubric rewards'], ['19-reward-ladder.html', 'The reward ladder']]],
      ['A tool environment with a success test', 'Multi-turn GRPO after an SFT warm start', 'Roll out whole episodes, score the end state, train on mixed-difficulty tasks.', 'Slow learning on a small model: a dense-to-sparse reward curriculum. Exploits: harden the sandbox first.', [['22-agentic-rl.html', 'Agentic RL'], ['24-curriculum.html', 'Curriculum'], ['20-reward-hacking.html', 'Reward hacking']]]];
    const r = el('div', { class: 'steplist' }); b.append(r);
    const out = readout(b);
    let sel = 2;
    const bs = opts.map((o, i) => { const x = el('button', { type: 'button', class: 'ghost', style: 'text-align:left' }, o[0]); x.addEventListener('click', () => { sel = i; render(); }); r.append(x); return x; });
    function render() {
      const o = opts[sel]; bs.forEach((x, i) => x.classList.toggle('on', i === sel));
      out('<b style="font-size:1.15rem">' + o[1] + '</b><br>' + o[2] + '<br><br><b>Add when you see:</b> ' + o[3] + '<br><br><b>Read:</b> ' + o[4].map((l) => '<a href="' + base + l[0] + '">' + l[1] + '</a>').join(' \u00b7 '));
    }
    render();
  });
})();
