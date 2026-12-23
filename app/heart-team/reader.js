/* Automatic reading on this device: runs the two networks in a worker, turns frames into draft lesions, and keeps the learning log. */
const NET_WORKER = `
let A, T; const ort = self.ORT;
const ln = x => 1 / (1 + Math.exp(-x));
onmessage = async e => { const m = e.data; try {
  if (m.init) { ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmBinary = m.init.wasm;
    A = await ort.InferenceSession.create(new Uint8Array(m.init.anat), {executionProviders: ['wasm']}); T = await ort.InferenceSession.create(new Uint8Array(m.init.sten), {executionProviders: ['wasm']}); return postMessage({id: m.id}); }
  const x = {input: new ort.Tensor('float32', m.x, [1, 1, 512, 512])}, a = await A.run(x), L = a.logits.data, n = 262144, seg = new Uint8Array(n), st = new Uint8Array(n), best = new Float32Array(n).fill(-1e9);
  for (let k = 0; k < 26; k++) for (let i = 0, o = k * n; i < n; i++) if (L[o + i] > best[i]) { best[i] = L[o + i]; seg[i] = k; }
  const t = (await T.run(x)).logits.data; for (let i = 0; i < n; i++) st[i] = AUTO.enc(ln(t[i]));
  const r = AUTO.frame(seg, st); r.feat = Array.from(a.feat.data); postMessage({id: m.id, r});
} catch (err) { postMessage({id: m.id, err: String(err && err.message || err)}); } };`;
let netW = null, netReady = null, netN = 0; const netCb = new Map();
function netAsk(msg, tr = []) { return new Promise((res, rej) => { msg.id = ++netN; netCb.set(msg.id, [res, rej]); netW.postMessage(msg, tr); }); }
async function asset(id, say) {            // built in to the single-file editions, beside the page in the others
  let u; const el = document.getElementById('ai-' + id);
  if (el) { const s = el.textContent; u = new Uint8Array(await (await new Blob([await b64bytes(s)])).arrayBuffer()); }
  else { const r = await fetch('ai/' + id + '.bin'); if (!r.ok) throw new Error('the reading model is missing'); u = new Uint8Array(await r.arrayBuffer()); }
  return window.DecompressionStream ? new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : pako.ungzip(u).buffer;
}
async function b64bytes(s) { const out = [], step = 4 << 20; for (let i = 0; i < s.length; i += step) { const b = atob(s.slice(i, i + step)), a = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) a[k] = b.charCodeAt(k); out.push(a); await wait(0); } return new Blob(out).arrayBuffer(); }
function netStart() {
  return netReady = netReady || (async () => {
    const [ort, wasm, anat, sten] = [await asset('ort'), await asset('wasm'), await asset('anat'), await asset('sten')];
    netW = new Worker(URL.createObjectURL(new Blob([new TextDecoder().decode(ort).replace(/export\{([^}]*)\};?/, (_, x) => 'self.ORT={' + x.split(',').map(y => { const [a, b] = y.split(' as '); return `${b || a}:${a}`; }).join() + '};').replace(/import\.meta\.url/g, '"https://local/x.js"'), '\n' + document.getElementById('autocode').textContent + '\n{' + NET_WORKER + '}'], {type: 'text/javascript'})));
    netW.onmessage = e => { const c = netCb.get(e.data.id); netCb.delete(e.data.id); if (c) e.data.err ? c[1](new Error(e.data.err)) : c[0](e.data.r); }; netW.onerror = e => { console.error('reader', e.message, e.lineno); for (const c of netCb.values()) c[1](new Error(e.message || 'the reader stopped')); netCb.clear(); netW = null; netReady = null; };
    await netAsk({init: {wasm, anat, sten}}, [wasm, anat, sten]);
  })().catch(e => { netReady = null; throw e; });
}
function netInput(img, c) {                // masked and cropped frame, letterboxed to 512 x 512, standardised over the picture only
  const k = document.createElement('canvas'), q = k.getContext('2d', {willReadFrequently: true}), b = box(c), s = 512 / Math.max(b.w, b.h); paintFrame(q, img, c, s, '');
  const w = Math.min(512, k.width), h = Math.min(512, k.height), d = q.getImageData(0, 0, w, h).data, ox = (512 - w) >> 1, oy = (512 - h) >> 1, x = new Float32Array(262144); let m = 0, v = 0; const n = w * h, y = new Float32Array(n);
  for (let i = 0; i < n; i++) { y[i] = (d[4 * i] * 299 + d[4 * i + 1] * 587 + d[4 * i + 2] * 114) / 1000; m += y[i]; } m /= n; for (let i = 0; i < n; i++) v += (y[i] - m) ** 2; v = Math.sqrt(v / n) + 1e-6;
  for (let r = 0; r < h; r++) for (let c2 = 0; c2 < w; c2++) x[(r + oy) * 512 + c2 + ox] = (y[r * w + c2] - m) / v;
  return {x, map: ([a, e, W, H]) => [(a - ox) / w, (e - oy) / h, W / w, H / h]};
}
async function bestFrame(c) {              // the frame where most fine dark structure has appeared over the still background (ribs, spine and catheter cancel out)
  if (c.n < 4) return c.n >> 1; const N = Math.min(30, c.n), W = 128, b = box(c), H = Math.max(16, Math.round(W * b.h / b.w)), idx = [], fr = [];
  for (let k = 0; k < N; k++) { const i = Math.round(k * (c.n - 1) / (N - 1)); paintFrame(qg, await frameOf(c, i), c, W / b.w, ''); const d = qg.getImageData(0, 0, W, Math.min(H, qc.height)).data, y = new Float32Array(W * H); for (let p = 0; p < d.length / 4; p++) y[p] = (d[4 * p] * 2 + d[4 * p + 1] * 5 + d[4 * p + 2]) / 8; idx.push(i); fr.push(y); }
  const bg = new Float32Array(W * H), col = new Float32Array(N), top = Math.max(1, Math.floor(N / 6)); for (let p = 0; p < bg.length; p++) { for (let k = 0; k < N; k++) col[k] = fr[k][p]; col.sort(); bg[p] = col[N - top]; }
  const v = fr.map(y => { const I = new Float64Array((W + 1) * (H + 1)); for (let r = 0; r < H; r++) { let a = 0; for (let x = 0; x < W; x++) { a += bg[r * W + x] - y[r * W + x]; I[(r + 1) * (W + 1) + x + 1] = I[r * (W + 1) + x + 1] + a; } }
    let e = 0; for (let r = 8; r < H - 8; r++) for (let x = 8; x < W - 8; x++) { const A = (r - 7) * (W + 1) + x - 7, B = (r + 8) * (W + 1) + x - 7; e += Math.max(0, bg[r * W + x] - y[r * W + x] - (I[B + 15] - I[B] - I[A + 15] + I[A]) / 225 - 5); } return e; });
  const s = v.map((o, i) => (v[i - 1] ?? o) * .25 + o * .5 + (v[i + 1] ?? o) * .25); return idx[s.indexOf(Math.max(...s))];
}
const angleOf = c => { const m = /(LAO|RAO)\D{0,3}(\d+)/i.exec(c.view || ''), n = /(CRA|CAU)\w*\D{0,3}(\d+)/i.exec(c.view || ''); return m || n ? [m ? (/^L/i.test(m[1]) ? 1 : -1) * m[2] : 0, n ? (/^CR/i.test(n[1]) ? 1 : -1) * n[2] : 0] : null; };

