import { SIGNS, SIGN, signSvg } from './signs.js';
import { FACTS, FACT, DAYS } from './content.js';
import { UI, LANGS } from './i18n.js';
import { generate, check, stopped, solve, shuffle, pick } from './engine.js';
import { art, junction, setup, drive } from './art.js';

// ---------- yaddaş ----------
const KEY = 'yol30';
const fresh = () => ({ lang: null, snd: true, day: 1, done: {}, q: {}, streak: { n: 0, last: 0, best: 0 }, km: 0, ex: [], sprint: 0, row: 0, remind: '20:00' });
let S = fresh();
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* korlanmış yaddaş: təzədən */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* gizli rejim: yaddaşsız işləyir */ } };
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const L = () => Math.max(0, LANGS.findIndex(l => l[0] === S.lang));
const t = (k, o) => Object.entries(o || {}).reduce((s, [a, b]) => s.replace(`{${a}}`, b), UI[k][L()]);
const R = Math.random, sh = a => shuffle(R, a);

// Leitner: qutu 0-5, növbəti təkrar günü, səhv sayı
const GAP = [1, 1, 3, 6, 12, 25];
const touch = id => { S.q[id] ||= [0, today() + 1, 0]; };
function mark(id, ok) {
  touch(id); const c = S.q[id];
  if (ok) c[0] = Math.min(5, c[0] + 1); else { c[0] = 0; c[2]++; }
  c[1] = today() + GAP[c[0]];
  if (ok) S.km++;
  save();
}
const ALL = [...SIGNS.map(s => 's:' + s.id), ...FACTS.map(f => 'f:' + f.id)];
const due = () => ALL.filter(id => S.q[id] && S.q[id][1] <= today()).sort((a, b) => S.q[a][1] - S.q[b][1] || S.q[a][0] - S.q[b][0]);
const weak = () => ALL.filter(id => S.q[id] && S.q[id][2] > 0 && S.q[id][0] < 3);
function readiness() {
  const know = ALL.reduce((s, id) => s + Math.min(3, S.q[id]?.[0] || 0) / 3, 0) / ALL.length;
  const ex = S.ex.slice(-3), e = ex.length ? ex.reduce((s, x) => s + x[1], 0) / ex.length / 10 : 0;
  return Math.round((know * .65 + e * .35) * 100);
}
function tick() { // günün seriyası; bir buraxılmış gün bağışlanır
  const d = today(), k = S.streak;
  if (k.last === d) return;
  k.n = k.last && d - k.last <= 2 ? k.n + 1 : 1; k.last = d; k.best = Math.max(k.best, k.n); save();
}
const streakNow = () => today() - S.streak.last <= 2 ? S.streak.n : 0;

// ---------- səs ----------
let ac;
function beep(seq, type = 'sine', v = .08) {
  if (!S.snd) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    seq.forEach(([f, at, len]) => { const o = ac.createOscillator(), g = ac.createGain(), T = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(.001, T + len); o.connect(g).connect(ac.destination); o.start(T); o.stop(T + len); });
  } catch { /* səs dəstəklənmir */ }
}
const snd = {
  ok: () => beep([[660, 0, .12], [990, .09, .18]]), no: () => beep([[200, 0, .22]], 'triangle', .12),
  horn: () => { beep([[392, 0, .28], [494, 0, .28]], 'square', .04); navigator.vibrate?.(60); },
  win: () => beep([[523, 0, .15], [659, .12, .15], [784, .24, .15], [1047, .36, .4]]),
};

// ---------- DOM ----------
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const ic = {
  road: '<path d="M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v3"/>', play: '<path d="M3 9h6V3M21 9h-6V3M3 15h6v6M21 15h-6v6"/>',
  signs: '<path d="M12 3 21 18H3ZM12 9v4M12 15.500v.1M12 18v4"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  x: '<path d="M5 5 19 19M19 5 5 19"/>', check: '<path d="M4 12.500 10 18 20 6"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>', again: '<path d="M4 12a8 8 0 1 0 3-6.200M4 4v5h5"/>', flag: '<path d="M5 22V3h13l-3 5 3 5H5"/>',
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ic[n]}</svg>`;
const btn = (act, label, cls = '', x = '') => `<button class="btn ${cls}" data-a="${act}" ${x}>${label}</button>`;
const cityPlate = (d, cls = '') => `<span class="city ${cls}">${DAYS[d - 1].city}</span>`;
let tab = 'road', actions = {}, onKey = null;
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) actions[b.dataset.a]?.(b.dataset.v, b); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.closest?.('.veh')) { e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; }
  onKey?.(e);
});
function screen(html, acts = {}, cls = '') { app.className = cls; app.innerHTML = html; actions = acts; onKey = null; window.scrollTo(0, 0); }
function ask(text, yes, no) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<p>${text}</p><div class="row"><button class="btn ghost" value="0">${no}</button><button class="btn" value="1">${yes}</button></div>`;
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) d.close(b.value); });
    d.addEventListener('close', () => { d.remove(); res(d.returnValue === '1'); });
    document.body.append(d); d.showModal();
  });
}

