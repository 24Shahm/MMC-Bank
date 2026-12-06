(function () {
  'use strict';
  var KEY = 'yr2-qbank-v1', LET = 'ABCDE';
  var app = document.getElementById('app'), live = document.getElementById('live');
  var OFFLINE = !!document.getElementById('bankdata');
  var STANDALONE = OFFLINE || document.documentElement.hasAttribute('data-site'); // own theme + backup download
  var SUBJ = ['Anatomy', 'Physiology', 'Biochemistry'];
  var BSHORT = { anat: 'Anat', cvs: 'CVS', git: 'GIT', sens: 'Sens', hema: 'Hema', pphys: 'Prac Phys', aa: 'AA', nuc: 'Nuc', vit: 'Vit', pbio: 'Prac Bio' };
  var BANKS = [], BANK = [], BYID = {}, BK = {}, LECQ = {}, LEC = {}, LECKEYS = [];

  /* ---------- utils ---------- */
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clk(ms) { var s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60); s = s % 60; return (m >= 60 ? Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2) : m) + ':' + ('0' + s).slice(-2); }
  function pc(a, b) { return b ? Math.round(100 * a / b) : 0; }
  function say(t) { live.textContent = t; }
  function fdate(ts) { var d = new Date(ts); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
  function todayN() { var lms = Date.now() - new Date().getTimezoneOffset() * 60000; return Math.floor((lms - 4 * 3600000) / 86400000); }
  function dayOf(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : 0; }
  var REF = /\b(all|none|neither|both|any)\s+of\s+(the\s+)?(above|these|them|the\s+others)\b|\b(the above|above options|all the above|none the above|all above)\b|^\s*\(?[a-e]\)?\s*(,|and|&|\+)\s*\(?[a-e]\)?\s*(only)?\.?\s*$|\bboth\s+\(?[a-e]\)?\s+and\s+\(?[a-e]\)?\b|\b(options?|answers?|choices?)\s+\(?[a-e]\)?\b/i;
  var NUM = /^[\d.,\s%–\-\/]+$/;
  function keepOrder(q) { return q.o.every(function (o) { return NUM.test(o); }) || q.o.some(function (o) { return REF.test(o); }); }
  function permFor(q) { var p = q.o.map(function (_, i) { return i; }); return keepOrder(q) ? p : shuffle(p); }
  function why(q) { var e = q.e || ''; if (!e || norm(e) === norm(q.o[q.a])) return ''; var m = /^Page (\d+)\.$/.exec(e); return m ? 'Lecture page ' + m[1] + '.' : e; }
  function lname(k) { var l = LEC[k]; return BSHORT[BK[l.b].key] + ' · ' + l.short; }
  function lfull(k) { var l = LEC[k]; return BK[l.b].name + ' · ' + l.short; }

  /* ---------- progress ---------- */
  var CFGDEF = { mode: 'tutor', order: 'random', st: { unused: 1, incorrect: 1, omitted: 1, correct: 0, flagged: 0 }, yld: 'all', spot: 'all', stud: false, n: 40, off: {} };
  function newSrs() { return { cards: {}, day: 0, newDone: 0, revDone: 0, extra: 0, log: {}, o: { nw: 20, mx: 200, ny: 'hyfirst', exam: '' } }; }
  function defP() { return { v: 1, q: {}, fl: {}, nt: {}, rp: {}, blocks: [], bn: 0, act: null, stu: {}, srs: newSrs(), days: {}, cnt: { cc: 0, ci: 0, ic: 0, ii: 0 }, set: { theme: 'auto', fs: 1, secs: 60, autoSrs: true }, cfg: {}, mt: {}, rs: 0 }; }
  var P = defP(), canSave = true, saveT = null, lastJson = null, GEN = 0;
  function loadP() {
    var p = defP(), raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    if (raw && typeof raw === 'object') mergeP(p, raw);
    return p;
  }
  function mergeP(p, raw) {
    ['q', 'fl', 'nt', 'rp', 'stu', 'days', 'cnt', 'cfg'].forEach(function (k) { if (raw[k] && typeof raw[k] === 'object') p[k] = raw[k]; });
    if (Array.isArray(raw.blocks)) p.blocks = raw.blocks.filter(function (b) { return b && Array.isArray(b.ids); });
    p.bn = Math.max(raw.bn | 0, p.blocks.reduce(function (m, b) { return Math.max(m, b.id | 0); }, 0));
    p.act = raw.act || null;
    if (raw.srs && raw.srs.cards && typeof raw.srs.cards === 'object') p.srs = raw.srs;
    if (raw.set && typeof raw.set === 'object') p.set = Object.assign(p.set, raw.set);
    if (raw.mt && typeof raw.mt === 'object') p.mt = raw.mt;
    p.rs = +raw.rs || 0;
    p.cnt = Object.assign({ cc: 0, ci: 0, ic: 0, ii: 0 }, p.cnt);
    fixSrs(p);
  }
  function fixSrs(p) { var d = newSrs(); p.srs.o = Object.assign({}, d.o, p.srs.o || {}); p.srs.log = p.srs.log || {}; p.srs.day = p.srs.day || 0; ['newDone', 'revDone', 'extra'].forEach(function (k) { p.srs[k] = p.srs[k] || 0; }); }
  function persist(now) { if (now) { clearTimeout(saveT); doSave(); } else if (!saveT) saveT = setTimeout(doSave, 300); }
  function doSave() {
    saveT = null;
    stamp();
    var s = JSON.stringify(P);
    try { localStorage.setItem(KEY, s); canSave = true; } catch (e) { canSave = false; }
    if (s !== lastJson) { lastJson = s; GEN++; if (!SY.quiet) cloudDirty(); }
  }
  function trimBlocks() {
    var done = P.blocks.filter(function (b) { return b.status === 'done'; });
    if (done.length > 150) { var drop = {}; done.slice(0, done.length - 150).forEach(function (b) { drop[b.id] = 1; }); P.blocks = P.blocks.filter(function (b) { return !drop[b.id]; }); }
    done.slice(0, Math.max(0, done.length - 40)).forEach(function (b) { if (b.perm) { b.old = 1; delete b.perm; delete b.ans; } });
    var ks = Object.keys(P.days).map(Number).sort(function (a, b) { return a - b; }); while (ks.length > 140) delete P.days[ks.shift()];
  }
  P = loadP();
  var SRS = P.srs;

  /* ---------- data ---------- */
  function init(d) {
    BANKS = d.banks; BANK = d.q; BYID = {}; BK = {}; LECQ = {}; LEC = {}; LECKEYS = [];
    BANKS.forEach(function (b) { BK[b.idx] = b; });
    BANK.forEach(function (q) { BYID[q.i] = q; q.k = q.b + ':' + q.l; (LECQ[q.k] = LECQ[q.k] || []).push(q.i); });
    BANKS.forEach(function (b) {
      Object.keys(b.lec).map(Number).sort(function (x, y) { return x - y; }).forEach(function (n) {
        var k = b.idx + ':' + n; if (!LECQ[k]) return;
        var g = null; if (b.groups) b.groups.forEach(function (gr) { if (n >= gr.from && n <= gr.to) g = gr.name; });
        LEC[k] = { k: k, b: b.idx, l: n, short: b.lec[n][0], title: b.lec[n][1], ids: LECQ[k], g: g };
        LECKEYS.push(k);
      });
    });
    cleanP();
    // a block left open when the page closed becomes a suspended block
    P.blocks.forEach(function (b) { if (b.status === 'active') b.status = 'susp'; });
    P.act = null;
    SH = snap(P); lastJson = JSON.stringify(P);
  }
  // drop ids that are not in the bank and fill in default settings
  function cleanP() {
    ['q', 'fl', 'nt', 'rp'].forEach(function (m) { Object.keys(P[m]).forEach(function (id) { if (!BYID[id]) delete P[m][id]; }); });
    Object.keys(SRS.cards).forEach(function (id) { if (!BYID[id]) delete SRS.cards[id]; });
    Object.keys(P.stu).forEach(function (k) { if (!LEC[k]) delete P.stu[k]; });
    P.cfg = Object.assign({}, CFGDEF, P.cfg); P.cfg.st = Object.assign({}, CFGDEF.st, P.cfg.st || {}); P.cfg.off = P.cfg.off || {};
    CFG = P.cfg;
  }
  var CFG = P.cfg;

  /* ---------- question state and stats ---------- */
  function stOf(id) { var r = P.q[id]; if (!r) return 'unused'; return r[2] === 1 ? 'correct' : r[2] === 0 ? 'incorrect' : 'omitted'; }
  function applyResult(id, ok, ms, noSrs) {
    var r = P.q[id];
    if (ok === null) { if (!r) P.q[id] = [0, 0, 2, Date.now(), 0]; return; }
    var prev = r ? r[2] : -1;
    if (!r) r = P.q[id] = [0, 0, -1, 0, 0];
    r[0]++; if (ok) r[1]++; r[2] = ok ? 1 : 0; r[3] = Date.now(); r[4] += ms || 0;
    if (prev === 1 || prev === 0) P.cnt[(prev ? 'c' : 'i') + (ok ? 'c' : 'i')]++;
    var d = todayN(), dd = P.days[d] || (P.days[d] = [0, 0]); dd[0]++; if (ok) dd[1]++;
    if (!ok && !noSrs && P.set.autoSrs) srsFromWrong(id);
  }
  function lecStats(keys) {
    var s = { total: 0, used: 0, n: 0, c: 0, last: 0, ms: 0 };
    keys.forEach(function (k) { LEC[k].ids.forEach(function (id) { s.total++; var r = P.q[id]; if (r && r[0] > 0) { s.used++; s.n += r[0]; s.c += r[1]; s.ms += r[4]; if (r[2] === 1) s.last++; } }); });
    return s;
  }
  function keysOf(f) { return LECKEYS.filter(f); }
  function streak() { var t = todayN(), d = (P.days[t] && P.days[t][0] > 0) ? t : t - 1, s = 0; while (P.days[d] && P.days[d][0] > 0) { s++; d--; } return s; }
  function lastDays(n) { var t = todayN(), r = []; for (var i = n - 1; i >= 0; i--) { var d = P.days[t - i] || [0, 0]; r.push({ d: t - i, n: d[0], c: d[1] }); } return r; }

  /* ---------- spaced review ---------- */
  function srsDay() { var t = todayN(); if (SRS.day !== t) { SRS.day = t; SRS.newDone = 0; SRS.revDone = 0; SRS.extra = 0; } return t; }
  function logDay() { var t = srsDay(); return SRS.log[t] || (SRS.log[t] = { n: 0, r: 0 }); }
  function capIvl(iv) { var t = todayN(), ex = dayOf(SRS.o.exam), cap = 365; if (ex && ex > t) cap = Math.max(1, Math.floor((ex - t) / 2)); return Math.max(1, Math.min(cap, Math.round(iv))); }
  function grade(c, g) {
    var e = c ? c.e : 2.5, i = c ? c.i : 0;
    if (!i) return { i: capIvl(g === 3 ? 4 : 1), e: e };
    var gd = Math.round(Math.max(i + 1, i * e)), ni;
    if (g === 1) { ni = Math.max(i + 1, Math.round(i * 1.2)); e = Math.max(1.3, e - 0.15); }
    else if (g === 2) ni = gd;
    else { ni = Math.max(gd + 1, Math.round(i * e * 1.3)); e = e + 0.15; }
    return { i: capIvl(ni), e: e };
  }
  function fmtIvl(d) { return d < 30 ? d + ' d' : d < 365 ? (Math.round(d / 3) / 10) + ' mo' : (Math.round(d / 36.5) / 10) + ' y'; }
  function prevs(id) { var c = SRS.cards[id] || null; return [1, 2, 3].map(function (g) { return fmtIvl(grade(c, g).i); }); }
  function srsPool() {
    var anyStu = Object.keys(P.stu).length > 0;
    var pool = BANK.filter(function (q) { return !SRS.cards[q.i] && (!anyStu || P.stu[q.k]) && (SRS.o.ny !== 'hy' || q.h); });
    if (SRS.o.ny === 'all') pool.sort(function (a, b) { return a.b - b.b || a.l - b.l || a.i - b.i; });
    else pool.sort(function (a, b) { return (b.h ? 1 : 0) - (a.h ? 1 : 0) || (P.stu[b.k] || 0) - (P.stu[a.k] || 0) || a.b - b.b || a.l - b.l || a.i - b.i; });
    return pool;
  }
  function srsPlan() {
    var t = srsDay(), due = [], learn = [];
    Object.keys(SRS.cards).forEach(function (k) { var c = SRS.cards[k]; if (BYID[k] && c.d <= t) (c.f ? learn : due).push(+k); });
    due.sort(function (a, b) { return SRS.cards[a].d - SRS.cards[b].d; });
    var room = Math.max(0, SRS.o.mx - SRS.revDone), pool = srsPool(), allow = Math.max(0, SRS.o.nw + SRS.extra - SRS.newDone);
    return { learn: learn, due: due, room: room, revs: learn.concat(shuffle(due.slice(0, room))), news: pool.slice(0, allow).map(function (q) { return q.i; }), newAvail: pool.length };
  }
  function srsFromWrong(id) {
    var t = srsDay(), c = SRS.cards[id];
    if (!c) SRS.cards[id] = { d: t + 1, i: 0, e: 2.5, r: 0, l: 0, f: 1 };
    else { c.i = 0; c.e = Math.max(1.3, c.e - 0.2); c.l = (c.l || 0) + 1; c.f = 1; c.d = Math.min(c.d, t + 1); }
  }
  function srsDueCount() { var p = srsPlan(); return p.learn.length + Math.min(p.due.length, p.room) + p.news.length; }

  /* ---------- state ---------- */
  var S = { view: 'load', tab: 'home', open: {}, ask: null, nf: 'notes', pane: null, bk: '', sid: 0, back: 'home', fq: '' };
  var T = null, TS = null, R = null, ticker = null;
  function applyLook() {
    var r = document.documentElement;
    if (STANDALONE) { if (P.set.theme === 'light' || P.set.theme === 'dark') r.setAttribute('data-theme', P.set.theme); else r.removeAttribute('data-theme'); }
    r.style.setProperty('--fsm', String(P.set.fs || 1));
  }

  /* ---------- block engine ---------- */
  function ans(id) { return T.ans[id] || (T.ans[id] = { sel: null }); }
  function cur() { return T.ids[T.i]; }
  function mkBlock(ids, o) {
    var b = { id: 0, t0: Date.now(), t1: 0, mode: o.mode, secs: o.secs || 0, title: o.title || '', kind: o.kind || 'test', ids: ids.slice(), perm: {}, ans: {}, i: 0, acc: 0, status: 'active' };
    ids.forEach(function (id) { b.perm[id] = permFor(BYID[id]); });
    if (o.save !== false) { P.bn++; b.id = P.bn; if (!b.title) b.title = 'Block ' + b.id; P.blocks.push(b); P.act = b.id; trimBlocks(); }
    return b;
  }
  function begin(b, extra) {
    T = b; TS = { paused: false, seg: 0, qStart: 0, hl: false, nav: false }; if (extra) Object.assign(TS, extra);
    S.view = 'test'; S.ask = null; S.pane = null;
    TS.seg = Date.now(); clearInterval(ticker); ticker = setInterval(tick, 500);
    beginQ(); persist(); render(); window.scrollTo(0, 0);
  }
  function limitMs() { return T.mode === 'timed' && T.secs > 0 ? T.ids.length * T.secs * 1000 : 0; }
  function elapsed() { return T.acc + (TS.seg ? Date.now() - TS.seg : 0); }
  function tick() {
    if (S.view !== 'test' || !T || T.status !== 'active' || TS.paused) return;
    var el = $('tm'); if (!el) return;
    var lim = limitMs(), e = elapsed();
    if (lim) { var rem = lim - e; el.textContent = clk(rem); el.classList.toggle('low', rem <= 60000); if (rem <= 0) { say('Time is up'); endBlock(true); } }
    else el.textContent = clk(e);
  }
  function stopClock() { if (TS && TS.seg) { T.acc += Date.now() - TS.seg; TS.seg = 0; } clearInterval(ticker); }
  function beginQ() {
    var id = cur();
    if (T.kind === 'srs') { delete T.ans[id]; T.perm[id] = permFor(BYID[id]); }
    var a = ans(id); TS.qStart = (a.sub || TS.paused) ? 0 : Date.now(); S.pane = null;
  }
  function commitQ() { if (TS && TS.qStart && T) { var a = ans(cur()); a.ms = (a.ms || 0) + Date.now() - TS.qStart; TS.qStart = 0; } }
  function go(i) { if (i < 0 || i >= T.ids.length || i === T.i) return; commitQ(); T.i = i; beginQ(); TS.nav = false; persist(); render(); window.scrollTo(0, 0); }
  function pick(k) {
    if (S.view !== 'test' || TS.paused || T.status !== 'active' || S.ask) return;
    var a = ans(cur()); if (a.sub) return; if (k < 0 || k >= BYID[cur()].o.length) return;
    a.sel = k; persist(); render();
  }
  function strike(k) {
    if (S.view !== 'test') return; var a = ans(cur()); if (a.sub) return;
    a.st = a.st || []; var ix = a.st.indexOf(k); if (ix > -1) a.st.splice(ix, 1); else a.st.push(k); persist(); render();
  }
  function submit(idk) {
    if (S.view !== 'test' || TS.paused) return;
    var id = cur(), q = BYID[id], a = ans(id); if (a.sub) return;
    if (idk) a.sel = -1; if (a.sel === null || a.sel === undefined) return;
    commitQ(); a.sub = true; a.ok = a.sel >= 0 && T.perm[id][a.sel] === q.a;
    if (T.kind === 'srs') srsAfter(q, a); else { a.ap = true; applyResult(id, a.ok, a.ms); }
    say(a.ok ? 'Correct' : 'Incorrect'); persist(); render();
    var ex = $('exp'); if (ex && ex.scrollIntoView) ex.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function toggleFlag(id) { if (P.fl[id]) delete P.fl[id]; else P.fl[id] = 1; persist(); }
  function endBlock(auto) {
    commitQ(); stopClock();
    T.ids.forEach(function (id) {
      var a = ans(id), q = BYID[id]; if (a.ap) return;
      if (a.sel !== null && a.sel !== undefined && a.sel >= 0) { a.ok = T.perm[id][a.sel] === q.a; applyResult(id, a.ok, a.ms); } else { a.ok = null; applyResult(id, null, 0); }
      a.ap = true;
    });
    finishBlock();
  }
  function finishBlock() {
    var s = { n: T.ids.length, c: 0, w: 0, o: 0 };
    T.ids.forEach(function (id) { var a = T.ans[id]; if (!a || a.ok === null || a.ok === undefined) s.o++; else if (a.ok) s.c++; else s.w++; });
    T.sum = s; T.status = 'done'; T.t1 = Date.now(); P.act = null; S.ask = null;
    persist(true); cloudSoon(); S.view = 'result'; render(); window.scrollTo(0, 0);
    say('Block finished. ' + s.c + ' of ' + s.n + ' correct.');
  }
  function suspend() { commitQ(); stopClock(); T.status = 'susp'; P.act = null; S.ask = null; persist(true); cloudSoon(); S.view = 'tab'; S.tab = 'home'; render(); window.scrollTo(0, 0); }
  function resumeBlock(id) {
    var b = P.blocks.filter(function (x) { return x.id === id; })[0]; if (!b || !b.perm) return;
    b.status = 'active'; P.act = b.id; begin(b);
  }
  function pause() { if (TS.paused) return; commitQ(); T.acc += Date.now() - TS.seg; TS.seg = 0; TS.paused = true; render(); }
  function unpause() { TS.seg = Date.now(); TS.paused = false; beginQ(); render(); }
  function next() {
    var a = ans(cur());
    if (T.kind === 'srs') { srsNext(); return; }
    if (T.i + 1 < T.ids.length) go(T.i + 1);
    else { S.ask = 'end'; render(); }
  }

  /* ---------- starting blocks ---------- */
  function startBlock(ids, mode, title, extra) {
    if (!ids.length) return;
    var b = mkBlock(ids, { mode: mode, secs: mode === 'timed' ? (P.set.secs || 0) : 0, title: title });
    begin(b, extra);
  }
  var PRI = { unused: 0, omitted: 1, incorrect: 2, correct: 3 };
  function sortPri(ids, order) {
    var buckets = {}; ids.forEach(function (id) { var s = stOf(id); (buckets[s] = buckets[s] || []).push(id); });
    var out = []; order.forEach(function (s) { out = out.concat(shuffle(buckets[s] || [])); }); return out;
  }
  function studiedKeys() { var ks = Object.keys(P.stu).filter(function (k) { return LEC[k]; }); return ks; }
  function startLecture(k) {
    var ids = sortPri(LEC[k].ids, ['unused', 'omitted', 'incorrect', 'correct']).slice(0, 40);
    startBlock(ids, 'tutor', lname(k));
  }
  function startNew(n) {
    var ks = studiedKeys(); if (!ks.length) ks = LECKEYS;
    var ids = []; ks.forEach(function (k) { LEC[k].ids.forEach(function (id) { if (stOf(id) === 'unused') ids.push(id); }); });
    startBlock(shuffle(ids).slice(0, n), 'tutor', 'New questions');
  }
  function poolWrong() { return BANK.filter(function (q) { var s = stOf(q.i); return s === 'incorrect' || s === 'omitted' || P.fl[q.i]; }).map(function (q) { return q.i; }); }
  function startWrong() { startBlock(shuffle(poolWrong()).slice(0, 40), 'tutor', 'Incorrect and flagged'); }
  function roundRobin(keys, want, order) {
    var lists = keys.map(function (k) { return sortPri(LEC[k].ids, order); }), out = [], idx = 0, guard = 0;
    while (out.length < want && guard++ < 5000) {
      var any = false;
      for (var j = 0; j < lists.length && out.length < want; j++) { if (lists[j].length) { out.push(lists[j].shift()); any = true; } }
      if (!any) break;
    }
    return out;
  }
  function weeklyIds(n) {
    var wk = Date.now() - 7 * 864e5, rec = [], old = [], st = studiedKeys();
    st.forEach(function (k) { (P.stu[k] >= wk ? rec : old).push(k); });
    if (!st.length) old = LECKEYS.slice();
    var a = rec.length ? roundRobin(shuffle(rec), Math.ceil(n * (old.length ? 0.6 : 1)), ['unused', 'omitted', 'incorrect', 'correct']) : [];
    var seen = {}; a.forEach(function (id) { seen[id] = 1; });
    var b = old.length ? roundRobin(shuffle(old), n - a.length + 60, ['incorrect', 'omitted', 'unused', 'correct']).filter(function (id) { return !seen[id]; }) : [];
    var ids = a.concat(b.slice(0, n - a.length));
    return shuffle(ids);
  }
  function startWeekly() { startBlock(weeklyIds(60), 'timed', 'Weekly mix'); }

  /* create test pool */
  function matchQ(q, c) {
    var s = stOf(q.i);
    if (!(c.st[s] || (c.st.flagged && P.fl[q.i]))) return false;
    if (c.yld === 'hy' && !q.h) return false;
    if (c.yld === 'ly' && q.h) return false;
    if (c.spot === 'only' && !q.m) return false;
    if (c.spot === 'none' && q.m) return false;
    if (c.stud && !P.stu[q.k]) return false;
    return true;
  }
  function counts(c) { var m = {}; BANK.forEach(function (q) { if (matchQ(q, c)) m[q.k] = (m[q.k] || 0) + 1; }); return m; }
  function poolIds(c) { return BANK.filter(function (q) { return !c.off[q.k] && matchQ(q, c); }).map(function (q) { return q.i; }); }
  function startFromCfg() {
    var pool = poolIds(CFG); if (!pool.length) return;
    var n = Math.max(1, Math.min(CFG.n || 40, pool.length)), ids = shuffle(pool).slice(0, n);
    if (CFG.order === 'lecture') ids.sort(function (a, b) { var x = BYID[a], y = BYID[b]; return x.b - y.b || x.l - y.l || a - b; });
    var ks = {}; ids.forEach(function (id) { ks[BYID[id].k] = 1; }); var kk = Object.keys(ks);
    persist(); startBlock(ids, CFG.mode, kk.length === 1 ? lname(kk[0]) : '');
  }

  /* ---------- daily review session ---------- */
  function startSrs(extra) {
    if (extra) SRS.extra += extra;
    var p = srsPlan(), ids = p.revs.concat(p.news); if (!ids.length) { render(); return; }
    var isNew = {}; p.news.forEach(function (id) { isNew[id] = 1; });
    var b = mkBlock(ids, { mode: 'srs', secs: 0, title: 'Daily review', kind: 'srs', save: false });
    begin(b, { isNew: isNew, first: {}, fail: {}, counted: {}, stat: { rev: 0, newc: 0, ok: 0, tot: 0 }, total: ids.length, grad: 0 });
  }
  function countOnce(id) {
    if (TS.counted[id]) return; TS.counted[id] = 1; var lg = logDay();
    if (TS.isNew[id]) { SRS.newDone++; TS.stat.newc++; lg.n++; } else { SRS.revDone++; TS.stat.rev++; lg.r++; }
  }
  function srsLapse(id) {
    var t = srsDay(), c = SRS.cards[id];
    if (!c) c = { d: t, i: 0, e: 2.5, r: 0, l: 0, f: 1 };
    else if (!c.f && c.i > 0) c = { d: t, i: 0, e: Math.max(1.3, c.e - 0.2), r: c.r || 0, l: (c.l || 0) + 1, f: 1 };
    else { c.d = t; c.f = 1; }
    SRS.cards[id] = c; TS.fail[id] = true; countOnce(id);
  }
  function srsGrade(id, g) {
    var t = srsDay(), c = SRS.cards[id] || { d: t, i: 0, e: 2.5, r: 0, l: 0 };
    var r = grade(c, TS.fail[id] ? 2 : g);
    c.i = r.i; c.e = r.e; c.d = t + r.i; c.r = (c.r || 0) + 1; delete c.f;
    SRS.cards[id] = c; TS.grad++; countOnce(id);
  }
  function srsAfter(q, a) {
    var id = q.i;
    if (!TS.first[id]) { TS.first[id] = { sel: a.sel, ok: a.ok, perm: T.perm[id].slice(), ms: a.ms || 0 }; TS.stat.tot++; if (a.ok) TS.stat.ok++; applyResult(id, a.ok, a.ms, true); }
    if (!a.ok) { if (!TS.fail[id]) srsLapse(id); T.ids.splice(Math.min(T.ids.length, T.i + 8), 0, id); }
  }
  function srsGradeNow(g) { var id = cur(), a = ans(id); if (!a.sub || !a.ok || TS.fail[id]) return; srsGrade(id, g); srsAdvance(); }
  function srsNext() { var id = cur(), a = ans(id); if (!a.sub) return; if (a.ok && !TS.fail[id]) return; if (a.ok) srsGrade(id, 2); srsAdvance(); }
  function srsAdvance() { persist(); if (T.i + 1 < T.ids.length) { T.i++; beginQ(); render(); window.scrollTo(0, 0); } else finishSrs(false); }
  function finishSrs(quit) {
    stopClock();
    var ids = Object.keys(TS.first).map(Number);
    if (!ids.length) { persist(true); S.view = 'tab'; render(); return; }
    var b = { id: 0, t0: T.t0, t1: Date.now(), mode: 'srs', secs: 0, title: 'Daily review', kind: 'srs', ids: ids, perm: {}, ans: {}, i: 0, acc: T.acc, status: 'done' }, c = 0;
    ids.forEach(function (id) { var f = TS.first[id]; b.perm[id] = f.perm; b.ans[id] = { sel: f.sel, sub: true, ok: f.ok, ap: true, ms: f.ms }; if (f.ok) c++; });
    b.sum = { n: ids.length, c: c, w: ids.length - c, o: 0 };
    P.bn++; b.id = P.bn; P.blocks.push(b); trimBlocks();
    var t = srsDay(), tm = 0, left = 0;
    Object.keys(SRS.cards).forEach(function (k) { var d = SRS.cards[k].d; if (d <= t) left++; else if (d === t + 1) tm++; });
    b.srs = { rev: TS.stat.rev, newc: TS.stat.newc, left: left, tomorrow: tm, quit: !!quit };
    T = b; persist(true); cloudSoon(); S.view = 'result'; render(); window.scrollTo(0, 0);
    say('Review finished. ' + c + ' of ' + ids.length + ' right the first time.');
  }

  /* ---------- shared pieces ---------- */
  function seg(act, cur_, vals, extra) {
    return '<div class="seg" role="radiogroup">' + vals.map(function (v) { return '<button role="radio" aria-checked="' + (String(cur_) === String(v[0])) + '" data-act="' + act + '" data-v="' + h(v[0]) + '"' + (extra || '') + '>' + v[1] + '</button>'; }).join('') + '</div>';
  }
  function cbx(state, act, attrs, label, small, count) {
    return '<button class="cb" role="checkbox" aria-checked="' + state + '" data-act="' + act + '" ' + attrs + '><span class="box">' + (state === 'true' ? '&#10003;' : state === 'mixed' ? '&minus;' : '') + '</span><span class="nm">' + label + (small ? '<small>' + small + '</small>' : '') + '</span>' + (count != null ? '<span class="ct">' + count + '</span>' : '') + '</button>';
  }
  function bar(p, cls) { return '<div class="bar thin" aria-hidden="true"><i class="' + (cls || '') + '" style="width:' + Math.max(0, Math.min(100, p)) + '%"></i></div>'; }
  function pcls(p) { return p < 60 ? 'w' : p >= 80 ? 'g' : ''; }
  function tabs() {
    var due = srsDueCount();
    var list = [['home', 'Home'], ['new', 'New test'], ['daily', 'Daily review'], ['syl', 'Syllabus'], ['prev', 'Previous tests'], ['perf', 'Performance'], ['notes', 'Notebook'], ['set', 'Settings']];
    return '<nav class="tabs" aria-label="Sections">' + list.map(function (t) { return '<button class="tab" data-act="tab" data-t="' + t[0] + '"' + (S.tab === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + (t[0] === 'daily' && due ? '<span class="badge">' + due + '</span>' : '') + '</button>'; }).join('') + '</nav>';
  }
  function shell(inner) {
    return '<div class="brand"><b>Year 2 QBank</b><span class="bmeta">' + BANK.length.toLocaleString() + ' questions · ' + LECKEYS.length + ' lectures</span><span id="brandr">' + pill() + '</span></div>' + tabs() + (canSave ? '' : '<div class="card" style="margin-top:12px;border-color:var(--bad)"><b>Progress is not being saved.</b><p class="sub">This browser blocks storage. Use Settings, then Back up, to keep your progress.</p></div>') + '<main class="page">' + inner + '</main>';
  }

  /* ---------- Home ---------- */
  function actBlocks() { return P.blocks.filter(function (b) { return b.status === 'susp' && b.perm; }); }
  function renderHome() {
    var tot = BANK.length, used = 0, n = 0, c = 0, ms = 0;
    Object.keys(P.q).forEach(function (id) { var r = P.q[id]; if (r[0] > 0) { used++; n += r[0]; c += r[1]; ms += r[4]; } });
    var t = todayN(), td = P.days[t] || [0, 0], wk = lastDays(7), wn = 0, wc = 0; wk.forEach(function (d) { wn += d.n; wc += d.c; });
    var plan = srsPlan(), due = plan.learn.length + Math.min(plan.due.length, plan.room), nw = plan.news.length;
    var susp = actBlocks().slice(-1)[0];
    var ex = dayOf(SRS.o.exam), dl = ex > t ? ex - t : 0;
    var subj = SUBJ.map(function (s) {
      var ks = keysOf(function (k) { return BK[LEC[k].b].subj === s; }), st = lecStats(ks);
      return '<div class="tile"><span>' + s + '</span><b>' + pc(st.used, st.total) + '%</b><span>' + st.used + ' of ' + st.total + ' used · ' + (st.n ? pc(st.c, st.n) + '% correct' : 'no answers yet') + '</span>' + bar(pc(st.used, st.total)) + '</div>';
    }).join('');
    var recent = P.blocks.filter(function (b) { return b.status === 'done'; }).slice(-4).reverse().map(function (b) {
      return '<tr class="click" data-act="openres" data-id="' + b.id + '"><td>' + h(b.title) + '</td><td class="sub">' + h(fdate(b.t1)) + '</td><td class="num"><b>' + pc(b.sum.c, b.sum.n) + '%</b> <span class="sub">' + b.sum.c + '/' + b.sum.n + '</span></td></tr>';
    }).join('');
    return (susp ? '<section class="card accent"><div class="row"><div><h2>Block in progress</h2><p class="sub">' + h(susp.title) + ' · question ' + (susp.i + 1) + ' of ' + susp.ids.length + ' · ' + (susp.mode === 'timed' ? 'Timed' : 'Tutor') + '</p></div><span class="sp"></span><button class="btn pri" data-act="resume" data-id="' + susp.id + '">Resume</button></div></section>' : '') +
      '<section class="card"><div class="row"><div><h2>Today</h2><p class="sub num">' + td[0] + ' answered · ' + (td[0] ? pc(td[1], td[0]) + '% correct' : 'nothing yet') + ' · ' + streak() + '-day streak' + (dl ? ' · ' + dl + ' days to exam' : '') + '</p></div><span class="sp"></span>' +
      (due + nw ? '<button class="btn pri" data-act="srsstart">Daily review: ' + (due + nw) + '</button>' : '<span class="chip g">Daily review done</span>') + '</div></section>' +
      '<section><div class="lbl" style="margin-bottom:8px">Quick start</div><div class="grid g4">' +
      '<button class="qs" data-act="qweekly"><b>Weekly mix</b><span>60 questions, timed. About 60% from lectures you studied this week, the rest from older ones, weakest first.</span></button>' +
      '<button class="qs" data-act="qnew"><b>New questions</b><span>20 unused questions from lectures you marked as studied. Tutor mode.</span></button>' +
      '<button class="qs" data-act="qwrong"><b>Incorrect and flagged</b><span>' + poolWrong().length + ' questions waiting. Up to 40, tutor mode.</span></button>' +
      '<button class="qs" data-act="tab" data-t="new"><b>Build a test</b><span>Choose lectures, question status, yield, mode and length.</span></button></div></section>' +
      '<section class="card"><h2>Progress</h2><div class="grid g3" style="margin-bottom:12px">' + subj + '</div>' +
      '<div class="grid g4"><div class="tile"><b>' + used + '</b><span>of ' + tot + ' questions used</span></div><div class="tile"><b>' + (n ? pc(c, n) : 0) + '%</b><span>correct overall</span></div><div class="tile"><b>' + (wn ? pc(wc, wn) : 0) + '%</b><span>correct, last 7 days (' + wn + ')</span></div><div class="tile"><b>' + (n ? Math.round(ms / n / 1000) : 0) + ' s</b><span>average per question</span></div></div></section>' +
      (recent ? '<section class="card"><h2>Recent blocks</h2><div class="scroll"><table class="tbl"><tbody>' + recent + '</tbody></table></div></section>' : '') +
      '<details class="card"><summary style="cursor:pointer;font-weight:600;min-height:32px">How to use this each week</summary><ol style="margin:10px 0 0;padding-left:20px;display:grid;gap:6px"><li>After you study a lecture, open <b>Syllabus</b>, tick it as studied and press Start. That runs its questions in tutor mode.</li><li>Wrong answers go into <b>Daily review</b> on their own. Spend 10 to 20 minutes on it each day.</li><li>On Friday and Saturday run the <b>Weekly mix</b> (timed), then review every wrong answer.</li><li>Before an exam, set the exam date in Daily review and use <b>Incorrect and flagged</b> blocks.</li></ol></details>';
  }

  /* ---------- New test ---------- */
  function keysSubj(s) { return keysOf(function (k) { return BK[LEC[k].b].subj === s; }); }
  function keysBank(b) { return keysOf(function (k) { return LEC[k].b === b; }); }
  function tri(keys) { var n = keys.filter(function (k) { return !CFG.off[k]; }).length; return n === 0 ? 'false' : n === keys.length ? 'true' : 'mixed'; }
  function renderNew() {
    var cnt = counts(CFG), sum = function (ks) { return ks.reduce(function (a, k) { return a + (cnt[k] || 0); }, 0); };
    var avail = sum(keysOf(function (k) { return !CFG.off[k]; }));
    var n = avail ? Math.max(1, Math.min(CFG.n || 40, avail)) : 0;
    var stc = { unused: 0, incorrect: 0, omitted: 0, correct: 0, flagged: 0 };
    BANK.forEach(function (q) { if (CFG.off[q.k]) return; if (CFG.yld === 'hy' && !q.h) return; if (CFG.yld === 'ly' && q.h) return; if (CFG.spot === 'only' && !q.m) return; if (CFG.spot === 'none' && q.m) return; if (CFG.stud && !P.stu[q.k]) return; stc[stOf(q.i)]++; if (P.fl[q.i]) stc.flagged++; });
    var stRows = [['unused', 'Unused'], ['incorrect', 'Incorrect'], ['omitted', 'Omitted'], ['correct', 'Correct'], ['flagged', 'Flagged']].map(function (r) { return cbx(CFG.st[r[0]] ? 'true' : 'false', 'st', 'data-k="' + r[0] + '"', r[1], '', stc[r[0]]); }).join('');
    var tree = SUBJ.map(function (s) {
      var sk = keysSubj(s); if (!sk.length) return '';
      var banks = BANKS.filter(function (b) { return b.subj === s; });
      return '<div class="subj"><b>' + s + '</b><span class="sub num">' + sum(sk) + '</span></div>' + cbx(tri(sk), 'tsub', 'data-s="' + s + '"', 'All ' + s.toLowerCase(), '', null) +
        banks.map(function (b) {
          var bk = keysBank(b.idx), key = 'b' + b.idx, inner = '', lastG = null;
          bk.forEach(function (k) {
            var l = LEC[k];
            if (l.g && l.g !== lastG) { var gk = bk.filter(function (x) { return LEC[x].g === l.g; }); inner += '<div class="gh">' + cbx(tri(gk), 'tgrp', 'data-b="' + b.idx + '" data-g="' + h(l.g) + '"', '<b>' + h(l.g) + '</b>', '', sum(gk)) + '</div>'; lastG = l.g; }
            inner += cbx(CFG.off[k] ? 'false' : 'true', 'tlec', 'data-k="' + k + '"', '<b>' + h(l.short) + '</b>', h(l.title), cnt[k] || 0);
          });
          return '<details data-key="' + key + '"' + (S.open[key] ? ' open' : '') + '><summary><span class="caret" aria-hidden="true">&#9656;</span>' + cbx(tri(bk), 'tbank', 'data-b="' + b.idx + '"', '<b>' + h(b.name) + '</b>', '', sum(bk)) + '</summary><div class="inner">' + inner + '</div></details>';
        }).join('');
    }).join('');
    var nstud = Object.keys(P.stu).length;
    return '<section class="card"><h2>Test mode</h2><div class="row" style="gap:16px">' + seg('mode', CFG.mode, [['tutor', 'Tutor'], ['timed', 'Timed']]) + '</div><p class="hint">' + (CFG.mode === 'tutor' ? 'Tutor: you see the answer and explanation after each question.' : 'Timed: answers and explanations appear when the block ends.') + '</p>' +
      (CFG.mode === 'timed' ? '<div class="lbl" style="margin-top:12px">Time per question</div>' + seg('secs', P.set.secs, [[30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s'], [0, 'No limit']]) : '') + '</section>' +
      '<section class="card"><h2>Question mode</h2><p class="hint" style="margin:-4px 0 8px">Include questions that are:</p><div class="qm">' + stRows + '</div></section>' +
      '<section class="card"><h2>Subjects and lectures</h2><div class="row" style="margin-bottom:4px"><button class="btn sm" data-act="selall">Select all</button><button class="btn sm" data-act="selnone">Clear</button></div><div class="tree">' + tree + '</div></section>' +
      '<section class="card"><h2>Filters</h2><div class="lbl">Yield</div>' + seg('yld', CFG.yld, [['all', 'All'], ['hy', 'High-yield'], ['ly', 'Low-yield']]) +
      '<div class="lbl" style="margin-top:12px">Pictures</div>' + seg('spot', CFG.spot, [['all', 'All'], ['only', 'Spot pictures only'], ['none', 'No pictures']]) +
      '<div style="margin-top:10px">' + cbx(CFG.stud ? 'true' : 'false', 'stud', '', 'Only lectures I marked as studied', nstud ? nstud + ' marked' : 'None marked yet. Mark them in the Syllabus.', null) + '</div></section>' +
      '<section class="card"><h2>Length and order</h2><div class="row"><label for="qn" class="sub">Questions</label><input type="number" id="qn" min="1" max="' + Math.max(1, avail) + '" value="' + n + '" inputmode="numeric"><div class="seg">' + [10, 20, 40, 80].map(function (v) { return '<button data-act="qcount" data-v="' + v + '" aria-pressed="' + (CFG.n === v) + '">' + v + '</button>'; }).join('') + '<button data-act="qcount" data-v="max">Max</button></div></div>' +
      '<div class="lbl" style="margin-top:12px">Order</div>' + seg('order', CFG.order, [['random', 'Random'], ['lecture', 'Grouped by lecture']]) + '</section>' +
      '<div class="startbar"><div><b class="num" id="availn">' + avail + '</b> <span class="sub">questions match</span></div><span class="sp"></span><button class="btn pri" data-act="startcfg" id="startbtn"' + (avail ? '' : ' disabled') + '>Start ' + (CFG.mode === 'timed' ? 'timed' : 'tutor') + ' block of <span id="startn">' + n + '</span></button></div>';
  }

  /* ---------- Daily review tab ---------- */
  function renderDaily() {
    var t = srsDay(), p = srsPlan(), o = SRS.o, keys = Object.keys(SRS.cards);
    var dueN = p.learn.length + Math.min(p.due.length, p.room), newN = p.news.length;
    var mature = keys.filter(function (k) { return SRS.cards[k].i >= 21; }).length;
    var fc = [0, 0, 0, 0, 0, 0, 0]; keys.forEach(function (k) { var d = SRS.cards[k].d - t; if (d >= 1 && d <= 7) fc[d - 1]++; });
    var top = Math.max.apply(null, fc.concat([1]));
    var fch = fc.map(function (n, k) { return '<div><i style="height:' + Math.max(2, Math.round(n / top * 46)) + 'px"></i><span>' + n + '</span><small>' + new Date((t + k + 1) * 86400000).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }) + '</small></div>'; }).join('');
    var anyStu = Object.keys(P.stu).length > 0;
    var go = dueN + newN ? '<button class="btn pri" data-act="srsstart">Start daily review</button>' : '<p class="sub">Nothing left for today.' + (p.newAvail ? '' : ' Every question is already in your schedule.') + '</p>' + (p.newAvail ? '<div style="margin-top:8px"><button class="btn" data-act="srsmore">Study 10 more new questions</button></div>' : '');
    var set = function (k, vals) { return seg('srsset', o[k], vals, ' data-k="' + k + '"'); };
    return '<section class="card accent"><h2>Daily review</h2><p class="sub">Spaced repetition on questions. One you get right comes back after a longer gap each time. One you miss comes back later in the same session, then tomorrow. Wrong answers from any test are added automatically.</p>' +
      '<div class="grid g3" style="margin:14px 0"><div class="tile"><b>' + dueN + '</b><span>Reviews due</span></div><div class="tile"><b>' + newN + '</b><span>New today</span></div><div class="tile"><b>' + keys.length + '</b><span>In your schedule</span></div></div>' + go +
      '<p class="hint">New questions come from ' + (anyStu ? Object.keys(P.stu).length + ' lectures marked as studied' : 'all lectures (mark lectures as studied in the Syllabus to narrow this)') + '. ' + p.newAvail + ' available.</p></section>' +
      '<section class="card"><h2>Due in the next 7 days</h2><div class="fc">' + fch + '</div><p class="hint">' + mature + ' of ' + keys.length + ' scheduled questions are mature (21 days or longer).</p></section>' +
      '<section class="card"><h2>Review settings</h2><div class="lbl">New questions per day</div>' + set('nw', [[10, '10'], [20, '20'], [30, '30'], [50, '50'], [80, '80']]) +
      '<div class="lbl" style="margin-top:12px">Most reviews per day</div>' + set('mx', [[50, '50'], [100, '100'], [200, '200'], [9999, 'No limit']]) +
      '<div class="lbl" style="margin-top:12px">Which new questions come first</div>' + set('ny', [['hy', 'High-yield only'], ['hyfirst', 'High-yield first'], ['all', 'All, lecture order']]) +
      '<div class="lbl" style="margin-top:12px">Exam date (optional)</div><div class="row"><input type="date" id="examDate" value="' + h(o.exam) + '" aria-label="Exam date">' + (o.exam ? '<button class="btn ghost sm" data-act="examclear">Clear</button>' : '') + '</div>' +
      '<p class="hint">With a date set, no question waits longer than half the time left, so everything returns at least twice before the exam.</p></section>';
  }

  /* ---------- Syllabus ---------- */
  function renderSyl() {
    return SUBJ.map(function (s) {
      var banks = BANKS.filter(function (b) { return b.subj === s; });
      return '<section class="card"><h2>' + s + '</h2>' + banks.map(function (b) {
        var bk = keysBank(b.idx), st = lecStats(bk), stu = bk.filter(function (k) { return P.stu[k]; }).length, key = 's' + b.idx, rows = '', lastG = null;
        bk.forEach(function (k) {
          var l = LEC[k], ls = lecStats([k]), on = !!P.stu[k], days = on ? Math.floor((Date.now() - P.stu[k]) / 864e5) : 0;
          if (l.g && l.g !== lastG) { rows += '<div class="lbl" style="margin:12px 0 2px">' + h(l.g) + '</div>'; lastG = l.g; }
          rows += '<div class="lrow2">' + cbx(on ? 'true' : 'false', 'stu', 'data-k="' + k + '" aria-label="Studied: ' + h(l.short) + '"', '<span class="sub" style="font-size:0.85em">Studied</span>', '', null) +
            '<div class="t"><b>' + h(l.short) + '</b><small>' + h(l.title) + '</small></div><div class="acts"><button class="btn sm pri" data-act="startlec" data-k="' + k + '">Start</button></div>' +
            '<div class="st"><span class="num">' + ls.total + ' q</span><span class="num">' + pc(ls.used, ls.total) + '% used</span><span class="num">' + (ls.n ? pc(ls.c, ls.n) + '% correct' : 'no answers') + '</span>' + (on ? '<span>studied ' + (days ? days + ' d ago' : 'today') + '</span>' : '') + bar(pc(ls.used, ls.total)) + '</div></div>';
        });
        return '<details data-key="' + key + '"' + (S.open[key] ? ' open' : '') + ' style="border-top:1px solid var(--line);padding-top:6px"><summary style="cursor:pointer;min-height:46px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>' + h(b.name === s ? 'All lectures' : b.name) + '</b><span class="sub num">' + stu + ' of ' + bk.length + ' studied · ' + pc(st.used, st.total) + '% used · ' + (st.n ? pc(st.c, st.n) + '% correct' : 'no answers') + '</span></summary><div class="row" style="margin:6px 0"><button class="btn sm" data-act="stuall" data-b="' + b.idx + '">Mark all studied</button><button class="btn sm ghost" data-act="stunone" data-b="' + b.idx + '">Clear</button></div>' + rows + '</details>';
      }).join('') + '</section>';
    }).join('') + '<p class="hint">Start runs up to 40 questions from that lecture in tutor mode: unused first, then omitted and incorrect ones. Ticking a lecture as studied feeds Weekly mix, New questions and Daily review.</p>';
  }

  /* ---------- Previous tests ---------- */
  function renderPrev() {
    var list = P.blocks.slice().reverse();
    if (!list.length) return '<section class="card empty"><h2>No blocks yet</h2><p>Blocks you finish or suspend are listed here, so you can review the explanations again.</p></section>';
    return '<section class="card"><h2>Previous tests</h2><div class="scroll"><table class="tbl"><thead><tr><th>Block</th><th>Date</th><th>Mode</th><th>Score</th><th></th></tr></thead><tbody>' + list.map(function (b) {
      var done = b.status === 'done', score = done ? '<b>' + pc(b.sum.c, b.sum.n) + '%</b> <span class="sub">' + b.sum.c + '/' + b.sum.n + '</span>' : '<span class="chip hy">Suspended</span> <span class="sub">' + (b.i + 1) + '/' + b.ids.length + '</span>';
      var mode = b.kind === 'srs' ? 'Daily review' : b.mode === 'timed' ? 'Timed' : 'Tutor';
      var acts = (done ? '<button class="btn sm" data-act="openres" data-id="' + b.id + '">Open</button>' : (b.perm ? '<button class="btn sm pri" data-act="resume" data-id="' + b.id + '">Resume</button>' : '')) +
        (S.ask && S.ask.t === 'del' && S.ask.id === b.id ? ' <button class="btn sm bad" data-act="delyes" data-id="' + b.id + '">Delete</button><button class="btn sm ghost" data-act="delno">Keep</button>' : ' <button class="btn sm ghost" data-act="delask" data-id="' + b.id + '" aria-label="Delete ' + h(b.title) + '">&times;</button>');
      return '<tr><td>' + h(b.title) + '</td><td class="sub">' + h(fdate(b.t1 || b.t0)) + '</td><td>' + mode + '</td><td class="num">' + score + '</td><td style="white-space:nowrap">' + acts + '</td></tr>';
    }).join('') + '</tbody></table></div><p class="hint">Deleting a block does not change your question history or statistics.</p></section>';
  }

  /* ---------- Performance ---------- */
  function trendSvg(vals) {
    var W = Math.max(300, Math.min(640, document.documentElement.clientWidth - 64)), H = 180, L = 34, Rr = 12, Tp = 16, B = 24, pw = W - L - Rr, ph = H - Tp - B;
    var x = function (i) { return L + (vals.length === 1 ? pw / 2 : i * pw / (vals.length - 1)); }, y = function (v) { return Tp + ph - ph * v / 100; };
    var g = [0, 25, 50, 75, 100].map(function (v) { return '<line class="gl" x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>'; }).join('');
    var pts = vals.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ');
    var dots = vals.map(function (v, i) { return '<circle class="pt' + (i === vals.length - 1 ? ' last' : '') + '" cx="' + x(i) + '" cy="' + y(v) + '" r="' + (i === vals.length - 1 ? 5 : 3) + '"/>'; }).join('');
    var lastv = vals[vals.length - 1];
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Score of your last ' + vals.length + ' blocks, latest ' + lastv + ' percent">' + g + (vals.length > 1 ? '<polyline class="ln" points="' + pts + '"/>' : '') + dots + '<text x="' + Math.min(W - Rr, x(vals.length - 1) + 2) + '" y="' + (y(lastv) - 10) + '" text-anchor="end" style="fill:var(--ink);font-weight:700">' + lastv + '%</text><text x="' + L + '" y="' + (H - 4) + '">older</text><text x="' + (W - Rr) + '" y="' + (H - 4) + '" text-anchor="end">latest</text></svg>';
  }
  function renderPerf() {
    var all = lecStats(LECKEYS), done = P.blocks.filter(function (b) { return b.status === 'done' && b.kind !== 'srs' && b.sum; });
    var vals = done.slice(-20).map(function (b) { return pc(b.sum.c, b.sum.n); });
    var cn = P.cnt, ch = cn.cc + cn.ci + cn.ic + cn.ii;
    var days = lastDays(14), topN = Math.max.apply(null, days.map(function (d) { return d.n; }).concat([1]));
    var dh = days.map(function (d) { return '<div title="' + d.n + ' answered"><i style="height:' + Math.max(2, Math.round(d.n / topN * 54)) + 'px"></i><span>' + d.n + '</span><small>' + new Date(d.d * 86400000).toLocaleDateString(undefined, { weekday: 'narrow', timeZone: 'UTC' }) + '</small></div>'; }).join('');
    var hyKeys = { hy: [0, 0], ly: [0, 0] };
    Object.keys(P.q).forEach(function (id) { var q = BYID[id], r = P.q[id]; if (!q || !r[0]) return; var k = q.h ? 'hy' : 'ly'; hyKeys[k][0] += r[0]; hyKeys[k][1] += r[1]; });
    var weak = LECKEYS.map(function (k) { var s = lecStats([k]); return { k: k, s: s }; }).filter(function (x) { return x.s.n >= 5; }).sort(function (a, b) { return pc(a.s.c, a.s.n) - pc(b.s.c, b.s.n); }).slice(0, 6);
    var subjHtml = SUBJ.map(function (s) {
      var banks = BANKS.filter(function (b) { return b.subj === s; }), sk = keysSubj(s), ss = lecStats(sk);
      return '<div style="border-top:1px solid var(--line);padding:10px 0"><div class="row"><b>' + s + '</b><span class="sp"></span><span class="num sub">' + ss.used + ' / ' + ss.total + ' used · ' + (ss.n ? '<b style="color:var(--ink)">' + pc(ss.c, ss.n) + '%</b> correct' : 'no answers') + '</span></div>' + bar(ss.n ? pc(ss.c, ss.n) : 0, pcls(pc(ss.c, ss.n))) +
        banks.map(function (b) {
          var bk = keysBank(b.idx), st = lecStats(bk), key = 'p' + b.idx;
          var rows = bk.map(function (k) { var ls = lecStats([k]), p = pc(ls.c, ls.n); return '<div class="lr"><div class="t"><b>' + h(LEC[k].short) + '</b><small>' + h(LEC[k].title) + '</small></div><div class="m">' + (ls.n ? p + '% · ' + ls.n + ' answered' : 'not started') + ' · ' + pc(ls.used, ls.total) + '% used</div>' + bar(ls.n ? p : 0, pcls(p)) + '</div>'; }).join('');
          return '<details data-key="' + key + '"' + (S.open[key] ? ' open' : '') + ' style="margin-top:8px"><summary style="cursor:pointer;min-height:40px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span>' + h(b.name === s ? 'All lectures' : b.name) + '</span><span class="sub num">' + (st.n ? pc(st.c, st.n) + '% correct · ' : '') + pc(st.used, st.total) + '% used</span></summary>' + rows + '</details>';
        }).join('') + '</div>';
    }).join('');
    if (!all.n) return '<section class="card empty"><h2>No statistics yet</h2><p>Finish a block and your scores, weak lectures and trends show up here.</p></section>';
    return '<section class="card"><h2>Overview</h2><div class="grid g4"><div class="tile"><b>' + all.used + '</b><span>of ' + all.total + ' questions used (' + pc(all.used, all.total) + '%)</span></div><div class="tile"><b>' + pc(all.c, all.n) + '%</b><span>correct overall (' + all.n + ' answers)</span></div><div class="tile"><b>' + pc(all.last, all.used) + '%</b><span>of used questions right at the last attempt</span></div><div class="tile"><b>' + Math.round(all.ms / all.n / 1000) + ' s</b><span>average time per question</span></div></div></section>' +
      (vals.length ? '<section class="card"><h2>Block scores</h2>' + trendSvg(vals) + '<p class="hint">Last ' + vals.length + ' completed blocks. Daily reviews are not included.</p></section>' : '') +
      '<section class="card"><h2>Questions per day</h2><div class="fc" style="height:92px">' + dh + '</div></section>' +
      '<div class="grid g2"><section class="card"><h2>When you answer again</h2>' + (ch ? '<div class="grid g2"><div class="tile"><b style="color:var(--good)">' + cn.ic + '</b><span>wrong, then right</span></div><div class="tile"><b style="color:var(--bad)">' + cn.ci + '</b><span>right, then wrong</span></div><div class="tile"><b>' + cn.cc + '</b><span>right, right</span></div><div class="tile"><b>' + cn.ii + '</b><span>wrong, wrong</span></div></div>' : '<p class="sub">Appears once you answer the same question a second time.</p>') + '</section>' +
      '<section class="card"><h2>By yield</h2><div class="row" style="gap:20px"><div><span class="chip hy">High-yield</span><div class="num" style="margin-top:6px"><b style="font-size:1.4em">' + (hyKeys.hy[0] ? pc(hyKeys.hy[1], hyKeys.hy[0]) + '%' : '-') + '</b> <span class="sub">' + hyKeys.hy[0] + ' answers</span></div></div><div><span class="chip n">Low-yield</span><div class="num" style="margin-top:6px"><b style="font-size:1.4em">' + (hyKeys.ly[0] ? pc(hyKeys.ly[1], hyKeys.ly[0]) + '%' : '-') + '</b> <span class="sub">' + hyKeys.ly[0] + ' answers</span></div></div></div></section></div>' +
      (weak.length ? '<section class="card"><h2>Weakest lectures</h2><p class="hint" style="margin:-4px 0 6px">Lectures with at least 5 answers, lowest score first.</p>' + weak.map(function (x) { var p = pc(x.s.c, x.s.n); return '<div class="lr"><div class="t"><b>' + h(lfull(x.k)) + '</b><small>' + h(LEC[x.k].title) + '</small></div><div class="acts"><span class="num sub">' + p + '% of ' + x.s.n + '</span><button class="btn sm" data-act="startlec" data-k="' + x.k + '">Practice</button></div>' + bar(p, pcls(p)) + '</div>'; }).join('') + '</section>' : '') +
      '<section class="card"><h2>By subject, bank and lecture</h2>' + subjHtml + '</section>';
  }

  /* ---------- Notebook ---------- */
  function qRow(id, extra) {
    var q = BYID[id], l = LEC[q.k], stt = stOf(id);
    return '<div class="lr"><div class="t"><b>' + h(lname(q.k)) + '</b><small>' + h(q.q.length > 130 ? q.q.slice(0, 130) + '…' : q.q) + '</small>' + (extra || '') + '</div><div class="acts"><span class="chip ' + (stt === 'correct' ? 'g' : stt === 'incorrect' ? 'b' : 'n') + '">' + stt + '</span><button class="btn sm" data-act="single" data-id="' + id + '">Open</button></div></div>';
  }
  function searchIds(qs) {
    var terms = qs.toLowerCase().split(/\s+/).filter(Boolean); if (!terms.length) return [];
    var out = [];
    for (var i = 0; i < BANK.length && out.length < 60; i++) { var q = BANK[i], t = (q.q + ' ' + q.o.join(' ') + ' ' + (q.e || '')).toLowerCase(); if (terms.every(function (w) { return t.indexOf(w) > -1; })) out.push(q.i); }
    return out;
  }
  function renderNotes() {
    var nf = S.nf, body = '';
    var flagged = Object.keys(P.fl).map(Number), notes = Object.keys(P.nt).filter(function (id) { return P.nt[id]; }).map(Number), reps = Object.keys(P.rp).map(Number);
    if (nf === 'notes') body = notes.length ? notes.map(function (id) { return qRow(id, '<div class="msg" style="color:var(--ink)">' + h(P.nt[id]) + '</div>'); }).join('') : '<p class="empty">No notes yet. Open the Note button on any question to add one.</p>';
    else if (nf === 'flag') body = flagged.length ? flagged.map(function (id) { return qRow(id); }).join('') + '<div class="row" style="margin-top:12px"><button class="btn sm" data-act="startflag">Practice these ' + flagged.length + '</button><button class="btn sm ghost" data-act="unflagall">Clear all flags</button></div>' : '<p class="empty">No flagged questions.</p>';
    else if (nf === 'rep') body = reps.length ? reps.map(function (id) { return qRow(id, '<div class="msg" style="color:var(--ink)">' + h(P.rp[id] === 1 ? 'Reported' : P.rp[id]) + '</div>'); }).join('') + '<div class="row" style="margin-top:12px"><button class="btn sm" data-act="copyrep">Copy list to send to Claude</button></div><textarea class="mono" id="repout" aria-label="Report list" style="margin-top:8px;display:none"></textarea><p class="msg" id="repmsg"></p>' : '<p class="empty">Nothing reported. Use Report on a question that looks wrong or unclear.</p>';
    else body = '<input type="search" id="fq" placeholder="Search questions and explanations" value="' + h(S.fq) + '" style="width:100%" aria-label="Search"><div id="fres" style="margin-top:8px">' + findHtml(S.fq) + '</div>';
    return '<section class="card"><h2>Notebook</h2>' + seg('nf', nf, [['notes', 'Notes <small>' + notes.length + '</small>'], ['flag', 'Flagged <small>' + flagged.length + '</small>'], ['rep', 'Reported <small>' + reps.length + '</small>'], ['find', 'Find']]) + '<div style="margin-top:10px">' + body + '</div></section>';
  }
  function findHtml(qs) {
    if (!qs.trim()) return '<p class="empty">Type a word or two. All ' + BANK.length + ' questions are searched.</p>';
    var ids = searchIds(qs); return ids.length ? '<p class="hint" style="margin:0 0 4px">' + (ids.length >= 60 ? 'First 60 matches' : ids.length + ' match' + (ids.length === 1 ? '' : 'es')) + '</p>' + ids.map(function (id) { return qRow(id); }).join('') : '<p class="empty">No questions match.</p>';
  }

  /* ---------- Settings ---------- */
  function renderSet() {
    var nq = Object.keys(P.q).length;
    return renderAccount() + '<section class="card"><h2>Preferences</h2><div class="lbl">Text size</div>' + seg('fs', P.set.fs, [[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Extra large']]) +
      (STANDALONE ? '<div class="lbl" style="margin-top:12px">Theme</div>' + seg('theme', P.set.theme, [['auto', 'Match device'], ['light', 'Light'], ['dark', 'Dark']]) : '') +
      '<div class="lbl" style="margin-top:12px">Wrong answers</div>' + seg('autosrs', P.set.autoSrs ? 1 : 0, [[1, 'Add to Daily review'], [0, 'Do not add']]) +
      '<p class="hint">Applies to questions you get wrong in tests. Daily review itself always updates its own schedule.</p></section>' +
      '<section class="card"><h2>Back up your progress</h2><p class="sub">Browsers can clear saved data, and the online page and the offline file keep separate progress. Copy the text below somewhere safe. Paste it back here to restore, or into the other copy to move your progress across.</p>' +
      '<div class="row" style="margin-top:10px"><button class="btn" data-act="bkcopy">Copy progress</button><button class="btn" data-act="bkload">Load pasted progress</button>' + (STANDALONE ? '<button class="btn" data-act="bkfile">Download backup file</button>' : '') + '</div>' +
      '<textarea class="mono" id="bk" aria-label="Progress backup text" placeholder="Your progress text appears here" style="margin-top:8px">' + h(S.bk) + '</textarea><p class="msg" id="bkmsg"></p><p class="hint">' + nq + ' questions answered or omitted so far, ' + P.blocks.length + ' blocks saved.</p></section>' +
      '<section class="card"><h2>Bring over progress from a single-bank trainer</h2><p class="sub">If you used one of the older trainers, copy its progress text (Daily review, Review settings and backup) and paste it in the box above, pick the bank and press Import. Answers, missed questions and the review schedule come across.</p>' +
      '<div class="row" style="margin-top:10px"><select id="oldbank" aria-label="Which bank">' + BANKS.map(function (b) { return '<option value="' + b.idx + '">' + h(b.name) + '</option>'; }).join('') + '</select><button class="btn" data-act="oldimport">Import</button></div></section>' +
      '<section class="card"><h2>Start over</h2>' + (S.ask && S.ask.t === 'reset' ? '<p class="sub">This erases every answer, note, flag, block and review schedule on this device' + (SY.user ? ', in your cloud copy, and on your other signed-in devices when they next sync' : '') + '.</p><div class="row" style="margin-top:8px"><button class="btn bad" data-act="resetyes">Yes, erase everything</button><button class="btn ghost" data-act="delno">Cancel</button></div>' : '<button class="btn ghost" data-act="resetask">Erase all progress</button>') + '</section>';
  }

  /* ---------- question screen (test, review, single) ---------- */
  function revList() {
    var b = R.b, f = R.f;
    return b.ids.filter(function (id) {
      var a = (b.ans && b.ans[id]) || {};
      if (f === 'wrong') return a.ok === false;
      if (f === 'right') return a.ok === true;
      if (f === 'omit') return a.ok === null || a.ok === undefined;
      if (f === 'flag') return !!P.fl[id];
      return true;
    });
  }
  function ctx() {
    if (S.view === 'test') return { kind: 'test', b: T, ids: T.ids, i: T.i, id: T.ids[T.i] };
    if (S.view === 'review') { var l = revList(); if (R.pos >= l.length) R.pos = Math.max(0, l.length - 1); return { kind: 'review', b: R.b, ids: l, i: R.pos, id: l[R.pos] }; }
    return { kind: 'single', b: null, ids: [S.sid], i: 0, id: S.sid };
  }
  function stemHtml(q, a) {
    var hl = ((a && a.hl) || []).slice().sort(function (x, y) { return x[0] - y[0]; }), out = '', p = 0, t = q.q;
    hl.forEach(function (r) { out += h(t.slice(p, r[0])) + '<mark data-act="unhl" data-s="' + r[0] + '" title="Remove highlight">' + h(t.slice(r[0], r[1])) + '</mark>'; p = r[1]; });
    return out + h(t.slice(p));
  }
  function mergeRanges(rs) {
    rs.sort(function (a, b) { return a[0] - b[0]; }); var out = [];
    rs.forEach(function (r) { var l = out[out.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else out.push([r[0], r[1]]); }); return out;
  }
  function expHtml(q, a, c, ci) {
    var id = q.i, rec = P.q[id], l = LEC[q.k], banner = '', w = why(q);
    if (a.sel === -1 && a.sub) banner = '<div class="banner o">Marked as not known</div>';
    else if (a.sel !== null && a.sel !== undefined) banner = a.ok ? '<div class="banner g">Correct</div>' : '<div class="banner b">Incorrect</div>';
    else if (c.kind === 'review') banner = '<div class="banner o">Omitted</div>';
    var pane = '';
    if (S.pane && S.pane.id === id) {
      if (S.pane.t === 'note') pane = '<div><label class="lbl" for="notetx">Your note</label><textarea id="notetx" data-id="' + id + '" placeholder="Anything you want to remember about this question">' + h(P.nt[id] || '') + '</textarea></div>';
      else pane = '<div><label class="lbl" for="reptx">What looks wrong or unclear?</label><textarea id="reptx" data-id="' + id + '" placeholder="Wrong answer, typo, unclear wording...">' + h(P.rp[id] && P.rp[id] !== 1 ? P.rp[id] : '') + '</textarea><p class="hint">Saved on this device. Open Notebook, then Reported, to copy the list and send it to Claude for fixing.</p></div>';
    }
    var inSrs = !!SRS.cards[id];
    return '<div class="exp" id="exp">' + banner + '<p><b>Correct answer: ' + LET[ci] + ')</b> ' + h(q.o[q.a]) + '</p>' + (w ? '<p>' + h(w) + '</p>' : '') +
      '<div class="facts"><span class="chip">' + h(lfull(q.k)) + '</span>' + (q.h ? '<span class="chip hy">High-yield</span>' : '') + (rec && rec[0] ? '<span class="num">Answered ' + rec[0] + 'x, ' + rec[1] + ' correct' + (rec[0] ? ', average ' + Math.round(rec[4] / rec[0] / 1000) + ' s' : '') + '</span>' : '') + '</div>' +
      '<div class="row"><button class="btn sm' + (P.fl[id] ? ' flagon' : '') + '" data-act="flag" data-id="' + id + '">' + (P.fl[id] ? 'Flagged' : 'Flag') + '</button><button class="btn sm' + (P.nt[id] ? ' on' : '') + '" data-act="pane" data-t="note" data-id="' + id + '">' + (P.nt[id] ? 'Edit note' : 'Add note') + '</button><button class="btn sm' + (P.rp[id] ? ' on' : '') + '" data-act="pane" data-t="rep" data-id="' + id + '">' + (P.rp[id] ? 'Reported' : 'Report problem') + '</button>' + (c.kind !== 'test' || T.kind !== 'srs' ? '<button class="btn sm' + (inSrs ? ' on' : '') + '" data-act="srstoggle" data-id="' + id + '">' + (inSrs ? 'In Daily review' : 'Add to Daily review') + '</button>' : '') + '</div>' + pane + '</div>';
  }
  function qCard(c) {
    var q = BYID[c.id], a = (c.b && c.b.ans && c.b.ans[c.id]) || { sel: null }, perm = (c.b && c.b.perm && c.b.perm[c.id]) || q.o.map(function (_, i) { return i; });
    var reveal = c.kind !== 'test' || (T.mode !== 'timed' && !!a.sub), ci = perm.indexOf(q.a);
    var opts = perm.map(function (oi, k) {
      var cls = 'opt', mk = '', xp = '', picked = a.sel === k, st = a.st && a.st.indexOf(k) > -1;
      if (reveal) {
        cls += ' locked';
        if (k === ci) { cls += ' right'; mk = picked ? 'Your answer, correct' : 'Correct answer'; } else if (picked) { cls += ' wrong'; mk = 'Your answer'; }
        if (q.x && q.x[oi]) xp = '<span class="xp">' + h(q.x[oi]) + '</span>';
      } else { if (picked) cls += ' picked'; if (st) cls += ' struck'; }
      var xb = (!reveal && c.kind === 'test') ? '<button class="xbtn" data-act="strike" data-k="' + k + '" aria-pressed="' + !!st + '" aria-label="Cross out option ' + LET[k] + '" title="Cross out">&#10005;</button>' : '';
      return '<div class="' + cls + '" role="radio" aria-checked="' + picked + '" tabindex="0" data-act="' + (reveal ? 'none' : 'pick') + '" data-k="' + k + '"><span class="ltr">' + LET[k] + '</span><span class="tx"><span class="t">' + h(q.o[oi]) + '</span>' + (mk ? '<span class="mk">' + mk + '</span>' : '') + xp + '</span>' + xb + '</div>';
    }).join('');
    var meta = '<div class="qmeta"><span class="num">ID ' + q.i + '</span>' + (q.m ? '<span class="chip">Spot picture</span>' : '') + (P.fl[q.i] ? '<span class="chip hy">Flagged</span>' : '') + '</div>';
    return '<article class="qc' + (TS && TS.hl && c.kind === 'test' ? ' hlon' : '') + '" aria-label="Question">' + meta + (q.m ? '<img class="qimg" src="' + q.m + '" alt="Spot picture for this question">' : '') + '<p class="stem" id="stem">' + stemHtml(q, a) + '</p><div class="opts" role="radiogroup" aria-label="Answer options">' + opts + '</div>' + (reveal ? expHtml(q, a, c, ci) : '') + '</article>';
  }
  function navPane(c) {
    if (c.kind === 'single' || (c.kind === 'test' && T.kind === 'srs')) return '';
    var b = c.b, btns = c.ids.map(function (id, i) {
      var a = (b.ans && b.ans[id]) || {}, cls = 'qn';
      if (c.kind === 'test') { if (T.mode !== 'timed' && a.sub) cls += a.ok ? ' c' : ' w'; else if (a.sel !== null && a.sel !== undefined) cls += ' ans'; }
      else cls += a.ok === true ? ' c' : a.ok === false ? ' w' : '';
      if (i === c.i) cls += ' cur'; if (P.fl[id]) cls += ' fl';
      return '<button class="' + cls + '" data-act="goq" data-i="' + i + '" aria-label="Question ' + (i + 1) + (P.fl[id] ? ', flagged' : '') + '">' + (i + 1) + '</button>';
    }).join('');
    var lg = c.kind === 'test' && T.mode === 'timed' ? '<span><i class="qn ans" style="background:var(--accent-soft);border-color:var(--accent)"></i>Answered</span><span><i></i>Not answered</span><span><i style="background:var(--flag);border-color:var(--flag);border-radius:50%"></i>Flagged</span>' : '<span><i style="background:var(--good-soft);border-color:var(--good)"></i>Correct</span><span><i style="background:var(--bad-soft);border-color:var(--bad)"></i>Incorrect</span><span><i style="background:var(--flag);border-color:var(--flag);border-radius:50%"></i>Flagged</span>';
    return '<aside class="qnav nav-collapsed' + (TS && TS.nav ? ' open' : '') + '" aria-label="Question list"><div class="lbl">Questions</div><div class="grid5">' + btns + '</div><div class="legend">' + lg + '</div></aside>';
  }
  function renderQuestion() {
    var c = ctx(), q = BYID[c.id]; if (!q) { S.view = 'tab'; render(); return; }
    var a = (c.b && c.b.ans && c.b.ans[c.id]) || { sel: null }, n = c.ids.length, head = '', foot = '', top = '';
    if (c.kind === 'test') {
      var srs = T.kind === 'srs', lim = limitMs(), e = elapsed(), tmv = lim ? clk(lim - e) : clk(e);
      var left = srs ? T.ids.length - T.i : 0;
      head = '<div class="r1"><span class="chip">' + (srs ? 'Daily review' : T.mode === 'timed' ? 'Timed' : 'Tutor') + '</span><b class="num">' + (srs ? left + ' left' : 'Question ' + (T.i + 1) + ' of ' + n) + '</b>' + (srs ? '<span class="chip ' + (TS.fail[c.id] ? 'b' : TS.isNew[c.id] ? 'g' : '') + '">' + (TS.fail[c.id] ? 'Again' : TS.isNew[c.id] ? 'New' : 'Review') + '</span>' : '') + '<span class="sp"></span>' + (srs ? '' : '<span class="tm' + (lim && lim - e <= 60000 ? ' low' : '') + '" id="tm" role="timer" aria-label="' + (lim ? 'Time left' : 'Time elapsed') + '">' + tmv + '</span>') + '</div>' +
        '<div class="r2">' + (srs ? '' : '<button class="btn sm navtoggle" data-act="navtoggle" aria-label="Question list">List</button>') +
        (srs ? '' : '<button class="btn sm' + (P.fl[c.id] ? ' flagon' : '') + '" data-act="flag" data-id="' + c.id + '" aria-pressed="' + !!P.fl[c.id] + '">&#9873;<span class="lb"> ' + (P.fl[c.id] ? 'Flagged' : 'Flag') + '</span></button>') +
        '<button class="btn sm' + (TS.hl ? ' on' : '') + '" data-act="hl" aria-pressed="' + TS.hl + '">Highlight</button>' +
        '<button class="btn sm' + (P.nt[c.id] ? ' on' : '') + '" data-act="pane" data-t="note" data-id="' + c.id + '">Note</button>' +
        (srs ? '' : '<button class="btn sm" data-act="pause">Pause</button>') + '<span class="sp" style="flex:1"></span>' +
        (srs ? '<button class="btn sm ghost" data-act="srsquit">End<span class="lb"> session</span></button>' : '<button class="btn sm ghost" data-act="askend">End<span class="lb"> or suspend</span></button>') + '</div>';
      var askH = '';
      if (S.ask === 'end') {
        var answered = T.ids.filter(function (id) { var x = T.ans[id]; return x && x.sel !== null && x.sel !== undefined && x.sel >= 0; }).length, flg = T.ids.filter(function (id) { return P.fl[id]; }).length;
        askH = '<div class="overlay-ask" role="alertdialog" aria-label="End block"><b>End this block?</b><p class="sub">' + answered + ' of ' + n + ' answered' + (n - answered ? ', ' + (n - answered) + ' will count as omitted' : '') + (flg ? ', ' + flg + ' flagged' : '') + '.</p><div class="row"><button class="btn pri" data-act="endyes">End block and see results</button><button class="btn" data-act="suspend">Suspend, finish later</button><button class="btn ghost" data-act="askno">Keep going</button></div></div>';
      }
      var canSubmit = T.mode === 'tutor' || srs, last = T.i === n - 1, revealed = a.sub;
      if (srs) {
        var okFirst = revealed && a.ok && !TS.fail[c.id];
        foot = '<div class="qnav-btns">' + (!revealed ? '<button class="btn ghost" data-act="idk">I don&#39;t know</button><span class="sp"></span><button class="btn pri" data-act="submit"' + (a.sel === null || a.sel === undefined ? ' disabled' : '') + '>Submit</button>' : (okFirst ? '' : '<span class="sp"></span><button class="btn pri" data-act="next">Next</button>')) + '</div>';
        if (okFirst) { var pv = prevs(c.id); foot += '<div class="grade" role="group" aria-label="How well did you know it">' + [['Hard', 1], ['Good', 2], ['Easy', 3]].map(function (g, ix) { return '<button' + (g[1] === 2 ? ' class="dflt"' : '') + ' data-act="grade" data-g="' + g[1] + '"><span>' + g[0] + '</span><small>' + pv[ix] + '</small></button>'; }).join('') + '</div>'; }
        else if (revealed && a.ok && TS.fail[c.id]) foot += '<p class="hint">Back on track. It returns tomorrow.</p>';
        else if (revealed) foot += '<p class="hint">This one comes back in a few questions.</p>';
      } else {
        foot = '<div class="qnav-btns"><button class="btn" data-act="prev"' + (T.i === 0 ? ' disabled' : '') + '>Previous</button><span class="sp"></span>' + (canSubmit && !revealed ? '<button class="btn pri" data-act="submit"' + (a.sel === null || a.sel === undefined ? ' disabled' : '') + '>Submit</button>' : (last ? '<button class="btn pri" data-act="askend">End block</button>' : '<button class="btn pri" data-act="next">Next</button>')) + (canSubmit && !revealed && !last ? '<button class="btn" data-act="skip">Skip</button>' : '') + '</div>';
      }
      foot += '<p class="keys">Keys: A to E choose, Enter ' + (srs ? 'submit, then H hard, G good, E easy' : canSubmit ? 'submit or next' : 'next') + (srs ? '' : ', arrows move, F flag, H highlight, N note, P pause') + '.</p>';
      if (TS.paused) return '<div class="tv"><div class="tbar">' + head.split('<div class="r2">')[0] + '</div><div class="qc paused"><h2>Paused</h2><p class="sub" style="margin:8px 0 16px">The question is hidden and the clock is stopped.</p><button class="btn pri" data-act="unpause">Resume</button></div></div>';
      return '<div class="tv"><div class="tbar">' + head + '</div>' + '<div class="tbody' + (srs ? ' solo' : '') + '">' + navPane(c) + '<div style="min-width:0">' + askH + qCard(c) + (S.pane && S.pane.id === c.id && S.pane.t === 'note' && !(T.mode !== 'timed' && a.sub) ? paneBox(c.id) : '') + foot + '</div></div></div>';
    }
    if (c.kind === 'review') {
      var fl = R.f, cnt = function (f) { var keep = R.f; R.f = f; var l = revList().length; R.f = keep; return l; };
      head = '<div class="r1"><button class="btn sm" data-act="backres">&larr; Results</button><b class="num">Question ' + (n ? c.i + 1 : 0) + ' of ' + n + '</b><span class="sp"></span><span class="sub">' + h(R.b.title) + '</span></div><div class="r2">' + seg('rvf', fl, [['all', 'All <small>' + cnt('all') + '</small>'], ['wrong', 'Incorrect <small>' + cnt('wrong') + '</small>'], ['right', 'Correct <small>' + cnt('right') + '</small>'], ['omit', 'Omitted <small>' + cnt('omit') + '</small>'], ['flag', 'Flagged <small>' + cnt('flag') + '</small>']]) + '</div>';
      foot = '<div class="qnav-btns"><button class="btn" data-act="rprev"' + (c.i === 0 ? ' disabled' : '') + '>Previous</button><span class="sp"></span><button class="btn pri" data-act="rnext"' + (c.i >= n - 1 ? ' disabled' : '') + '>Next</button></div>';
      if (!n) return '<div class="tv"><div class="tbar">' + head + '</div><div class="qc empty" style="margin-top:14px">No questions in this filter.</div></div>';
      return '<div class="tv"><div class="tbar">' + head + '</div><div class="tbody">' + navPane(c) + '<div style="min-width:0">' + qCard(c) + foot + '</div></div></div>';
    }
    head = '<div class="r1"><button class="btn sm" data-act="backsingle">&larr; Back</button><b>Question</b><span class="sp"></span></div>';
    return '<div class="tv"><div class="tbar">' + head + '</div><div class="tbody solo"><div>' + qCard(c) + '</div></div></div>';
  }
  function paneBox(id) {
    return '<div class="card" style="margin-top:12px"><label class="lbl" for="notetx">Your note</label><textarea id="notetx" data-id="' + id + '">' + h(P.nt[id] || '') + '</textarea></div>';
  }

  /* ---------- results ---------- */
  function renderResult() {
    var b = T, s = b.sum, n = s.n, pct = pc(s.c, n), sr = b.srs;
    var secs = b.acc / 1000, per = {};
    b.ids.forEach(function (id) { var q = BYID[id], r = per[q.k] || (per[q.k] = { c: 0, n: 0 }), a = (b.ans && b.ans[id]) || {}; if (a.ok !== null && a.ok !== undefined) { r.n++; if (a.ok) r.c++; } else r.n++; });
    var rows = Object.keys(per).sort(function (x, y) { return x.split(':')[0] - y.split(':')[0] || x.split(':')[1] - y.split(':')[1]; }).map(function (k) { var r = per[k], p = pc(r.c, r.n); return '<div class="lr"><div class="t"><b>' + h(lfull(k)) + '</b><small>' + h(LEC[k].title) + '</small></div><div class="m">' + r.c + ' / ' + r.n + ' · ' + p + '%</div>' + bar(p, pcls(p)) + '</div>'; }).join('');
    var prev = P.blocks.filter(function (x) { return x.status === 'done' && x.kind !== 'srs' && x.sum && x !== b; }), pn = 0, pcn = 0; prev.forEach(function (x) { pn += x.sum.n; pcn += x.sum.c; });
    var table = b.ans ? b.ids.map(function (id, i) {
      var a = b.ans[id] || {}, q = BYID[id], st = a.ok === true ? 'c' : a.ok === false ? 'w' : 'o';
      return '<tr class="click" data-act="rvopen" data-i="' + i + '"><td class="num">' + (i + 1) + '</td><td><span class="dot ' + st + '" aria-hidden="true"></span> <span class="sr">' + (st === 'c' ? 'Correct' : st === 'w' ? 'Incorrect' : 'Omitted') + '</span></td><td>' + h(lname(q.k)) + '</td><td class="num">' + (a.ms ? Math.round(a.ms / 1000) + ' s' : '-') + '</td><td>' + (P.fl[id] ? '<span class="chip hy">Flagged</span>' : '') + '</td></tr>';
    }).join('') : '';
    var canRev = !!b.ans;
    return '<div class="page" style="padding-top:12px"><div class="row"><button class="btn sm" data-act="resdone">&larr; Done</button><h1 style="margin-left:4px">' + (sr ? (sr.quit ? 'Session ended' : 'Done for today') : h(b.title)) + '</h1></div>' +
      '<section class="card"><div class="row" style="gap:20px"><div class="donut" style="--c:' + pc(s.c, n) + ';--w:' + pc(s.w, n) + '" role="img" aria-label="' + pct + ' percent correct"><div><span>' + pct + '%<small>' + s.c + ' of ' + n + '</small></span></div></div>' +
      '<div style="flex:1;min-width:220px;display:grid;gap:10px"><div class="stack" aria-hidden="true"><i class="c" style="width:' + pc(s.c, n) + '%"></i><i class="w" style="width:' + pc(s.w, n) + '%"></i><i class="o" style="width:' + pc(s.o, n) + '%"></i></div><div class="grid g4"><div class="tile"><b style="color:var(--good)">' + s.c + '</b><span>Correct</span></div><div class="tile"><b style="color:var(--bad)">' + s.w + '</b><span>Incorrect</span></div><div class="tile"><b>' + s.o + '</b><span>Omitted</span></div><div class="tile"><b>' + clk(secs * 1000) + '</b><span>' + Math.round(secs / n) + ' s per question</span></div></div>' +
      '<p class="sub">' + (b.kind === 'srs' ? 'Daily review: ' + sr.rev + ' review' + (sr.rev === 1 ? '' : 's') + ' and ' + sr.newc + ' new. ' + (sr.left ? sr.left + ' still due today. ' : '') + sr.tomorrow + ' due tomorrow. The score counts first tries only.' : (b.mode === 'timed' ? 'Timed' : 'Tutor') + ' block' + (pn ? ' · your average on earlier blocks is ' + pc(pcn, pn) + '%' : '')) + '</p></div></div>' +
      '<div class="row" style="margin-top:14px">' + (canRev ? '<button class="btn pri" data-act="rvall">Review all</button>' + (s.w ? '<button class="btn" data-act="rvwrong">Review the ' + s.w + ' incorrect</button><button class="btn" data-act="redowrong">Redo the incorrect</button>' : '') : '') + '</div></section>' +
      '<section class="card"><h2>By lecture</h2>' + rows + '</section>' +
      (table ? '<section class="card"><h2>Questions</h2><div class="scroll"><table class="tbl"><thead><tr><th>#</th><th>Result</th><th>Lecture</th><th>Time</th><th></th></tr></thead><tbody>' + table + '</tbody></table></div></section>' : '') + '</div>';
  }

  /* ---------- render and events ---------- */
  function render() {
    if (S.view === 'load') return;
    var html;
    if (S.view === 'tab') {
      var inner = S.tab === 'home' ? renderHome() : S.tab === 'new' ? renderNew() : S.tab === 'daily' ? renderDaily() : S.tab === 'syl' ? renderSyl() : S.tab === 'prev' ? renderPrev() : S.tab === 'perf' ? renderPerf() : S.tab === 'notes' ? renderNotes() : renderSet();
      html = shell(inner);
    } else if (S.view === 'test' || S.view === 'review' || S.view === 'single') html = renderQuestion();
    else if (S.view === 'result') html = renderResult();
    app.innerHTML = html;
    if (S.view === 'tab' && S.focus) { var f = document.querySelector(S.focus); if (f) f.focus(); S.focus = null; }
  }
  function toTab(t) { S.view = 'tab'; S.tab = t; S.ask = null; render(); window.scrollTo(0, 0); }
  function copyText(txt, ta, msg) {
    if (ta) { ta.style.display = ''; ta.value = txt; ta.focus(); ta.select(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { if (msg) msg.textContent = 'Copied. Paste it somewhere safe.'; }, function () { if (msg) msg.textContent = 'Select the text above and copy it.'; });
    else if (msg) msg.textContent = 'Select the text above and copy it.';
  }
  function importProgress(txt) {
    var o = JSON.parse(txt); if (!o || typeof o !== 'object' || !o.q || typeof o.q !== 'object') throw new Error('shape');
    var p = defP(); mergeP(p, o); P = p; SRS = P.srs; CFG = P.cfg = Object.assign({}, CFGDEF, P.cfg); CFG.st = Object.assign({}, CFGDEF.st, CFG.st || {}); CFG.off = CFG.off || {};
    ['q', 'fl', 'nt', 'rp'].forEach(function (m) { Object.keys(P[m]).forEach(function (id) { if (!BYID[id]) delete P[m][id]; }); });
    Object.keys(SRS.cards).forEach(function (id) { if (!BYID[id]) delete SRS.cards[id]; });
    P.blocks.forEach(function (b) { if (b.status === 'active') b.status = 'susp'; }); P.act = null; applyLook(); SH = snap(P); persist(true);
  }
  function importOld(txt, bidx) {
    var o = JSON.parse(txt), n = 0, miss = {}, base = bidx * 10000;
    (o.missed || []).forEach(function (id) { miss[id] = 1; });
    (o.seen || []).forEach(function (id) { var g = base + id; if (BYID[g] && !P.q[g]) { P.q[g] = miss[id] ? [1, 0, 0, Date.now(), 0] : [1, 1, 1, Date.now(), 0]; n++; } });
    (o.missed || []).forEach(function (id) { var g = base + id; if (BYID[g] && !P.q[g]) { P.q[g] = [1, 0, 0, Date.now(), 0]; n++; } });
    var cn = 0; if (o.srs && o.srs.cards) Object.keys(o.srs.cards).forEach(function (id) { var g = base + (+id); if (BYID[g] && !SRS.cards[g]) { SRS.cards[g] = o.srs.cards[id]; cn++; } });
    persist(true); return { n: n, cn: cn };
  }

  app.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]'); if (!t || t.disabled) return;
    var act = t.getAttribute('data-act'), d = t.dataset, v = d.v;
    if (act === 'none') return;
    if (e.target.closest('.xbtn') && act === 'pick') return;
    switch (act) {
      case 'tab': toTab(d.t); return;
      case 'resume': resumeBlock(+d.id); return;
      case 'srsstart': startSrs(0); return;
      case 'srsmore': startSrs(10); return;
      case 'qweekly': startWeekly(); return;
      case 'qnew': startNew(20); return;
      case 'qwrong': startWrong(); return;
      case 'startflag': startBlock(shuffle(Object.keys(P.fl).map(Number)).slice(0, 40), 'tutor', 'Flagged questions'); return;
      case 'startlec': startLecture(d.k); return;
      case 'startcfg': startFromCfg(); return;
      case 'mode': CFG.mode = v; break;
      case 'secs': P.set.secs = +v; break;
      case 'order': CFG.order = v; break;
      case 'yld': CFG.yld = v; break;
      case 'spot': CFG.spot = v; break;
      case 'stud': CFG.stud = !CFG.stud; break;
      case 'st': CFG.st[d.k] = CFG.st[d.k] ? 0 : 1; break;
      case 'selall': CFG.off = {}; break;
      case 'selnone': LECKEYS.forEach(function (k) { CFG.off[k] = 1; }); break;
      case 'tsub': setKeys(keysSubj(d.s)); break;
      case 'tbank': setKeys(keysBank(+d.b)); break;
      case 'tgrp': setKeys(keysBank(+d.b).filter(function (k) { return LEC[k].g === d.g; })); break;
      case 'tlec': if (CFG.off[d.k]) delete CFG.off[d.k]; else CFG.off[d.k] = 1; break;
      case 'qcount': CFG.n = v === 'max' ? 100000 : +v; break;
      case 'srsset': SRS.o[d.k] = isNaN(+v) ? v : +v; break;
      case 'examclear': SRS.o.exam = ''; break;
      case 'stu': if (P.stu[d.k]) delete P.stu[d.k]; else P.stu[d.k] = Date.now(); break;
      case 'stuall': keysBank(+d.b).forEach(function (k) { if (!P.stu[k]) P.stu[k] = Date.now(); }); break;
      case 'stunone': keysBank(+d.b).forEach(function (k) { delete P.stu[k]; }); break;
      case 'delask': S.ask = { t: 'del', id: +d.id }; break;
      case 'delno': S.ask = null; break;
      case 'delyes': P.blocks = P.blocks.filter(function (b) { return b.id !== +d.id; }); S.ask = null; break;
      case 'openres': T = P.blocks.filter(function (b) { return b.id === +d.id; })[0]; if (!T) return; S.view = 'result'; render(); window.scrollTo(0, 0); return;
      case 'nf': S.nf = v; break;
      case 'unflagall': P.fl = {}; break;
      case 'single': S.back = S.view === 'tab' ? 'tab' : S.view; S.sid = +d.id; S.pane = null; S.view = 'single'; render(); window.scrollTo(0, 0); return;
      case 'backsingle': S.view = 'tab'; render(); return;
      case 'copyrep': var lines = Object.keys(P.rp).map(function (id) { var q = BYID[id]; return '[' + lfull(q.k) + '] ID ' + id + ': ' + q.q.slice(0, 160) + ' | note: ' + (P.rp[id] === 1 ? '' : P.rp[id]); }); copyText(lines.join('\n'), $('repout'), $('repmsg')); return;
      case 'fs': P.set.fs = +v; applyLook(); break;
      case 'theme': P.set.theme = v; applyLook(); break;
      case 'autosrs': P.set.autoSrs = v === '1'; break;
      case 'bkcopy': S.bk = JSON.stringify(P); var ta = $('bk'); ta.value = S.bk; copyText(S.bk, ta, $('bkmsg')); return;
            case 'bkfile': (function () { var blob = new Blob([JSON.stringify(P)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'qbank-progress-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); $('bkmsg').textContent = 'Backup file saved to your downloads.'; })(); return;
      case 'bkload': try { importProgress($('bk').value); S.bk = ''; render(); $('bkmsg').textContent = 'Progress loaded: ' + Object.keys(P.q).length + ' questions and ' + P.blocks.length + ' blocks.'; $('bkmsg').className = 'msg good'; } catch (err) { $('bkmsg').textContent = 'That text is not a progress backup. Paste the whole text you copied.'; $('bkmsg').className = 'msg bad'; } return;
      case 'oldimport': try { var r = importOld($('bk').value, +$('oldbank').value); $('bkmsg').textContent = 'Imported ' + r.n + ' answered questions and ' + r.cn + ' review cards.'; $('bkmsg').className = 'msg good'; } catch (err2) { $('bkmsg').textContent = 'That text is not a trainer progress backup.'; $('bkmsg').className = 'msg bad'; } return;
      case 'resetask': S.ask = { t: 'reset' }; break;
      case 'resetyes': var rs0 = P.rs; P = defP(); P.rs = SY.user ? Date.now() : rs0; SRS = P.srs; SH = snap(P); P.cfg = CFG = Object.assign({}, CFGDEF, { st: Object.assign({}, CFGDEF.st), off: {} }); S.ask = null; applyLook(); persist(true); break;
      /* test */
      case 'pick': pick(+d.k); return;
      case 'strike': strike(+d.k); return;
      case 'submit': submit(false); return;
      case 'idk': submit(true); return;
      case 'next': next(); return;
      case 'skip': if (T.i + 1 < T.ids.length) go(T.i + 1); return;
      case 'prev': go(T.i - 1); return;
      case 'goq': if (S.view === 'test') go(+d.i); else { R.pos = +d.i; S.pane = null; render(); window.scrollTo(0, 0); } return;
      case 'navtoggle': TS.nav = !TS.nav; render(); return;
      case 'flag': toggleFlag(+d.id); render(); return;
      case 'hl': TS.hl = !TS.hl; render(); return;
      case 'unhl': { var a0 = S.view === 'test' ? ans(cur()) : null; if (a0 && a0.hl) { a0.hl = a0.hl.filter(function (r) { return r[0] !== +d.s; }); persist(); render(); } return; }
      case 'pane': S.pane = S.pane && S.pane.id === +d.id && S.pane.t === d.t ? null : { t: d.t, id: +d.id }; render(); { var tx = $('notetx') || $('reptx'); if (tx) tx.focus(); } return;
      case 'srstoggle': if (SRS.cards[+d.id]) delete SRS.cards[+d.id]; else SRS.cards[+d.id] = { d: srsDay() + 1, i: 0, e: 2.5, r: 0, l: 0, f: 1 }; persist(); render(); return;
      case 'pause': pause(); return;
      case 'unpause': unpause(); return;
      case 'askend': S.ask = 'end'; render(); window.scrollTo(0, 0); return;
      case 'askno': S.ask = null; render(); return;
      case 'endyes': endBlock(false); return;
      case 'suspend': suspend(); return;
      case 'grade': srsGradeNow(+d.g); return;
      case 'srsquit': finishSrs(true); return;
      /* results and review */
      case 'resdone': S.view = 'tab'; S.tab = T && T.kind === 'srs' ? 'daily' : 'home'; render(); window.scrollTo(0, 0); return;
      case 'rvall': R = { b: T, f: 'all', pos: 0 }; S.view = 'review'; S.pane = null; render(); window.scrollTo(0, 0); return;
      case 'rvwrong': R = { b: T, f: 'wrong', pos: 0 }; S.view = 'review'; S.pane = null; render(); window.scrollTo(0, 0); return;
      case 'rvopen': R = { b: T, f: 'all', pos: +d.i }; S.view = 'review'; S.pane = null; render(); window.scrollTo(0, 0); return;
      case 'rvf': R.f = v; R.pos = 0; S.pane = null; break;
      case 'rprev': R.pos = Math.max(0, R.pos - 1); S.pane = null; render(); window.scrollTo(0, 0); return;
      case 'rnext': R.pos++; S.pane = null; render(); window.scrollTo(0, 0); return;
      case 'backres': S.view = 'result'; render(); window.scrollTo(0, 0); return;
      case 'redowrong': startBlock(shuffle(T.ids.filter(function (id) { return T.ans[id] && T.ans[id].ok === false; })), 'tutor', 'Redo: ' + T.title); return;
      case 'retry': boot(); return;
      case 'aclink': sendLink(); return;
      case 'accode': verifyCode(); return;
      case 'acgoogle': acMsg('Opening Google…'); SY.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl() } }).then(function (r) { if (r.error) acMsg('Google sign-in is not available: ' + r.error.message, 'bad'); }); return;
      case 'acsync': if (SM.uid) SM.dirty = true; cloudSync('manual'); return;
      case 'acout': signOut(); return;
      case 'ownload': ownLoad(); return;
      case 'owndl': ownDownload(); return;
      case 'acretry': sbLoad(); render(); return;
      default: return;
    }
    persist(); render();
  });
  function setKeys(keys) { var on = keys.every(function (k) { return !CFG.off[k]; }); keys.forEach(function (k) { if (on) CFG.off[k] = 1; else delete CFG.off[k]; }); }
  app.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'qn') { var v = Math.max(1, Math.floor(+t.value || 1)); CFG.n = v; var av = +$('availn').textContent; $('startn').textContent = Math.max(1, Math.min(v, av)); persist(); }
    else if (t.id === 'notetx') { var id = +t.dataset.id; if (t.value.trim()) P.nt[id] = t.value; else delete P.nt[id]; persist(); }
    else if (t.id === 'reptx') { var id2 = +t.dataset.id; if (t.value.trim()) P.rp[id2] = t.value; else P.rp[id2] = 1; persist(); }
    else if (t.id === 'acemail') SY.email = t.value;
    else if (t.id === 'fq') { S.fq = t.value; $('fres').innerHTML = findHtml(S.fq); }
  });
  app.addEventListener('change', function (e) { var t = e.target; if (t.id === 'examDate') { SRS.o.exam = t.value || ''; persist(); render(); } });
  app.addEventListener('toggle', function (e) { var t = e.target; if (t && t.tagName === 'DETAILS' && t.dataset.key) S.open[t.dataset.key] = t.open; }, true);
  app.addEventListener('pointerup', function (e) { if (S.view === 'test' && TS && TS.hl && e.target.closest && e.target.closest('#stem')) setTimeout(addHl, 0); });
  function addHl() {
    var el = $('stem'); if (!el) return; var sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    var r = sel.getRangeAt(0); if (!el.contains(r.startContainer) || !el.contains(r.endContainer)) return;
    var pre = document.createRange(); pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset);
    var s = pre.toString().length, e2 = s + r.toString().length; if (e2 <= s) return;
    var a = ans(cur()); a.hl = mergeRanges((a.hl || []).concat([[s, e2]])); sel.removeAllRanges(); persist(); render();
  }
  app.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key === 'Enter' && (t.id === 'acemail' || t.id === 'accode')) { e.preventDefault(); if (t.id === 'acemail') sendLink(); else verifyCode(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute && t.getAttribute('role') === 'radio' && t.getAttribute('data-act') === 'pick') { e.preventDefault(); pick(+t.dataset.k); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    var tg = e.target, tn = tg && tg.tagName; if (tn === 'INPUT' || tn === 'TEXTAREA' || tn === 'SELECT') return;
    var k = e.key.toLowerCase();
    if (S.view === 'review') { if (k === 'arrowright') { R.pos++; render(); e.preventDefault(); } else if (k === 'arrowleft') { R.pos = Math.max(0, R.pos - 1); render(); e.preventDefault(); } return; }
    if (S.view !== 'test' || !T || T.status !== 'active') return;
    if (TS.paused) { if (k === 'p' || k === 'enter') { unpause(); e.preventDefault(); } return; }
    if (S.ask) return;
    var srs = T.kind === 'srs', a = ans(cur());
    if (srs && a.sub) {
      if (a.ok && !TS.fail[cur()]) { if (k === 'h' || k === '1') srsGradeNow(1); else if (k === 'e' || k === '3') srsGradeNow(3); else if (k === 'g' || k === '2' || k === 'enter') srsGradeNow(2); else return; e.preventDefault(); }
      else if (k === 'enter' || k === 'arrowright' || k === 'g') { if (tg && tg.getAttribute && tg.getAttribute('data-act') === 'srsquit') return; srsNext(); e.preventDefault(); }
      return;
    }
    var i = 'abcde'.indexOf(k); if (i < 0 && k.length === 1 && k >= '1' && k <= '5') i = +k - 1;
    if (k.length === 1 && i > -1 && !(k === 'e' && false)) { pick(i); e.preventDefault(); return; }
    if (k === 'enter') { if (tg && tg.getAttribute && /^(srsquit|askend|pause|flag|hl|pane|navtoggle)$/.test(tg.getAttribute('data-act') || '')) return; if (a.sel === null || a.sel === undefined) { if (!srs && (T.mode === 'timed' || a.sub)) next(); return; } if (srs || (T.mode === 'tutor' && !a.sub)) submit(false); else next(); e.preventDefault(); }
    else if (srs) return;
    else if (k === 'arrowright') { if (T.i + 1 < T.ids.length) go(T.i + 1); e.preventDefault(); }
    else if (k === 'arrowleft') { go(T.i - 1); e.preventDefault(); }
    else if (k === 'f') { toggleFlag(cur()); render(); }
    else if (k === 'h') { TS.hl = !TS.hl; render(); }
    else if (k === 'n') { S.pane = S.pane ? null : { t: 'note', id: cur() }; render(); var tx = $('notetx'); if (tx) tx.focus(); e.preventDefault(); }
    else if (k === 'p') { pause(); }
  });
  function flush() {
    if (T && TS && S.view === 'test' && T.status === 'active' && T.kind !== 'srs') { var keep = T.acc; T.acc = elapsed(); persist(true); T.acc = keep; }
    else persist(true);
  }
  window.addEventListener('pagehide', function () { flush(); cloudSoon(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { flush(); cloudSoon(); }
    else if (SY.user && Date.now() - SY.at > 20000) cloudSync('pull');
    else if (SY.conf && !SY.sb) sbLoad();
  });

  /* ---------- cloud sync (optional, Supabase) ----------
     The whole progress object P is stored as one row per user in table qbank_progress (RLS: own row only).
     Change times: P.mt[kind][key] = ms of the last local change to that item (also kept after a delete, so
     deletes travel too). kinds: fl nt rp stu (maps in P), c (P.srs.cards), b (blocks, keyed by start time),
     x (whole set / cfg / srs.o). P.q entries carry their own time in r[3]. P.rs = time of "Erase all" while
     signed in: anything older than that on another device is dropped when the two meet. */
  var MK = ['fl', 'nt', 'rp', 'stu'], SH = null, TOMB = 180 * 864e5;
  function jm(o) { var r = {}; Object.keys(o || {}).forEach(function (k) { r[k] = JSON.stringify(o[k]); }); return r; }
  function bkey(b) { return b.t0 ? 't' + b.t0 : 'i' + b.id; }
  function bmap(arr) { var r = {}; (arr || []).forEach(function (b) { r[bkey(b)] = b; }); return r; }
  function xmap(p) { return { set: p.set, cfg: p.cfg, so: p.srs.o }; }
  function snap(p) { var s = { c: jm(p.srs.cards), b: jm(bmap(p.blocks)), x: jm(xmap(p)) }; MK.forEach(function (k) { s[k] = jm(p[k]); }); return s; }
  // compare with the last snapshot and record the time of every item that changed
  function stamp() {
    if (!SH) return;
    var cur = snap(P), now = Date.now(), mt = P.mt || (P.mt = {});
    Object.keys(cur).forEach(function (kd) {
      var a = cur[kd], b = SH[kd] || {}, m = mt[kd] || (mt[kd] = {});
      Object.keys(a).forEach(function (k) { if (a[k] !== b[k]) m[k] = now; });
      Object.keys(b).forEach(function (k) { if (!(k in a)) m[k] = now; });
    });
    SH = cur;
  }
  function num(x) { x = +x; return isFinite(x) ? x : 0; }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function ukeys() { var u = {}; for (var i = 0; i < arguments.length; i++) Object.keys(arguments[i] || {}).forEach(function (k) { u[k] = 1; }); return Object.keys(u); }
  function normD(x) { var p = defP(); if (x && typeof x === 'object') mergeP(p, x); p.mt = p.mt || {}; return p; }
  // keep only what changed after time R (the other side erased everything at R)
  function after(p, R) {
    var o = defP(), mt = p.mt || {}; o.rs = p.rs; o.bn = p.bn; o.mt = {};
    Object.keys(p.q).forEach(function (id) { if (num(p.q[id][3]) > R) o.q[id] = p.q[id]; });
    function keep(kd, src, dst) { var m = mt[kd] || {}, om = o.mt[kd] = {}; Object.keys(m).forEach(function (k) { if (num(m[k]) > R) { om[k] = m[k]; if (own(src, k)) dst[k] = src[k]; } }); }
    MK.forEach(function (kd) { keep(kd, p[kd], o[kd]); });
    keep('c', p.srs.cards, o.srs.cards);
    var bo = {}; keep('b', bmap(p.blocks), bo); o.blocks = Object.keys(bo).map(function (k) { return bo[k]; });
    var xo = {}; keep('x', xmap(p), xo); if (xo.set) o.set = xo.set; if (xo.cfg) o.cfg = xo.cfg; if (xo.so) o.srs.o = xo.so;
    return o;
  }
  // merge two progress objects. A = this device, B = cloud. Never drops an item unless a newer delete exists.
  // Returns { p: merged, fromA: true when the cloud copy is missing something this device has }.
  function mergeData(A0, B0) {
    var a = normD(A0), b = normD(B0), o = defP(), fromA = false, now = Date.now();
    var ra = num(a.rs), rb = num(b.rs);
    if (ra > rb) { b = after(b, ra); fromA = true; } else if (rb > ra) a = after(a, rb);
    o.rs = Math.max(ra, rb); o.mt = {};
    // question stats: newer last-answer time wins, then more attempts
    ukeys(a.q, b.q).forEach(function (id) {
      var x = a.q[id], y = b.q[id], useA = x && (!y || num(x[3]) > num(y[3]) || (num(x[3]) === num(y[3]) && num(x[0]) >= num(y[0])));
      o.q[id] = useA ? x : y;
      if (useA && (!y || x.join() !== y.join())) fromA = true;
    });
    function mm(kd, A, B, preferB) {
      var ma = (a.mt[kd]) || {}, mb = (b.mt[kd]) || {}, out = {}, om = o.mt[kd] = {};
      ukeys(A, B, ma, mb).forEach(function (k) {
        var ta = num(ma[k]), tb = num(mb[k]), ia = own(A, k), ib = own(B, k), useB;
        if (tb !== ta) useB = tb > ta; else if (ia !== ib) useB = ib; else useB = !!preferB;
        var src = useB ? B : A, t = Math.max(ta, tb);
        if (own(src, k)) out[k] = src[k];
        if (t && (own(src, k) || now - t < TOMB)) om[k] = t;
        if (!useB && (ta > tb || ia !== ib || (ia && JSON.stringify(A[k]) !== JSON.stringify(B[k])))) fromA = true;
      });
      return out;
    }
    MK.forEach(function (kd) { o[kd] = mm(kd, a[kd], b[kd]); });
    o.srs.cards = mm('c', a.srs.cards, b.srs.cards);
    var x = mm('x', xmap(a), xmap(b), true);
    o.set = Object.assign(defP().set, x.set || {}); o.cfg = x.cfg || {}; o.srs.o = Object.assign(newSrs().o, x.so || {});
    // blocks: by start time; two different blocks with the same number get renumbered (same result on every device)
    var bm = mm('b', bmap(a.blocks), bmap(b.blocks)), arr = Object.keys(bm).map(function (k) { return bm[k]; });
    arr.sort(function (p, q) { return num(p.t0) - num(q.t0) || num(p.id) - num(q.id); });
    var used = {}, mx = Math.max(num(a.bn), num(b.bn)); arr.forEach(function (bl) { mx = Math.max(mx, num(bl.id)); });
    arr.forEach(function (bl) { if (!bl.id || used[bl.id]) { bl.id = ++mx; fromA = true; } used[bl.id] = 1; });
    o.blocks = arr; o.bn = mx;
    // daily counts and counters only grow: keep the larger of each number
    ukeys(a.days, b.days).forEach(function (d) { var p = a.days[d] || [0, 0], q = b.days[d] || [0, 0]; o.days[d] = [Math.max(num(p[0]), num(q[0])), Math.max(num(p[1]), num(q[1]))]; if (num(p[0]) > num(q[0]) || num(p[1]) > num(q[1])) fromA = true; });
    ['cc', 'ci', 'ic', 'ii'].forEach(function (k) { o.cnt[k] = Math.max(num(a.cnt[k]), num(b.cnt[k])); if (num(a.cnt[k]) > num(b.cnt[k])) fromA = true; });
    ukeys(a.srs.log, b.srs.log).forEach(function (d) { var p = a.srs.log[d] || {}, q = b.srs.log[d] || {}; o.srs.log[d] = { n: Math.max(num(p.n), num(q.n)), r: Math.max(num(p.r), num(q.r)) }; if (num(p.n) > num(q.n) || num(p.r) > num(q.r)) fromA = true; });
    var sa = a.srs, sb = b.srs, src = num(sa.day) >= num(sb.day) ? sa : sb;
    o.srs.day = num(src.day);
    ['newDone', 'revDone', 'extra'].forEach(function (k) { o.srs[k] = num(sa.day) === num(sb.day) ? Math.max(num(sa[k]), num(sb[k])) : num(src[k]); });
    if (num(sa.day) > num(sb.day)) fromA = true;
    o.act = a.act;
    return { p: o, fromA: fromA };
  }
  // put a merged object into the live state without breaking references held by an open block
  function applyMerged(m) {
    ['q', 'fl', 'nt', 'rp', 'stu', 'days', 'cnt', 'bn', 'mt', 'rs', 'set', 'cfg'].forEach(function (k) { P[k] = m[k]; });
    Object.keys(m.srs).forEach(function (k) { P.srs[k] = m.srs[k]; });
    SRS = P.srs;
    var open = S.view === 'test' && T && T.status === 'active' && T.kind !== 'srs' ? T : null;
    P.blocks = m.blocks;
    P.blocks.forEach(function (b, i) { if (open && b !== open && bkey(b) === bkey(open)) P.blocks[i] = open; else if (b.status === 'active' && b !== open) b.status = 'susp'; });
    if (open && P.blocks.indexOf(open) < 0) P.blocks.push(open);
    P.act = open ? open.id : null;
    fixSrs(P); cleanP(); trimBlocks(); applyLook();
    SH = snap(P);
  }

  var CONF = window.QBANK_SUPABASE || {}, SKEY = 'yr2-qbank-sync', AKEY = 'yr2-qbank-auth', TABLE = 'qbank_progress';
  var SB_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js', SB_SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
  var SY = { conf: !OFFLINE && /^https:\/\/\S+$/.test(CONF.url || '') && !!CONF.anonKey, sb: null, loading: false, user: null, st: 'off', p: null, again: false, t: null, retry: 0, at: 0, msg: '', mcls: '', sent: '', email: '', err: '', quiet: false };
  var SM = (function () { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } })(); // { uid, rev, dirty, at }
  function saveSM() { try { localStorage.setItem(SKEY, JSON.stringify(SM)); } catch (e) { } }
  function hadLogin() { try { return !!localStorage.getItem(AKEY); } catch (e) { return false; } }
  (function () { // error coming back from a sign-in link (expired, already used...)
    var m = /error_description=([^&]+)/.exec(location.hash || '') || /error_description=([^&]+)/.exec(location.search || '');
    if (m) { SY.msg = 'Sign-in failed: ' + decodeURIComponent(m[1].replace(/\+/g, ' ')) + '. Ask for a new link.'; SY.mcls = 'bad'; }
  })();
  var STL = { syncing: 'Syncing…', pending: 'Syncing…', synced: 'Synced', offline: 'Offline', error: 'Sync error', connecting: 'Connecting…' };
  function stText() {
    var s = SY.st;
    if (s === 'synced') return 'Synced' + (SY.at ? ' at ' + new Date(SY.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '') + '.';
    if (s === 'offline') return 'Offline. ' + (SM.dirty ? 'Your changes are saved on this device and will upload when you are back online.' : 'Nothing waiting to upload.');
    if (s === 'error') return 'Could not sync: ' + SY.err + ' It will try again.';
    if (s === 'connecting') return 'Connecting…';
    return 'Syncing…';
  }
  function pill() {
    if (!SY.conf || !(SY.user || (!SY.sb && hadLogin())) || SY.st === 'off') return '';
    return '<button class="sync s-' + SY.st + '" id="syncst" data-act="tab" data-t="set" title="' + h(stText()) + '"><i aria-hidden="true"></i>' + STL[SY.st] + '</button>';
  }
  function setSt(st) {
    SY.st = st;
    var el = $('syncst'); if (el) { el.outerHTML = pill(); } else if (S.view === 'tab' && $('brandr')) $('brandr').innerHTML = pill();
    var a = $('acst'); if (a) { a.textContent = stText(); a.className = 'sub ' + (st === 'error' ? 'bad' : ''); }
  }
  function acRender() { if (S.view === 'tab' && S.tab === 'set') { var ae = document.activeElement, id = ae && ae.id; render(); if (id && $(id)) $(id).focus(); } else if (S.view === 'tab' && $('brandr')) $('brandr').innerHTML = pill(); }
  function sbLoad() {
    if (!SY.conf || SY.sb || SY.loading) return;
    if (navigator.onLine === false) { if (hadLogin()) setSt('offline'); return; }
    SY.loading = true; if (hadLogin()) setSt('connecting');
    var sc = document.createElement('script');
    sc.src = SB_JS; sc.integrity = SB_SRI; sc.crossOrigin = 'anonymous';
    sc.onload = function () {
      SY.loading = false;
      try {
        SY.sb = window.supabase.createClient(CONF.url, CONF.anonKey, { auth: { storageKey: AKEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
      } catch (e) { SY.err = 'bad settings in supabase-config.js.'; setSt('error'); return; }
      SY.sb.auth.onAuthStateChange(function (ev, session) { setTimeout(function () { onAuth(session); }, 0); });
      SY.sb.auth.getSession().then(function (r) { onAuth(r && r.data && r.data.session); });
    };
    sc.onerror = function () { sc.remove(); SY.loading = false; setSt(hadLogin() ? 'offline' : 'off'); acRender(); };
    document.head.appendChild(sc);
  }
  function onAuth(session) {
    var u = session && session.user, prev = SY.user;
    SY.user = u ? { id: u.id, email: u.email || '' } : null;
    if (u && (!prev || prev.id !== u.id)) {
      if (SM.uid !== u.id) { SM = { uid: u.id, rev: null, dirty: true }; saveSM(); }
      SY.sent = ''; SY.msg = ''; if (location.hash && /access_token|error/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
      acRender(); cloudSync('signin'); checkOwner();
    } else if (!u) { setSt('off'); if (prev) acRender(); else acRender(); }
  }
  function cloudDirty() {
    if (!SY.conf) return;
    if (!SM.dirty) { SM.dirty = true; saveSM(); }
    if (!SY.user) return;
    if (navigator.onLine === false) { setSt('offline'); return; }
    if (SY.st !== 'syncing') setSt('pending');
    cloudLater(4000);
  }
  function cloudLater(ms) { clearTimeout(SY.t); SY.t = setTimeout(function () { cloudSync('auto'); }, ms); }
  function cloudSoon() { if (SY.user && SM.dirty) cloudSync('now'); }
  function netErr(e) { return navigator.onLine === false || /fetch|network|load failed|timeout/i.test(String((e && (e.message || e.details)) || e)); }
  function errText(e) {
    var c = e && e.code, m = String((e && e.message) || e || 'unknown error');
    if (c === '42P01' || c === 'PGRST205' || /does not exist|could not find the table/i.test(m)) return 'the qbank_progress table is missing. Run the SQL from SUPABASE_SETUP.md.';
    if (c === '42501' || /row-level security|permission denied/i.test(m)) return 'the database refused access. Check the row-level security SQL in SUPABASE_SETUP.md.';
    return m.slice(0, 160) + (/[.!?]$/.test(m) ? '' : '.');
  }
  function cloudSync(why) {
    clearTimeout(SY.t); SY.t = null;
    if (!SY.user || !SY.sb) return Promise.resolve();
    if (SY.p) { SY.again = true; return SY.p; }
    if (navigator.onLine === false) { setSt('offline'); return Promise.resolve(); }
    setSt('syncing');
    SY.p = runSync(SY.user.id, 0, why).then(function () {
      SY.retry = 0; SY.err = ''; SY.at = Date.now(); SM.at = SY.at; saveSM();
      setSt(SM.dirty ? 'pending' : 'synced');
    }, function (e) {
      SY.err = errText(e); setSt(netErr(e) ? 'offline' : 'error');
      SY.retry = Math.min(6, SY.retry + 1); cloudLater(Math.min(300000, 4000 * Math.pow(2, SY.retry)));
    }).then(function () {
      SY.p = null;
      if (SY.again) { SY.again = false; if (SM.dirty) cloudLater(1500); }
      var ac = $('acct'); if (ac && ac.getAttribute('data-u') !== (SY.user ? SY.user.id : '')) acRender();
    });
    return SY.p;
  }
  function qr(pr) { return pr.then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function runSync(uid, n, why) {
    if (n > 4) return Promise.reject(new Error('the cloud copy kept changing while syncing.'));
    if (!SY.user || SY.user.id !== uid) return Promise.resolve();
    persist(true);
    var tb = SY.sb.from(TABLE);
    // quick path (page hidden, block finished): we know the cloud version, so only upload
    if (SM.dirty && SM.rev != null && why !== 'signin' && n === 0)
      return push(uid, SM.rev).then(function (ok) { return ok ? null : runSync(uid, n + 1, why); });
    return qr(tb.select('rev').eq('user_id', uid).maybeSingle()).then(function (row) {
      if (!row) return push(uid, null).then(function (ok) { return ok ? null : runSync(uid, n + 1, why); });
      if (row.rev === SM.rev) {
        if (!SM.dirty) return null;
        return push(uid, row.rev).then(function (ok) { return ok ? null : runSync(uid, n + 1, why); });
      }
      return qr(SY.sb.from(TABLE).select('data,rev').eq('user_id', uid).maybeSingle()).then(function (full) {
        if (!full) return runSync(uid, n + 1, why);
        persist(true);
        var m = mergeData(P, full.data || {});
        SY.quiet = true; applyMerged(m.p); persist(true); SY.quiet = false;
        SM.rev = full.rev; saveSM();
        if (S.view === 'tab' && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) render();
        if (!m.fromA && !SM.dirty) return null;
        return push(uid, full.rev).then(function (ok) { return ok ? null : runSync(uid, n + 1, why); });
      });
    });
  }
  // conditional write: only succeeds if nobody else wrote since version `rev`
  function push(uid, rev) {
    persist(true);
    var g = GEN, data = JSON.parse(lastJson), now = new Date().toISOString(), tb = SY.sb.from(TABLE);
    var pr = rev == null ? tb.insert({ user_id: uid, data: data, rev: 1, updated_at: now }).select('rev')
      : tb.update({ data: data, rev: rev + 1, updated_at: now }).eq('user_id', uid).eq('rev', rev).select('rev');
    return pr.then(function (r) {
      if (r.error) { if (r.error.code === '23505') return false; throw r.error; }
      if (!r.data || !r.data.length) return false;
      SM.rev = r.data[0].rev; if (GEN === g) SM.dirty = false; saveSM();
      return true;
    });
  }
  function redirectUrl() { return location.origin + location.pathname; }
  function acMsg(t, cls) { SY.msg = t; SY.mcls = cls || ''; var m = $('acmsg'); if (m) { m.textContent = t; m.className = 'msg ' + SY.mcls; } }
  function sendLink() {
    var em = (($('acemail') || {}).value || SY.email || '').trim(); SY.email = em;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { acMsg('Type your email address first.', 'bad'); return; }
    acMsg('Sending…');
    SY.sb.auth.signInWithOtp({ email: em, options: { emailRedirectTo: redirectUrl(), shouldCreateUser: true } }).then(function (r) {
      if (r.error) { acMsg(/rate limit/i.test(r.error.message) ? 'Too many emails for now (the free email service allows only a few per hour). Try again later.' : 'Could not send: ' + r.error.message, 'bad'); return; }
      SY.sent = em; SY.msg = ''; acRender();
    }, function () { acMsg('Could not reach the server. Check your connection.', 'bad'); });
  }
  function verifyCode() {
    var c = (($('accode') || {}).value || '').replace(/\D/g, '');
    if (c.length < 6) { acMsg('Type the code from the email.', 'bad'); return; }
    acMsg('Checking…');
    SY.sb.auth.verifyOtp({ email: SY.sent, token: c, type: 'email' }).then(function (r) { if (r.error) acMsg('That code did not work: ' + r.error.message, 'bad'); }, function () { acMsg('Could not reach the server.', 'bad'); });
  }
  function signOut() {
    acMsg('Signing out…');
    var pre = SM.dirty ? cloudSync('signout').catch(function () { }) : Promise.resolve();
    pre.then(function () { return SY.sb.auth.signOut({ scope: 'local' }); }).then(function () {
      SY.user = null; SY.owner = false; SY.ownRows = null; SM = {}; saveSM(); SY.msg = 'Signed out. Your progress is still on this device.'; SY.mcls = 'good'; setSt('off'); acRender();
    });
  }
  function renderAccount() {
    var head = '<section class="card" id="acct" data-u="' + (SY.user ? SY.user.id : '') + '"><h2>Account</h2>', msg = '<p class="msg ' + SY.mcls + '" id="acmsg" aria-live="polite">' + h(SY.msg) + '</p>';
    if (!SY.conf) return head + '<p class="sub">' + (OFFLINE ? 'Sign-in and cloud sync work on the online page, not in this offline file.' : 'Cloud sync is not set up yet. Put your Supabase project URL and anon key in <code>supabase-config.js</code> (see SUPABASE_SETUP.md). Everything works without an account. Your progress stays on this device.') + '</p></section>';
    if (!SY.sb) return head + '<p class="sub">' + (SY.loading ? 'Connecting…' : 'Cannot reach the sign-in service right now. Your progress is saved on this device.') + '</p>' + (SY.loading ? '' : '<div class="row" style="margin-top:8px"><button class="btn" data-act="acretry">Try again</button></div>') + msg + '</section>';
    if (SY.user) return head + '<p>Signed in as <b>' + h(SY.user.email) + '</b></p><p class="sub ' + (SY.st === 'error' ? 'bad' : '') + '" id="acst">' + h(stText()) + '</p>' +
      '<div class="row" style="margin-top:10px"><button class="btn" data-act="acsync">Sync now</button><button class="btn ghost" data-act="acout">Sign out</button></div>' + msg +
      (SY.owner ? '<p style="margin-top:8px"><span class="chip g">Owner</span> <span class="sub">You can see every account below.</span></p>' : '') +
      '<p class="hint">Your progress saves to your account a few seconds after each change, when a block ends and when you leave the page. Every device you sign in on is merged: for each question, flag, note, review card and block, the newest change wins. Signing out keeps your progress on this device.</p></section>' + renderOwner();
    return head + '<p class="sub">Optional. Sign in to back up your progress and use it on your phone and computer. Without an account everything still works on this device.</p>' +
      '<label class="lbl" for="acemail" style="display:block;margin-top:12px">Email</label><div class="row" style="margin-top:4px"><input type="email" id="acemail" autocomplete="email" inputmode="email" placeholder="you@example.com" value="' + h(SY.email) + '" style="flex:1;min-width:200px"><button class="btn pri" data-act="aclink">Email me a sign-in link</button></div>' +
      (SY.sent ? '<div class="acsent"><p class="good">Link sent to <b>' + h(SY.sent) + '</b>. Open it on this device. If the email has a code, you can type it here instead:</p><div class="row" style="margin-top:6px"><input type="text" id="accode" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Code" style="width:140px"><button class="btn" data-act="accode">Sign in with code</button></div></div>' : '') +
      (CONF.google ? '<div class="acor"><span>or</span></div><button class="btn gbtn" data-act="acgoogle">Continue with Google</button>' : '') + msg + '</section>';
  }

  /* ---------- owner panel: only for accounts listed in the qbank_owners table (added in the Supabase SQL editor) ---------- */
  function checkOwner() {
    if (!SY.sb || !SY.user) return;
    SY.sb.rpc('qbank_is_owner').then(function (r) { var o = !r.error && r.data === true; if (o !== !!SY.owner) { SY.owner = o; acRender(); } }, function () { });
  }
  function renderOwner() {
    if (!SY.owner) return '';
    var rows = SY.ownRows, body;
    if (!rows) body = '<p class="sub">See every signed-in user’s progress, and download all cloud data as a backup.</p>';
    else if (!rows.length) body = '<p class="sub">No accounts have synced yet.</p>';
    else body = '<div class="scroll"><table class="tbl"><thead><tr><th>Account</th><th>Used</th><th>Correct</th><th>Blocks</th><th>Last sync</th></tr></thead><tbody>' + rows.map(function (r) {
      return '<tr><td>' + h(r.email || r.user_id) + (SY.user && r.user_id === SY.user.id ? ' <span class="chip">You</span>' : '') + '</td><td class="num">' + num(r.answered) + '</td><td class="num">' + (num(r.attempts) ? pc(num(r.correct), num(r.attempts)) + '%' : '-') + '</td><td class="num">' + num(r.blocks) + '</td><td class="sub">' + h(fdate(r.updated_at)) + '</td></tr>';
    }).join('') + '</tbody></table></div><p class="hint">' + rows.length + ' account' + (rows.length === 1 ? '' : 's') + '. Used = questions answered at least once.</p>';
    return '<section class="card" id="owner"><h2>Owner: all accounts</h2>' + body + '<div class="row" style="margin-top:10px"><button class="btn" data-act="ownload">' + (rows ? 'Refresh' : 'Show all accounts') + '</button><button class="btn" data-act="owndl">Download all cloud data</button></div><p class="msg" id="ownmsg"></p></section>';
  }
  function ownMsg(t, cls) { var m = $('ownmsg'); if (m) { m.textContent = t; m.className = 'msg ' + (cls || ''); } }
  function ownLoad() {
    ownMsg('Loading…');
    SY.sb.rpc('qbank_owner_overview').then(function (r) { if (r.error) { ownMsg('Could not load: ' + errText(r.error), 'bad'); return; } SY.ownRows = r.data || []; acRender(); }, function () { ownMsg('Could not reach the server.', 'bad'); });
  }
  function ownDownload() {
    ownMsg('Downloading…');
    SY.sb.from(TABLE).select('user_id,updated_at,rev,data').then(function (r) {
      if (r.error) { ownMsg('Could not download: ' + errText(r.error), 'bad'); return; }
      var blob = new Blob([JSON.stringify(r.data)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'qbank-all-accounts-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove();
      ownMsg('Saved ' + r.data.length + ' account' + (r.data.length === 1 ? '' : 's') + ' to your downloads.', 'good');
    }, function () { ownMsg('Could not reach the server.', 'bad'); });
  }
  window.addEventListener('online', function () { if (!SY.conf) return; if (!SY.sb) sbLoad(); else cloudSync('online'); });
  window.addEventListener('offline', function () { if (SY.user) setSt('offline'); });

  /* ---------- boot ---------- */
  function boot() {
    applyLook();
    app.innerHTML = '<div class="brand"><b>Year 2 QBank</b></div><p class="sub">Loading questions...</p><div class="loadbar"><i></i></div>';
    var el = document.getElementById('bankdata'), p;
    if (el) p = Promise.resolve(JSON.parse(el.textContent));
    else p = fetch('bank.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    p.then(function (d) { init(d); S.view = 'tab'; S.tab = 'home'; srsDay(); render(); window.__qbank = { P: function () { return P; }, S: S, SY: SY, SM: function () { return SM; }, merge: mergeData, sync: cloudSync }; sbLoad(); }).catch(function (err) {
      app.innerHTML = '<div class="brand"><b>Year 2 QBank</b></div><div class="card" style="margin-top:16px;border-color:var(--bad)"><b>The questions did not load</b><p class="sub">Check your connection and try again.</p><p style="margin-top:10px"><button class="btn pri" data-act="retry">Try again</button></p></div>';
    });
  }
  boot();
})();