let reading1 = false, readMsg = '';
async function autoRead() {
  if (reading1 || !clips.length) return; if (S.lesions.some(l => l.confirmed) && !await ask('Read again?', 'Lesions you have already confirmed are kept. Unconfirmed automatic lesions are replaced.')) return;
  stop(); reading1 = true; const t0 = performance.now(), frames = [], bad = []; const say = t => { readMsg = t; rAuto(); };
  try {
    say('Loading the reading model. The first time takes longest.'); await netStart(); S.keys = S.keys.filter(k => !k.auto || k.used);
    for (let i = 0; i < clips.length; i++) { const c = clips[i]; say(`Reading view ${i + 1} of ${clips.length}…`);
      try { const f = await bestFrame(c), img = await frameOf(c, f), inp = netInput(img, c), r = await netAsk({x: inp.x}, [inp.x.buffer]); if (!r.side) { bad.push(`run ${c.no}: no coronary artery recognised`); continue; }
        const known = angleOf(c), a = known || AUTO.angles(r.feat), k = document.createElement('canvas'); paintFrame(k.getContext('2d'), img, c, Math.min(1, 1400 / box(c).w), '');
        r.view = a ? AUTO.viewName(a, r.side) : ''; r.boxes = r.regions.map(x => ({...x, box: inp.map(x.box)})); delete r.feat; r.regions = r.boxes;
        const key = {id: 'k' + Date.now().toString(36) + i, run: c.no, frame: f + 1, view: `${r.side === 'R' ? 'RCA' : 'LCA'}: ${r.view}`, angle: known ? c.view : '', guessed: !known, auto: true, src: k.toDataURL('image/jpeg', .88), note: '', safe: false, warn: ''}; r.key = key.id; S.keys.push(key); frames.push(r);
      } catch (e) { bad.push(`run ${c.no}: ${e.message}`); } }
    if (!frames.length) throw new Error('no coronary artery was recognised. Crop to the image and try again. ' + bad.join('; '));
    const res = AUTO.study(frames, prior); if (res.nR && res.nL) S.dom = res.pdaL > res.distalR * 1.2 ? 'left' : 'right';
    S.lesions = S.lesions.filter(l => l.confirmed || l.source !== 'auto'); const uid = S.auto?.uid || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), old = (S.auto?.items || []).filter(x => x.src !== 'auto');
    const mk = (l, less) => { const h = l.hits.map(x => ({key: frames[x.frame].key, box: x.box, view: S.keys.find(k => k.id === frames[x.frame].key).view, conf: x.conf})).sort((a, b) => b.conf - a.conf); return {id: 'A' + (++seq) + uid, src: 'auto', segs: l.segs, conf: +l.conf.toFixed(2), hits: h, seenIn: l.seenIn, less}; };
    const have = new Set(S.lesions.flatMap(l => l.segs.map(s => s.id))), items = [...res.lesions.map(l => mk(l, false)), ...res.less.map(c => mk({segs: [c.seg], conf: c.conf, hits: c.hits, seenIn: c.seenIn}, true))];
    S.auto = {uid, items: [...old, ...items], views: frames.map(f => ({side: f.side, view: f.view})), secs: Math.round((performance.now() - t0) / 1000), nR: res.nR, nL: res.nL, total: null, bad};
    for (const it of items) if (!it.less && !it.segs.some(s => have.has(s))) S.lesions.push(fromItem(it));
    S.none = false; S.looked = false; S.auto.total = sc().total; act = -1; touch(); readMsg = ''; toast(`${items.filter(i => !i.less).length} suspected lesions found. Confirm or reject each one.`); reading1 = false; show('score'); scrollTo(0, 0);
  } catch (e) { readMsg = 'Not read: ' + e.message; } finally { reading1 = false; rAuto(); rAngio(); }
}
const fromItem = it => ({...SYN.blank(), id: 'L' + (++seq), autoId: it.id, source: 'auto', segs: it.segs.filter(s => SYN.weight(s, S.dom) !== null).map(id => ({id, to: false}))});
function rAuto() { const el = $('#auto'); if (!el) return; el.innerHTML = `<div class="row"><button class="go" id="readall" ${reading1 || !clips.length ? 'disabled' : ''}>Read ${clips.length || ''} view${clips.length === 1 ? '' : 's'} automatically</button><span class="sm" role="status">${esc(readMsg || (clips.length ? 'Runs on this device. Nothing is sent. Allow about 15 seconds a view, longer on a phone.' : 'Add four or five views first: at least one of the right coronary and three of the left.'))}</span></div>${S.auto?.bad?.length ? `<p class="sm mut">Not used: ${S.auto.bad.map(esc).join('; ')}.</p>` : ''}`; }
$('#auto').addEventListener('click', e => { if (e.target.id === 'readall') autoRead(); });