// ---------- suallar ----------
// {id, art, text, opts:[{h, ok, img}], why, m}
// Rus dilində ölçü vahidləri kirillə
const unit = x => S.lang !== 'ru' ? x : x.replace(/(\d) (mm|m|s|t)(?=$|\|)/, (_, n, u) => `${n} ${{ mm: 'мм', m: 'м', s: 'с', t: 'т' }[u]}`);
function qOf(id) {
  const l = L();
  if (id[0] === 'f') { const f = FACT[id.slice(2)]; return { id, art: art(f.art, true), full: art(unit(f.art)), text: f.q[l], opts: sh(f.o.map((o, i) => ({ h: unit(o[l]), ok: !i }))), why: f.r[l], m: f.m }; }
  const s = SIGN[id.slice(2)], near = sh(SIGNS.filter(x => x.g === s.g && x !== s)), wrong = near.slice(0, 3);
  const plain = s.g !== 'x' && R() < .4;
  return plain
    ? { id, art: '', text: t('find', { n: s.n[l] }), opts: sh([s, ...wrong].map(x => ({ h: signSvg(x.id), ok: x === s, img: x.n[l] }))), why: s.n[l] }
    : { id, art: signSvg(s.id), text: t('which'), opts: sh([s, ...wrong.slice(0, 2)].map(x => ({ h: x.n[l], ok: x === s }))), why: s.n[l] };
}
const reason = (v, sc) => { const c = check(v, sc.vs, sc); return c.ok ? '' : t('w_' + c.why, { a: v.id, b: c.by }); };
function qScene(kind) {
  const sc = generate(kind), first = solve(sc)[0][0];
  return { scene: sc, art: junction(sc), text: t('who'), opts: sc.vs.map(v => ({ h: v.id, ok: v.id === first, veh: 1 })), why: sc.vs.map(v => reason(v, sc)).filter(Boolean).join(' ') };
}
const lawTag = m => !m ? '' : `<small class="law">${/^\d/.test(m) ? t('law', { n: m }) : t('annex')}</small>`;
const optHtml = (o, i, extra = '') => `<button class="opt ${o.img ? 'img' : ''} ${o.veh ? 'vehopt' : ''}" data-a="pick" data-v="${i}" ${o.img ? `aria-label="${o.img}"` : ''} ${extra}>${o.h}</button>`;
const qBody = (q, sel) => `<div class="stage ${q.scene ? 'scene' : ''}">${q.art}</div><h1 class="q">${q.text}</h1><div class="opts ${q.opts[0].img ? 'grid' : q.opts[0].veh ? 'trio' : ''}">${q.opts.map((o, i) => optHtml(o, i, sel === i ? 'aria-pressed="true"' : '')).join('')}</div>`;

// ---------- sessiya (dərs, təkrar, səhvlər) ----------
// addım: {k:'learn', ids} | {k:'guess'|'ask', id} | {k:'play', kind}
function session(steps, { onDone, title }) {
  let i = 0, right = 0, total = 0, row = 0; const km0 = S.km, retried = {};
  const head = () => `<header class="bar"><button class="x" data-a="quit" aria-label="${t('quit')}">${icon('x')}</button><div class="lane" role="progressbar" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${i}"><i style="--p:${i / steps.length}"></i></div></header>`;
  const quit = async () => { if (i === 0 || await ask(t('quitQ'), t('quit'), t('stay'))) home(); };
  const next = () => { i++; i < steps.length ? show() : onDone({ right, total, km: S.km - km0 }); };
  const foot = (ok, titleText, why, m, soft) => `<div class="fb ${ok ? 'good' : soft ? 'hint' : 'bad'}" role="status"><div class="fbin"><strong>${icon(ok ? 'check' : soft ? 'flag' : 'x')}${titleText}</strong><p>${why}</p>${lawTag(m)}${btn('next', t('next'), ok ? 'green' : soft ? '' : 'red')}</div></div>`;
  function show() {
    const s = steps[i];
    if (s.k === 'learn') {
      s.ids.forEach(touch); save();
      screen(head() + `<main class="les"><h1>${t('learn')}</h1><p class="sub">${t('learnSub')}</p><div class="cards n${s.ids.length}">${s.ids.map(id => { const x = SIGN[id.slice(2)]; return `<figure>${signSvg(x.id)}<figcaption>${x.n[L()]}</figcaption></figure>`; }).join('')}</div></main><footer class="foot">${btn('next', t('next'))}</footer>`, { next, quit }, 'full');
      onKey = e => e.key === 'Enter' && e.target.tagName !== 'BUTTON' && next(); return;
    }
    if (s.k === 'play') return playStep(s);
    const guess = s.k === 'guess', q = qOf(s.id); touch(s.id);
    const tag = guess ? t('guess') : s.recall ? t('recall') : s.rev ? t('review') : '';
    let locked = false;
    const choose = v => {
      const o = q.opts[v]; if (locked || !o) return; locked = true; total++;
      $$('.opt').forEach((b, k) => { b.disabled = true; b.classList.toggle('yes', q.opts[k].ok); b.classList.toggle('no', k == v && !o.ok); });
      if (q.full) $('.stage').innerHTML = q.full;
      if (!guess) mark(s.id, o.ok);
      if (o.ok) { right++; row++; snd.ok(); if (guess) { S.km++; save(); } }
      else { row = 0; snd.no(); if (!guess && (retried[s.id] = (retried[s.id] || 0) + 1) <= 2) steps.push({ ...s }); }
      app.insertAdjacentHTML('beforeend', foot(o.ok, o.ok ? t(row >= 5 ? 'ok2' : pick(R, ['ok1', 'ok3'])) : t(guess ? 'noGuess' : 'no1'), q.why, q.m, guess));
      $('.fb .btn').focus({ preventScroll: true });
    };
    screen(head() + `<main class="les">${tag ? `<p class="tag">${tag}</p>` : ''}${qBody(q)}</main>`, { pick: choose, next, quit }, 'full');
    onKey = e => { if (/^[1-4]$/.test(e.key)) choose(e.key - 1); };
  }
  function playStep(s) {
    total++;
    screen(head() + `<main class="les play"><h1 class="q">${t('who')}</h1><p class="sub">${t('tap')}</p><div class="stage scene"></div><p class="say" role="status"></p></main><footer class="foot" hidden>${btn('next', t('next'), 'green')}</footer>`, { next, quit }, 'full');
    junctionGame($('.stage'), $('.say'), generate(s.kind), bad => { if (!bad) { right++; S.km += 2; save(); } $('.foot').hidden = false; $('.foot .btn').focus({ preventScroll: true }); });
  }
  show();
}
// Toxunma ilə yolayrıcı oyunu. done(səhvSayı)
function junctionGame(stage, say, sc, done) {
  stage.innerHTML = junction(sc, true); setup(stage, sc);
  let left = sc.vs.filter(v => !stopped(v, sc)), bad = 0, busy = false;
  say.textContent = '';
  $$('.veh', stage).forEach(g => g.addEventListener('click', async () => {
    if (busy) return;
    const v = sc.vs.find(x => x.id === g.dataset.v), c = check(v, left, sc);
    if (!c.ok) {
      bad++; snd.horn(); say.className = 'say bad'; say.textContent = t('w_' + c.why, { a: v.id, b: c.by });
      g.classList.remove('shake'); void g.getBoundingClientRect(); g.classList.add('shake');
      const b = c.by && $(`[data-v="${c.by}"]`, stage); if (b) { b.classList.add('hot'); setTimeout(() => b.classList.remove('hot'), 1600); }
      return;
    }
    busy = true; left = left.filter(x => x !== v); say.textContent = ''; say.className = 'say';
    await drive(stage, v); busy = false;
    if (!left.length && stage.isConnected) { snd.ok(); say.className = 'say good'; say.textContent = t(bad ? 'cleared' : 'clean'); done(bad); }
  }));
}