const learnedText = () => { const o = {}; for (const c of LOG) for (const i of c.items) if (i.src === 'ai') for (const s of i.segs) { const x = o[s] = o[s] || [0, 0]; x[1]++; if (i.out === 'ok') x[0]++; } const m = LOG.flatMap(c => c.ai == null ? [] : c.missed.ai.flat()).reduce((a, s) => (a[s] = (a[s] || 0) + 1, a), {});
  const a = Object.entries(o).filter(([, v]) => v[1] >= 3).map(([s, v]) => `segment ${s}: ${v[0]} of ${v[1]} of your suggestions confirmed`), b = Object.entries(m).filter(([, n]) => n >= 2).map(([s, n]) => `segment ${s}: missed ${n} times`); return a.length + b.length ? `\n\nYour record with this cardiologist in earlier cases, to calibrate how readily you report each segment (judge this case only on its own frames): ${[...a, ...b].join('; ')}.` : ''; };

/* ---------- review cards ---------- */
const itemOf = l => (S.auto?.items || []).find(i => i.id === l.autoId);
const evidence = it => it?.hits?.length ? `<div class="thumbs ev">${it.hits.slice(0, 3).map(h => { const k = S.keys.find(x => x.id === h.key); if (!k) return ''; const z = 2.4, cl = v => Math.max(0, Math.min(1 - 1 / z, v)) * -100, b = h.box;
  return `<figure><button class="pic" data-zoom aria-label="Switch between close-up and whole frame"><span class="in" ${b ? `style="--z:${z};--x:${cl(b[0] + b[2] / 2 - .5 / z).toFixed(1)}%;--y:${cl(b[1] + b[3] / 2 - .5 / z).toFixed(1)}%"` : ''}><img src="${esc(k.src)}" alt="Suspected lesion in ${esc(k.view)}">${b ? `<i style="left:${Math.max(0, b[0] * 100 - 1.5)}%;top:${Math.max(0, b[1] * 100 - 1.5)}%;width:${b[2] * 100 + 3}%;height:${b[3] * 100 + 3}%"></i>` : ''}</span></button><figcaption>${esc(k.view)}</figcaption></figure>`; }).join('')}</div><p class="sm mut" style="margin-top:4px">Tap a picture to see the whole frame.</p>` : '';