// ---------- dərs planı ----------
function lesson(d) {
  const day = DAYS[d - 1];
  if (day.exam) return examIntro(d);
  const signs = sh(SIGNS.filter(s => s.d === d)).map(s => 's:' + s.id), facts = FACTS.filter(f => f.d === d).map(f => 'f:' + f.id);
  const groups = []; for (let i = 0; i < signs.length; i += 4) groups.push(signs.slice(i, i + 4));
  const steps = [], fq = [...facts], per = Math.max(1, Math.ceil(fq.length / Math.max(1, groups.length)));
  const plays = Array.from({ length: day.play ? day.rounds || 1 : 0 }, () => ({ k: 'play', kind: day.play }));
  if (!groups.length) fq.forEach((id, i) => { steps.push({ k: 'guess', id }); if (i % 2) { const p = plays.pop(); p && steps.push(p); } });
  groups.forEach(g => { steps.push({ k: 'learn', ids: g }, ...sh(g).slice(0, 2).map(id => ({ k: 'ask', id })), ...fq.splice(0, per).map(id => ({ k: 'guess', id }))); });
  steps.push(...plays, ...sh(facts).map(id => ({ k: 'ask', id, recall: 1 })));
  steps.push(...due().filter(id => !signs.includes(id) && !facts.includes(id)).slice(0, 4).map(id => ({ k: 'ask', id, rev: 1 })));
  session(steps, { onDone: r => arrive(d, r) });
}
function arrive(d, r) {
  tick(); S.done[d] = today(); S.day = Math.max(S.day, Math.min(30, d + 1)); S.km += 10; save(); snd.win();
  const D = DAYS[d - 1], n = d < 30 ? d + 1 : 0;
  screen(`<main class="arrive"><p class="lead">${t('arrived')}</p>${cityPlate(d, 'huge')}<p class="fact">${D.f[L()]}</p>
    <dl class="stats"><div><dt>${t('km')}</dt><dd>+${r.km + 10}</dd></div><div><dt>${t('streak')}</dt><dd>${streakNow()}</dd></div><div><dt>${t('day')}</dt><dd>${Object.keys(S.done).length}/30</dd></div></dl>
    <div class="dashes" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i class="${i < Math.min(7, streakNow()) ? 'on' : ''}"></i>`).join('')}</div>
    <p class="sub">${t('streakHint')} ${t('restHint')}</p>
    ${n ? `<p class="nextstop">${t('tomorrow', { n: DAYS[n - 1].city })}</p>` : ''}
    <div class="row">${btn('home', t('toMap'))}${n ? btn('more', t('more'), 'ghost') : ''}</div></main>`, { home, more: () => lesson(n) }, 'full arrivebg');
}
const reviewSession = ids => session(sh(ids.slice(0, 12)).map(id => ({ k: 'ask', id, rev: 1 })), { onDone: () => { tick(); snd.win(); home(); } });

// ---------- imtahan ----------
function examIntro(d) {
  const D = d && DAYS[d - 1];
  screen(`<header class="bar"><button class="x" data-a="home" aria-label="${t('back')}">${icon('x')}</button></header><main class="arrive">${d ? cityPlate(d, 'huge') : ''}<h1>${D ? D.t[L()] : t('exam')}</h1><p class="fact">${t('examSub')}</p>${btn('start', t('examStart'))}</main>`, { home, start: () => exam(d) }, 'full');
}
function exam(d) {
  const mode = d ? DAYS[d - 1].exam : 'all', seen = x => mode !== 'seen' || x.d < d;
  const kinds = mode === 'seen' ? (d < 10 ? ['main'] : d < 18 ? ['main', 'equal', 'light'] : ['main', 'equal', 'light', 'bend']) : ['mix'];
  const Q = sh([...sh(FACTS.filter(seen)).slice(0, 5).map(f => qOf('f:' + f.id)), ...sh(SIGNS.filter(seen)).slice(0, 3).map(s => qOf('s:' + s.id)), qScene(pick(R, kinds)), qScene(pick(R, kinds))]);
  const A = Array(10).fill(null), end = Date.now() + 9e5; let i = 0, over = false;
  const left = () => Math.max(0, Math.ceil((end - Date.now()) / 1000)), mm = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const timer = setInterval(() => { const e = $('#clock'); if (!e || over) return clearInterval(timer); e.textContent = mm(left()); e.classList.toggle('low', left() < 60); if (!left()) result(); }, 500);
  const quit = async () => { if (await ask(t('quitQ'), t('quit'), t('stay'))) { over = true; clearInterval(timer); home(); } };
  const finish = async () => { const n = A.filter(a => a === null).length; if (!n || await ask(t('finishQ', { n }), t('finish'), t('back'))) result(); };
  function show() {
    const q = Q[i];
    screen(`<header class="bar exam"><button class="x" data-a="quit" aria-label="${t('quit')}">${icon('x')}</button><nav class="nums">${Q.map((_, k) => `<button data-a="to" data-v="${k}" class="${k === i ? 'cur' : ''} ${A[k] !== null ? 'has' : ''}" ${k === i ? 'aria-current="true"' : ''}>${k + 1}</button>`).join('')}</nav><output id="clock">${mm(left())}</output></header><main class="les">${qBody(q, A[i])}</main><footer class="foot">${i < 9 ? btn('fwd', t('next')) : btn('finish', t('finish'), 'green')}</footer>`,
      { quit, finish, to: v => { i = +v; show(); }, fwd: () => { i++; show(); }, pick: v => { A[i] = +v; $$('.opt').forEach((b, k) => b.setAttribute('aria-pressed', k === +v)); $$('.nums button')[i].classList.add('has'); } }, 'full');
    if (q.scene) setup($('.stage'), q.scene);
    onKey = e => { if (/^[1-4]$/.test(e.key) && Q[i].opts[e.key - 1]) actions.pick(e.key - 1); if (e.key === 'ArrowRight' && i < 9) { i++; show(); } if (e.key === 'ArrowLeft' && i) { i--; show(); } };
  }
  function result() {
    if (over) return; over = true; clearInterval(timer); $('dialog')?.close();
    const ok = Q.map((q, k) => A[k] !== null && q.opts[A[k]].ok), n = ok.filter(Boolean).length, pass = n >= 9;
    Q.forEach((q, k) => q.id && mark(q.id, ok[k]));
    S.ex = [...S.ex, [today(), n]].slice(-20); tick(); save();
    const clear = d && (mode !== 'final' || pass);
    if (clear) { S.done[d] = today(); S.day = Math.max(S.day, Math.min(30, d + 1)); S.km += 10; save(); }
    if (d === 30 && pass) return certificate(n);
    pass ? snd.win() : snd.no();
    screen(`<main class="res"><p class="lead">${t(pass ? 'pass' : 'fail')}</p><p class="big ${pass ? 'g' : 'r'}">${n}<small>/10</small></p><p class="sub">${pass ? '' : t('failSub')} ${d === 30 ? t('needFinal') : ''}</p>
      <div class="row">${btn('home', t('toMap'))}${btn('retry', t('retry'), 'ghost')}</div>
      ${Q.map((q, k) => ok[k] ? '' : `<article class="miss"><div class="stage ${q.scene ? 'scene' : ''}" data-q="${k}">${q.full || q.art || q.opts.find(o => o.ok).h}</div><div><h2>${q.text}</h2><p><b>${t('answer')}:</b> ${q.opts.find(o => o.ok).img || q.opts.find(o => o.ok).h}</p><p class="mine"><b>${t('yours')}:</b> ${A[k] === null ? t('none') : q.opts[A[k]].img || q.opts[A[k]].h}</p>${q.id?.[0] === 's' ? '' : `<p>${q.why}</p>`}${lawTag(q.m)}</div></article>`).join('')}</main>`,
      { home, retry: () => exam(d) }, 'full');
    $$('[data-q]').forEach(e => Q[e.dataset.q].scene && setup(e, Q[e.dataset.q].scene));
  }
  show();
}
function certificate(n) {
  snd.win();
  const txt = t('shareText', { n });
  screen(`<main class="arrive"><div class="cert">${logo}<h1>${t('cert')}</h1><p class="big g">${n}<small>/10</small></p><p>${t('certSub')}</p><dl class="stats"><div><dt>${t('km')}</dt><dd>${S.km}</dd></div><div><dt>${t('streak')}</dt><dd>${S.streak.best}</dd></div></dl></div><div class="row">${btn('share', t('share'))}${btn('home', t('toMap'), 'ghost')}</div></main>`,
    { home, share: async (_, b) => { try { if (navigator.share) await navigator.share({ text: txt, url: location.href }); else { await navigator.clipboard.writeText(txt + ' ' + location.href); b.textContent = t('done'); } } catch { /* istifadəçi bağladı */ } } }, 'full arrivebg');
}

// ---------- nişan yarışı ----------
function sprint() {
  let score = 0, end = Date.now() + 6e4, over = false, q, busy;
  const pool = SIGNS.filter(s => S.day > 12 || s.d <= Math.max(3, S.day)); let bag = [];
  screen(`<header class="bar"><button class="x" data-a="home2" aria-label="${t('quit')}">${icon('x')}</button><div class="lane"><i id="time"></i></div><output id="sc">0</output></header><main class="les" id="sp"></main>`, { home2: () => { over = true; play(); }, pick: v => choose(+v) }, 'full');
  const ask1 = () => { bag.length || (bag = sh(pool)); q = qOf('s:' + bag.pop().id); busy = false; $('#sp').innerHTML = qBody(q); };
  const choose = v => {
    if (busy || over || !q.opts[v]) return; busy = true; const ok = q.opts[v].ok; mark(q.id, ok);
    ok ? (score++, snd.ok()) : (end -= 3000, snd.no()); $('#sc').textContent = score;
    $$('.opt').forEach((b, k) => { b.classList.toggle('yes', q.opts[k].ok); b.classList.toggle('no', k === v && !ok); });
    setTimeout(() => !over && ask1(), ok ? 260 : 1100);
  };
  const loop = () => { if (over || !$('#time')) return; const p = (end - Date.now()) / 6e4; if (p <= 0) return fin(); $('#time').style.setProperty('--p', p); setTimeout(loop, 200); };
  const fin = () => { over = true; const best = score > S.sprint; S.sprint = Math.max(S.sprint, score); tick(); save(); best ? snd.win() : snd.ok(); screen(`<main class="arrive"><p class="lead">${t('timeUp')}</p><p class="big g">${score}</p><p class="fact">${t('best', { n: S.sprint })}</p><div class="row">${btn('re', t('retry'))}${btn('pl', t('back'), 'ghost')}</div></main>`, { re: sprint, pl: play }, 'full'); };
  onKey = e => /^[1-4]$/.test(e.key) && choose(e.key - 1);
  ask1(); loop();
}
// ---------- sonsuz yolayrıcı ----------
function endless(kind = 'mix') {
  let row = 0;
  const round = () => {
    screen(`<header class="bar"><button class="x" data-a="pl" aria-label="${t('quit')}">${icon('x')}</button><output class="rowcount">${t('row', { n: row })}</output></header><main class="les play"><div class="chips">${['mix', 'equal', 'main', 'bend', 'light', 'tram', 'amb'].map(k => `<button data-a="kind" data-v="${k}" aria-pressed="${k === kind}">${t('k_' + k)}</button>`).join('')}</div><h1 class="q">${t('who')}</h1><p class="sub">${t('tap')}</p><div class="stage scene"></div><p class="say" role="status"></p></main><footer class="foot" hidden>${btn('go', t('next'), 'green')}</footer>`,
      { pl: play, go: round, kind: k => { kind = k; row = 0; round(); } }, 'full');
    junctionGame($('.stage'), $('.say'), generate(kind, R, R() < .35 ? 4 : 3), bad => {
      row = bad ? 0 : row + 1; S.row = Math.max(S.row, row); if (!bad) S.km += 2; tick(); save();
      $('.rowcount').textContent = t('row', { n: row }); $('.foot').hidden = false; $('.foot .btn').focus({ preventScroll: true });
    });
  };
  round();
}

// ---------- səhifələr ----------
const logo = `<svg class="logo" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#C8102E"/><circle cx="50" cy="50" r="36" fill="#fff"/><text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-size="40" font-weight="700" fill="#15181C">30</text></svg>`;
const nav = () => `<nav class="tabs"><span class="brand">${logo}<b>Yol 30</b></span>${[['road', home], ['play', play], ['signs', atlas], ['me', me]].map(([k]) => `<button data-a="t_${k}" ${tab === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${t(k)}</span></button>`).join('')}</nav>`;
const tabActs = { t_road: () => home(), t_play: () => play(), t_signs: () => atlas(), t_me: () => me() };
const page = (name, html, acts) => { tab = name; screen(nav() + html, { ...tabActs, ...acts }, 'page ' + name); };

const STEP = 112, TOP = 96;
const px = i => 180 + Math.round(74 * Math.sin(i * 1.15 + .6)), py = i => TOP + i * STEP;
const SPR = {
  tower: '<path d="M-16 34V-24Q-16 -32 -6 -32H6Q16 -32 16 -24V34Z" fill="#C9A877"/><path d="M16 34V-8H26V34Z" fill="#B08F60"/><path d="M-16 -14H16M-16 0H16M-16 14H16" stroke="#A8875A" stroke-width="2"/>',
  sea: '<path d="M-40 -14q10 -8 20 0t20 0 20 0 20 0V24H-40Z" fill="#5BA7C9"/><path d="M-32 2q8 -6 16 0t16 0M-10 13q8 -6 16 0t16 0" stroke="#fff" stroke-width="2.500" fill="none" opacity=".8"/>',
  candy: '<path d="M-40 26Q-22 -26 -6 -12T14 -22 42 26Z" fill="#EADCCB"/><path d="M-37 19Q-10 8 39 19L42 26H-40ZM-32 6Q-8 -4 32 6L35 12Q-8 2 -35 12ZM-25 -7Q-8 -14 24 -9L28 -3Q-6 -9 -28 -1Z" fill="#C4574A"/>',
  mount: '<path d="M-42 28 -10 -30 8 2 20 -14 44 28Z" fill="#71838C"/><path d="M-10 -30 -20 -12 -12 -16 -6 -9 1 -11ZM20 -14 13 -4 20 -7 27 -3Z" fill="#fff"/>',
  fir: '<path d="M-14 -30 0 8H-28ZM-14 -14 4 22H-32Z" fill="#2F6B4C"/><rect x="-17" y="22" width="6" height="9" fill="#6B4B33"/><path d="M18 -14 30 14H6ZM18 0 33 26H3Z" fill="#3B7D5A"/><rect x="15" y="26" width="6" height="7" fill="#6B4B33"/>',
  apple: '<circle cy="-8" r="21" fill="#4F9A56"/><rect x="-3.500" y="10" width="7" height="20" fill="#6B4B33"/><circle cx="-9" cy="-12" r="3.600" fill="#D93A3A"/><circle cx="7" cy="-17" r="3.600" fill="#D93A3A"/><circle cx="9" cy="-1" r="3.600" fill="#D93A3A"/><circle cx="-5" cy="1" r="3.600" fill="#D93A3A"/>',
  dome: '<path d="M-26 30V4H26V30Z" fill="#D9C39B"/><path d="M-18 4Q-18 -20 0 -26Q18 -20 18 4Z" fill="#3F9AA0"/><path d="M0 -26V-34" stroke="#A8875A" stroke-width="3"/><path d="M-6 30V16Q0 8 6 16V30Z" fill="#7B6442"/><rect x="28" y="-18" width="8" height="48" fill="#CDB588"/><path d="M27 -18 32 -28 37 -18Z" fill="#3F9AA0"/>',
  tea: '<path d="M-38 24q9 -16 18 0q9 -16 18 0q9 -16 18 0q9 -16 18 0Z" fill="#3E8A57"/><path d="M-30 8q8 -14 16 0q8 -14 16 0q8 -14 16 0Z" fill="#57A56E"/><path d="M-20 -6q7 -12 14 0q7 -12 14 0Z" fill="#74BB87"/>',
  rock: '<path d="M-36 28 -28 -8 -8 -22 12 -14 34 4 38 28Z" fill="#B99B72"/><path d="M-14 14v-12m-5 4 5 -4 5 4m-9 13 4 -7 4 7M8 6h14m-12 0v7m10 -7v7m2 -7 3 -5" stroke="#6E5433" stroke-width="2.600" fill="none"/>',
  water: '<path d="M-44 6q22 -22 44 0t44 0V20q-22 18 -44 0t-44 0Z" fill="#67AECB"/>',
};
const SCN = ['tower', 'sea', 'candy', 'mount', 'apple', 'mount', 'sea', 'mount', 'fir', 'mount', 'dome', 'fir', 'fir', 'mount', 'water', 'dome', 'mount', 'apple', 'dome', 'dome', 'mount', 'apple', 'rock', 'water', 'fir', 'mount', 'tea', 'fir', 'rock', 'tower'];
function home() {
  const H = py(29) + 110, cur = S.day, l = L();
  let d = `M${px(0)} ${py(0)}`; for (let i = 1; i < 30; i++) d += `C${px(i - 1)} ${py(i - 1) + 56} ${px(i)} ${py(i) - 56} ${px(i)} ${py(i)}`;
  const dd = d.split('C').slice(0, cur).join('C');
  const D = DAYS[cur - 1], n = Math.min(12, due().length), fin = S.done[30];
  const svgm = `<svg class="map" viewBox="0 0 360 ${H}" aria-hidden="true"><path d="${d}" class="edge"/><path d="${d}" class="asph"/><path d="${d}" class="mid"/><path d="${dd}" class="mid on"/>${DAYS.map((_, i) => { const left = px(i) >= 180, x = left ? 318 : 42; return `<g transform="translate(${x} ${py(i) + (i % 2 ? -6 : 8)}) scale(.82)">${SPR[SCN[i]]}</g>`; }).join('')}<g transform="translate(${px(cur - 1)} ${py(cur - 1) - 34}) rotate(180)" class="mycar"><rect x="-13" y="-23" width="26" height="46" rx="8" fill="#C8102E" stroke="#fff" stroke-width="2"/><path d="M-9 -9Q0 -13 9 -9L8 -2H-8ZM-8 11H8L9 16Q0 18 -9 16Z" fill="#17212B"/></g></svg>`;
  page('road', `<main class="roadwrap"><div class="mapbox" style="--h:${H}">${svgm}${DAYS.map((x, i) => {
    const k = i + 1, st = S.done[k] ? 'done' : k === cur ? 'cur' : k < cur ? 'open' : 'far', side = px(i) >= 180 ? 'l' : 'r';
    return `<button class="stop ${st} ${side}" data-a="stop" data-v="${k}" style="--x:${px(i) / 3.6}%;--y:${py(i) / H * 100}%" aria-label="${t('day')} ${k}, ${x.city}: ${x.t[l]}"><span class="dot">${S.done[k] ? icon('check') : k}</span><span class="lbl"><span class="city">${x.city}</span><small>${x.t[l]}</small></span></button>`;
  }).join('')}</div></main>
  <aside class="today"><div class="strip"><span><b>${streakNow()}</b> ${t('streak')}</span><span><b>${S.km}</b> ${t('km')}</span><span><b>${readiness()}%</b> ${t('ready')}</span></div>
    <div class="now"><div><p>${t('day')} ${cur} · ${D.city}</p><h1>${D.t[l]}</h1></div>${btn('go', fin ? t('again') : t('go'))}</div>
    ${n ? `<button class="rev" data-a="rev">${icon('again')}<span>${t('reviewSub', { n })}</span></button>` : ''}</aside>`,
    { go: () => lesson(cur), rev: () => reviewSession(due()), stop: (v, b) => { if (+v <= cur) return lesson(+v); $('.toast')?.remove(); b.insertAdjacentHTML('beforeend', `<span class="toast" role="status">${t('locked', { n: cur })}</span>`); setTimeout(() => $('.toast')?.remove(), 1800); } });
  const c = $('.stop.cur') || $('.stop.done:last-of-type'); if (c && cur > 1) c.scrollIntoView({ block: 'center' });
}
function play() {
  const w = weak().length, n = Math.min(12, due().length), l = L();
  page('play', `<main class="wrap"><h1>${t('play')}</h1>
    <div class="modes"><button class="mode exam" data-a="exam"><span class="mi">${icon('clock')}</span><strong>${t('exam')}</strong><span>${t('examSub')}</span></button>
    <button class="mode junc" data-a="junc"><span class="mi">${icon('play')}</span><strong>${t('junctions')}</strong><span>${t('junctionsSub')}</span><em>${S.row ? t('best', { n: S.row }) : ''}</em></button>
    <button class="mode spr" data-a="spr"><span class="mi">${icon('signs')}</span><strong>${t('sprint')}</strong><span>${t('sprintSub')}</span><em>${S.sprint ? t('best', { n: S.sprint }) : ''}</em></button></div>
    <div class="lines"><button data-a="weak" ${w ? '' : 'disabled'}><strong>${t('mistakes')}</strong><span>${w ? t('mistakesSub', { n: w }) : t('mistakesNone')}</span></button>
    <button data-a="rev" ${n ? '' : 'disabled'}><strong>${t('review')}</strong><span>${n ? t('reviewSub', { n }) : t('reviewNone')}</span></button></div>
    <h2>${t('topics')}</h2><ol class="topics">${DAYS.map((d, i) => d.exam ? '' : `<li><button data-a="topic" data-v="${i + 1}"><span class="dot">${i + 1}</span>${d.t[l]}</button></li>`).join('')}</ol></main>`,
    { exam: () => examIntro(0), junc: () => endless(), spr: sprint, weak: () => reviewSession(sh(weak())), rev: () => reviewSession(due()),
      topic: v => reviewSession(sh([...SIGNS.filter(s => s.d == v).map(s => 's:' + s.id), ...FACTS.filter(f => f.d == v).map(f => 'f:' + f.id)])) });
}
function atlas() {
  const l = L(), gs = ['1', '2', '3', '4', '5', '6', '7', 'x', 't'], code = s => s.g === 't' ? '' : s.id.replace('x', '');
  page('signs', `<main class="wrap"><h1>${t('signs')}</h1><input type="search" class="find" placeholder="${t('search')}" aria-label="${t('search')}"><p class="empty" hidden>${t('noSign')}</p>${gs.map(g => `<section><h2>${t('g' + g)}</h2><div class="atlas">${SIGNS.filter(s => s.g === g).map(s => `<button data-a="sg" data-v="${s.id}" data-n="${(code(s) + ' ' + s.n[l]).toLocaleLowerCase(S.lang).replace(/"/g, '')}">${signSvg(s.id)}<span>${s.n[l].replace(/(железно)(дорож)/i, '$1\u00AD$2')}</span></button>`).join('')}</div></section>`).join('')}</main>`,
    { sg: v => { const s = SIGN[v], fs = FACTS.filter(f => f.art.split(' ').includes('s:' + v)), dg = document.createElement('dialog'); dg.className = 'sgd'; dg.innerHTML = `${signSvg(v)}<h2>${s.n[l]}</h2>${code(s) ? `<p class="code">${code(s)}</p>` : ''}${fs.map(f => `<p>${f.r[l]}</p>`).join('')}<button class="btn">${t('close')}</button>`; dg.addEventListener('click', e => (e.target === dg || e.target.closest('.btn')) && dg.close()); dg.addEventListener('close', () => dg.remove()); document.body.append(dg); dg.showModal(); } });
  $('.find').addEventListener('input', e => { const v = e.target.value.trim().toLocaleLowerCase(S.lang); let any = 0; $$('.atlas button').forEach(b => { b.hidden = !b.dataset.n.includes(v); any += !b.hidden; }); $$('main section').forEach(s => s.hidden = !$$('button:not([hidden])', s).length); $('.empty').hidden = !!any; });
}
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (tab === 'me' && $('.page.me')) me(); });
function me() {
  const inst = matchMedia('(display-mode: standalone)').matches || navigator.standalone, r = readiness();
  page('me', `<main class="wrap"><h1>${t('me')}</h1>
    <section class="gauge"><div class="lane big"><i style="--p:${r / 100}"></i></div><p><b>${r}%</b> ${t('ready')}</p></section>
    <dl class="stats"><div><dt>${t('streak')}</dt><dd>${streakNow()}</dd></div><div><dt>${t('km')}</dt><dd>${S.km}</dd></div><div><dt>${t('day')}</dt><dd>${Object.keys(S.done).length}/30</dd></div></dl>
    <h2>${t('exams')}</h2>${S.ex.length ? `<ul class="exs">${S.ex.slice(-10).map(x => `<li class="${x[1] >= 9 ? 'g' : 'r'}">${x[1]}<small>/10</small></li>`).join('')}</ul>` : `<p class="sub">${t('examsNone')}</p>`}
    <h2>${t('language')}</h2><div class="chips wrapc">${LANGS.map(([k, n]) => `<button data-a="lang" data-v="${k}" aria-pressed="${S.lang === k}">${n}</button>`).join('')}</div>
    <div class="set"><label for="snd">${t('sound')}</label><input id="snd" type="checkbox" class="sw" ${S.snd ? 'checked' : ''}></div>
    <div class="set"><label for="tm">${t('remind')}</label><span class="row"><input id="tm" type="time" value="${S.remind}">${btn('ics', t('remindBtn'), 'ghost small')}</span></div>
    ${inst ? '' : `<h2>${t('install')}</h2>${deferred ? btn('inst', t('install')) : `<p class="sub">${t('installIos')}</p><p class="sub">${t('installAny')}</p>`}`}
    <h2>${t('about')}</h2><p class="sub">${t('aboutText')}</p>${btn('reset', t('reset'), 'ghost danger small')}</main>`,
    { lang: v => { S.lang = v; save(); document.documentElement.lang = v; me(); }, ics: calendar,
      inst: async () => { deferred.prompt(); await deferred.userChoice; deferred = null; me(); },
      reset: async () => { if (await ask(t('resetQ'), t('reset'), t('back'))) { S = { ...fresh(), lang: S.lang }; save(); home(); } } });
  $('#snd').addEventListener('change', e => { S.snd = e.target.checked; save(); snd.ok(); });
  $('#tm').addEventListener('change', e => { if (e.target.value) { S.remind = e.target.value; save(); } });
}
// Serversiz xatırlatma: 30 günlük təqvim hadisəsi (telefonun öz təqvimi xəbər verir)
function calendar() {
  const now = new Date(), [h, m] = S.remind.split(':'), p = n => String(n).padStart(2, '0');
  const st = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}T${h}${m}00`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yol30//AZ', 'BEGIN:VEVENT', `UID:yol30-${Date.now()}@yol30`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${st}`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY;COUNT=30', `SUMMARY:${t('remindText')}`, `DESCRIPTION:${location.href.split('#')[0]}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t('remindText')}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'yol30.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function welcome() {
  const g = (navigator.languages || []).map(x => x.slice(0, 2)).find(x => LANGS.some(l => l[0] === x)) || 'az';
  const draw = () => {
    screen(`<main class="hello"><div class="sky">${['1.25', '2.1', '3.24', '5.16.2', '4.3'].map(id => signSvg(id)).join('')}</div>${logo}<h1>Yol 30</h1><p class="lead">${t('welcome')}</p><p class="sub">${t('welcome2')}</p><div class="chips wrapc" role="group" aria-label="${t('pickLang')}">${LANGS.map(([k, n]) => `<button data-a="lang" data-v="${k}" aria-pressed="${S.lang === k}">${n}</button>`).join('')}</div>${btn('go', t('go'))}</main>`,
      { lang: v => { S.lang = v; document.documentElement.lang = v; draw(); }, go: () => { save(); navigator.storage?.persist?.(); lesson(1); } }, 'full');
  };
  S.lang = g; draw();
}
document.documentElement.lang = S.lang || 'az';
S.lang ? home() : welcome();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { /* oflayn rejim yoxdur, sayt işləyir */ });