document.addEventListener('click', e => { const z = e.target.closest('[data-zoom]'); if (z) z.classList.toggle('full'); });
function quickCard(l, i) { const it = itemOf(l); if (!it || l.confirmed || it.src !== 'auto') return '';
  return `${evidence(it)}<p class="sm" style="margin:8px 0">Seen in ${it.hits.length} of ${Math.max(it.seenIn, it.hits.length)} view${Math.max(it.seenIn, it.hits.length) === 1 ? '' : 's'} showing this segment. Model confidence ${it.conf >= .75 ? 'higher' : it.conf >= .55 ? 'middling' : 'low'}.</p><div class="row"><b class="sm">Real lesion? Confirm as</b>${['50-69', '70-89', '90-99', '100'].map(p => `<button data-q="${p}">${p.replace('-', '–')}%</button>`).join('')}<button class="bad" data-a="del">Not a lesion</button></div><p class="sm mut" style="margin-top:6px">Wrong segment? Open it and tap the map. Bifurcation, length, calcium, thrombus and tortuosity are not read: add them under Open.</p>`; }
function autoSummary() { const a = S.auto; if (!a) return ''; const less = a.items.filter(i => i.less && !S.lesions.some(l => l.segs.some(s => i.segs.includes(s.id)))), warn = [!a.nR && 'No right coronary view was read', !a.nL && 'No left coronary view was read', a.nL && a.nL < 3 && `Only ${a.nL} left coronary view${a.nL === 1 ? '' : 's'} read`].filter(Boolean);
  return `<div class="note" style="margin:12px 0"><b>Read automatically:</b> ${a.nL} left and ${a.nR} right coronary view${a.nL + a.nR === 1 ? '' : 's'}, draft score ${a.total}. Dominance was read as ${S.dom}: check it.${warn.length ? `<br><b>${warn.join('. ')}.</b> Disease there would be missed.` : ''}</div><div class="note stop" style="margin:12px 0"><b>This draft is likely to be incomplete and too low.</b> In testing it found 4 in 10 lesions, none of 5 left main lesions and 1 of 6 occlusions. Look at every segment yourself and add what is missing.<label class="c"><input type="checkbox" id="looked" ${S.looked ? 'checked' : ''}>I have looked at every segment myself, left main included</label></div>${less.length ? `<details open class="sm" style="margin-bottom:12px"><summary><b>${less.length} less likely finding${less.length === 1 ? '' : 's'}</b>, not scored</summary>${less.map(i => `<div class="lesion"><b>${i.segs.map(s => `${s} ${SYN.SEG[s][0]}`).join(' + ')}</b>${evidence(i)}<button data-add="${i.id}" style="margin-top:8px">Add as a lesion</button></div>`).join('')}</details>` : ''}`; }
$('#autosum').addEventListener('change', e => { if (e.target.id === 'looked') { S.looked = e.target.checked; touch(); learn(); } });
$('#autosum').addEventListener('click', e => { const id = e.target.dataset.add; if (!id) return; S.lesions.push(fromItem(S.auto.items.find(i => i.id === id))); act = -1; touch(); rScore(); });

/* ---------- learning log: segment, view and outcome only. No name, code, image, date or clinical detail ---------- */
const LKEY = 'heart-team-learning'; let LOG = []; try { LOG = JSON.parse(localStorage.getItem(LKEY)) || []; } catch {}
const saveLog = () => { try { localStorage.setItem(LKEY, JSON.stringify(LOG)); } catch {} };
function learn() {                         // called whenever the whole score becomes confirmed; the same case replaces its earlier entry
  const a = S.auto; if (!a || !S.looked || !allOK() || S.lesions.some(l => l.confirmed && !l.segs.length)) return; const fin = S.lesions.map(l => l.segs.map(s => s.id)), all = fin.flat();
  const items = a.items.map(i => { const l = S.lesions.find(x => x.autoId === i.id), hit = i.segs.filter(s => all.includes(s)); return {src: i.src, segs: i.segs, conf: i.conf, less: !!i.less, views: i.hits.map(h => S.keys.find(k => k.id === h.key)?.view || h.view), out: hit.length ? 'ok' : l ? 'moved' : 'no', to: l && !hit.length ? l.segs.map(s => s.id) : undefined}; });
  const missed = src => a.items.some(i => i.src === src) || src === 'auto' ? fin.filter(f => !a.items.some(i => i.src === src && !i.less && i.segs.some(s => f.includes(s)))) : [];
  LOG = LOG.filter(x => x.uid !== a.uid); LOG.push({uid: a.uid, v: VERSION, items, missed: {auto: missed('auto'), ai: missed('ai')}, n: fin.length, views: a.views, auto: a.total, ai: a.aiTotal ?? null, final: sc().total}); if (LOG.length > 2000) LOG.shift(); saveLog();
}
function prior(seg) {                      // odds multiplier for a segment, pulled towards 1 until there are enough confirmations
  let ok = 0, no = 0; for (const c of LOG) { for (const i of c.items) if (i.src === 'auto' && i.segs.includes(seg)) i.out === 'ok' ? ok += 1 : no += i.less ? .25 : 1; ok += (c.missed.auto.filter(f => f.includes(seg)).length) * .5; }
  return Math.max(.25, Math.min(4, (ok + 5) / (no + 5)));
}
const agg = (list, src) => { const I = list.flatMap(c => c.items.filter(i => i.src === src && !i.less)), cs = list.filter(c => src === 'auto' ? c.auto != null : c.ai != null), ok = I.filter(i => i.out === 'ok').length, miss = cs.reduce((a, c) => a + c.missed[src].length, 0), les = cs.reduce((a, c) => a + c.n, 0), d = cs.map(c => (src === 'auto' ? c.auto : c.ai) - c.final); return {n: cs.length, right: I.length ? ok / I.length : null, found: les ? (les - miss) / les : null, mae: d.length ? d.reduce((a, x) => a + Math.abs(x), 0) / d.length : null, bias: d.length ? d.reduce((a, x) => a + x, 0) / d.length : null, band: cs.length ? cs.filter(c => SYN.band(src === 'auto' ? c.auto : c.ai) === SYN.band(c.final)).length / cs.length : null}; };
function rLearn() {
  const pc = v => v == null ? '–' : Math.round(v * 100) + '%', nm = v => v == null ? '–' : v.toFixed(1), A = agg(LOG, 'auto'), B = agg(LOG, 'ai'), by = {}, sg = {};
  for (const c of LOG) for (const i of c.items) if (i.src === 'auto' && !i.less) { for (const v of new Set(i.views)) { const o = by[v] = by[v] || [0, 0]; o[1]++; if (i.out === 'ok') o[0]++; } for (const s of i.segs) { const o = sg[s] = sg[s] || [0, 0]; o[1]++; if (i.out === 'ok') o[0]++; } }
  const tab = (o, h, f = x => x) => { const r = Object.entries(o).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1] || b[1][1] - a[1][1]); return r.length ? `<h3>${h}</h3><table><tr><th>${h.split(' by ')[1]}</th><th class="r">Right</th><th class="r">Suggested</th></tr>${r.map(([k, [a, n]]) => `<tr><td>${esc(f(k))}</td><td class="r">${Math.round(a / n * 100)}%</td><td class="r">${n}</td></tr>`).join('')}</table>` : ''; };
  $('#learn').innerHTML = `<p>Every case you finish confirming is compared with what was suggested. The app then raises or lowers its suggestions for each segment to fit your corrections. It keeps segments, views and outcomes on this device: no names, codes, images or dates.</p>
   ${LOG.length ? `<table><tr><th></th><th class="r">On-device</th><th class="r">Claude</th></tr>${[['Cases', x => x.n], ['Suggestions that were right', x => pc(x.right)], ['Your lesions it had found', x => pc(x.found)], ['Average score error (points)', x => nm(x.mae)], ['Tendency (+ reads too high)', x => x.bias == null ? '–' : (x.bias > 0 ? '+' : '') + x.bias.toFixed(1)], ['Same SYNTAX band', x => pc(x.band)]].map(([t, f]) => `<tr><td>${t}</td><td class="r">${f(A)}</td><td class="r">${f(B)}</td></tr>`).join('')}</table>${LOG.length < 20 ? `<p class="note warn" style="margin-top:12px">${LOG.length} case${LOG.length === 1 ? '' : 's'} so far. Below about 20, these figures are mostly chance.</p>` : ''}${A.n >= 20 && B.n >= 20 ? `<p class="note" style="margin-top:12px">Closer to your final score so far: <b>${A.mae <= B.mae ? 'on-device reading' : 'Claude'}</b>.</p>` : ''}${tab(by, 'Suggestions right, by view')}${tab(sg, 'Suggestions right, by segment', s => `${s} ${SYN.SEG[s][0]}`)}` : '<p class="note">No finished cases yet. Read a case automatically, then confirm or reject every lesion.</p>'}
   <p class="sm mut" style="margin-top:14px">These figures measure agreement with you, after you have seen the suggestions, so they flatter the app. For true accuracy, score some cases yourself before pressing Read.</p><h3>Before you started</h3>${AUTO_VALID}<div class="row" style="margin-top:14px"><button id="lx">Save learning file</button><button id="li">Add learning file</button><button id="lr" class="bad">Forget everything learned</button></div>`;
}
const lpick = document.createElement('input'); lpick.type = 'file'; lpick.id = 'learnfile'; lpick.accept = '.json'; lpick.hidden = true; document.body.append(lpick);
$('#learn').addEventListener('click', async e => { const i = e.target.id; if (i === 'lx') try { await saveFile('heart-team-learning.json', new Blob([JSON.stringify(LOG)])); toast('Learning file saved. It holds no patient details.'); } catch (x) { toast('Not saved: ' + (x.message || x.code)); }
  if (i === 'li') lpick.click(); if (i === 'lr' && await ask('Forget everything learned?', 'The performance figures and adjustments go back to the start.')) { LOG = []; saveLog(); rLearn(); } });
lpick.onchange = async () => { const f = lpick.files[0]; lpick.value = ''; try { const j = JSON.parse(await f.text()), good = x => x && typeof x.uid === 'string' && Array.isArray(x.items) && x.items.every(i => ['auto', 'ai'].includes(i.src) && Array.isArray(i.segs) && i.segs.every(s => SYN.SEG[s]) && Array.isArray(i.views)) && Array.isArray(x.missed?.auto) && Array.isArray(x.missed?.ai) && Number.isFinite(x.final); if (!Array.isArray(j) || !j.every(good)) throw 0; const have = new Set(LOG.map(x => x.uid)); const add = j.filter(x => !have.has(x.uid)); LOG.push(...add); saveLog(); rLearn(); toast(`${add.length} cases added.`); } catch { toast('That is not a learning file.'); } };
