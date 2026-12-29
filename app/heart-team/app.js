/* Interface. EDITION is set by the build: 'offline' (page cannot reach any network), 'online' (Anthropic API only), 'claude' (claude.ai page). */
const EDITION = '__EDITION__', VERSION = '__VERSION__', MODEL = 'claude-opus-5-6';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const use = name => window.claude?.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null);
const newCase = () => ({v: 1, p: {code: '', name: '', age: '', sex: '', pres: '', dm: '', ef: '', gdmt: '', pciFull: '', graft: '', surgeon: '', pref: ''}, dom: 'right', lesions: [], diffuse: [], none: false, keys: [], reader: '', second: {name: '', score: ''}, over: {on: false, lm: false, prox: false, n: ''}, auto: null, looked: false, mdt: {date: '', present: '', decision: '', why: '', dissent: '', chair: '', plain: '', how: '', goals: '', ic: false, cs: false, gc: false, im: false, pt: false, aid: false}});
let S = newCase(), cur = 'patient', act = -1, dirty = false, clips = [], clip = null, seq = 0, repKind = 'tech', reading = false;
const touch = () => { dirty = true; };
const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 4500); };
const today = () => new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
const wait = ms => new Promise(r => setTimeout(r, ms));
let asked = Promise.resolve();                                   // one dialog at a time: the last one must finish closing before the next opens
function ask(...x) { return asked = asked.then(() => askNow(...x)); }
function askNow(title, text, pass) {
  $('#dt').textContent = title; $('#dp').textContent = text; $('#dl').hidden = !pass; $('#dpass').value = '';
  const d = $('#dlg'); d.returnValue = ''; d.showModal();
  return new Promise(r => d.addEventListener('close', () => { const v = $('#dpass').value; $('#dpass').value = ''; r(d.returnValue === 'ok' ? (pass ? v : true) : null); }, {once: true}));
}

/* ---------- tabs ---------- */
const TABS = [['patient', 'Patient'], ['angio', 'Angiogram'], ['score', 'SYNTAX score'], ['options', 'Options and evidence'], ['mdt', 'MDT and reports'], ['learn', 'How well it reads']];
$('#tabs').innerHTML = TABS.map(([k, t]) => `<button role="tab" data-t="${k}">${t}</button>`).join('');
function show(k) { cur = k; $$('main>section').forEach(s => s.hidden = s.dataset.s !== k); $$('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === k)); if (k !== 'angio') stop(); render(); }
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) { show(b.dataset.t); scrollTo(0, 0); } };
const render = () => ({patient: rForm, angio: rAngio, score: rScore, options: rOptions, mdt: rMdt, learn: rLearn}[cur])();
$('#badge').textContent = EDITION === 'offline' ? 'Offline: nothing leaves this device' : 'Online edition: Claude can give a second reading';
if (EDITION !== 'offline') $('#badge').classList.add('net');

/* ---------- patient form ---------- */
const FORM = [
  ['Identity', [['code', 'Case code (use this, not the hospital number)', 'text'], ['name', 'Name, for the patient leaflet only', 'text'], ['age', 'Age (years)', 'number'], ['sex', 'Sex', [['M', 'Male'], ['F', 'Female']]], ['weight', 'Weight (kg)', 'number'], ['creat', 'Creatinine (µmol/L)', 'number']]],
  ['Presentation', [['pres', 'Presentation', [['ccs', 'Stable (chronic coronary syndrome)'], ['nste', 'NSTEMI or unstable angina'], ['stemi', 'STEMI, haemodynamically stable'], ['shock', 'Cardiogenic shock']]], ['gdmt', 'Symptoms on medical therapy', [['fail', 'Persist despite optimal therapy'], ['opt', 'Therapy not yet optimised'], ['none', 'No symptoms on therapy']]], ['ccsc', 'Angina class (CCS)', [['0', 'None'], ['1', 'I'], ['2', 'II'], ['3', 'III'], ['4', 'IV']]], ['nyha', 'Breathlessness (NYHA)', [['1', 'I'], ['2', 'II'], ['3', 'III'], ['4', 'IV']]], ['ef', 'LVEF (%)', 'number'], ['isch', 'Ischaemia or viability testing', 'text']]],
  ['Risk factors and history', [['dm', 'Diabetes', [['none', 'No'], ['diet', 'Yes, diet only'], ['oral', 'Yes, tablets or non-insulin injections'], ['insulin', 'Yes, insulin']]], ['smoke', 'Smoking', [['never', 'Never'], ['ex', 'Ex-smoker'], ['cur', 'Current']]], ['cfs', 'Clinical Frailty Scale (1–9)', 'number'], ['htn', 'Hypertension', 'c'], ['lipid', 'High cholesterol', 'c'], ['fh', 'Family history of early coronary disease', 'c'], ['mi', 'Previous MI', 'c'], ['priorPci', 'Previous PCI', 'c'], ['priorCabg', 'Previous CABG', 'c'], ['tavi', 'TAVI planned', 'c'], ['txp', 'Organ transplant candidate', 'c'], ['stroke', 'Previous stroke or TIA', 'c'], ['pvd', 'Peripheral vascular disease', 'c'], ['copd', 'Chronic lung disease', 'c'], ['dialysis', 'Dialysis', 'c'], ['oac', 'Needs oral anticoagulation', 'c'], ['hbr', 'High bleeding risk (ARC-HBR)', 'c'], ['dapt', 'Dual antiplatelet therapy unlikely to be taken reliably', 'c'], ['chest', 'Porcelain aorta, hostile chest or chest radiotherapy', 'c'], ['valve', 'Valve or aortic disease needing surgery', 'c'], ['life', 'Life expectancy limited by another illness', 'c']]],
  ['Risk scores and feasibility', [['sts', 'STS predicted mortality, isolated CABG (%)', 'number'], ['es2', 'EuroSCORE II (%)', 'number'], ['sts2pci', 'SYNTAX II 2020: 10-year mortality, PCI (%)', 'number'], ['sts2cabg', 'SYNTAX II 2020: 10-year mortality, CABG (%)', 'number'], ['surgeon', 'Surgeon’s view of operative risk', [['low', 'Low'], ['intermediate', 'Intermediate'], ['high', 'High'], ['inoperable', 'Inoperable']]], ['lima', 'If previous CABG: LIMA-to-LAD graft open?', [['yes', 'Yes'], ['no', 'No, or never placed']]], ['graft', 'Graftable targets and conduits', [['yes', 'Yes'], ['no', 'Poor']]], ['pciFull', 'Can PCI match CABG for completeness?', [['yes', 'Yes'], ['no', 'Unlikely']]], ['pref', 'Patient’s preference', [['none', 'No strong preference'], ['cabg', 'Surgery'], ['pci', 'Stents'], ['med', 'Medicines only']]]]],
  ['Notes', [['notes', 'Other clinical details (no names or numbers)', 'area']]]];
const RANGE = {age: [18, 110], weight: [30, 250], creat: [20, 2000], ef: [5, 80], cfs: [1, 9], sts: [0, 100], es2: [0, 100], sts2pci: [0, 100], sts2cabg: [0, 100]};
const LABEL = Object.fromEntries(FORM.flatMap(g => g[1]).map(f => [f[0], f]));
const optText = k => { const o = LABEL[k][2]; return Array.isArray(o) ? (o.find(x => x[0] === S.p[k]) || [])[1] || '' : S.p[k]; };
function rForm() {
  $('#form').innerHTML = FORM.map(([h, fs]) => `<h3>${h}</h3><div class="grid">${fs.map(([k, l, t]) => { const v = S.p[k] ?? '', id = `id="p-${k}" data-p="${k}"`;
    if (t === 'c') return `<label class="c"><input type="checkbox" ${id} ${v ? 'checked' : ''}>${l}</label>`;
    if (Array.isArray(t)) return `<label class="f">${l}<select ${id}><option value="">Not entered</option>${t.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
    if (t === 'area') return `<label class="f" style="grid-column:1/-1">${l}<textarea ${id}>${esc(v)}</textarea></label>`;
    return `<label class="f">${l}<input ${id} ${t === 'number' ? `inputmode="decimal" type="number" step="any" min="${RANGE[k][0]}" max="${RANGE[k][1]}"` : 'type="text"'} autocomplete="off" value="${esc(v)}"></label>`; }).join('')}</div>`).join('') +
    `<p class="note" style="margin-top:18px">STS, EuroSCORE II and SYNTAX II 2020 are not calculated here. Work them out at their official sites and enter the result. STS is the one ESC recommends. ${'<span id="crcl"></span>'}</p><button class="go" data-go="angio">Next: angiogram</button>`;
  crline();
}
const crline = () => { const c = GL.crcl(S.p), e = $('#crcl'); if (e) e.textContent = c ? `Creatinine clearance (Cockcroft–Gault): ${c} mL/min.` : ''; };
$('#form').addEventListener('input', e => { const k = e.target.dataset.p; if (!k) return; S.p[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (RANGE[k]) { const v = e.target.value, bad = v !== '' && (+v < RANGE[k][0] || +v > RANGE[k][1]); e.target.setCustomValidity(bad ? 'out of range' : ''); e.target.style.borderColor = bad ? 'var(--red)' : ''; if (bad) S.p[k] = ''; }
  touch(); crline(); });
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { show(g.dataset.go); scrollTo(0, 0); } });

/* ---------- media ---------- */
$('#pick').onclick = () => $('#files').click(); $('#pickdir').onclick = () => $('#dir').click();
$('#files').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; }; $('#dir').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) { show('angio'); addFiles([...e.dataTransfer.files]); } });
async function openVideo(f) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(f);
  await new Promise((res, rej) => { let done = false; const ok = () => { if (!done && v.videoWidth) { done = true; res(); } };
    v.onloadeddata = ok; v.onerror = () => rej(new Error('this browser cannot play the video. On the iPhone choose Settings, Camera, Formats, Most Compatible and film again, or export MP4 (H.264)'));
    v.onloadedmetadata = () => setTimeout(() => { if (!done) v.play().then(() => { v.pause(); ok(); }).catch(() => {}); }, 400);   // iOS holds back the first frame until playback starts
    setTimeout(() => done || rej(new Error('the video did not load')), 20000); v.load(); });
  if (!isFinite(v.duration)) throw new Error('the video has no readable length');
  return v;
}
async function addFiles(list) {
  const bad = []; let other = 0, n = 0; reading = true;
  list = list.filter(f => !/^\./.test(f.name) && !/^dicomdir$/i.test(f.name));
  for (const f of list) {
    $('#fstat').textContent = `Reading ${++n} of ${list.length}…`;
    const ext = f.name.split('.').pop().toLowerCase(), c = {id: 'c' + (++seq), masks: [], crop: null, i: 0};
    try {
      if (ext === 'avi') { c.avi = parseAVI(await f.arrayBuffer()); Object.assign(c, {src: 'avi', w: c.avi.w, h: c.avi.h, fps: c.avi.fps, n: c.avi.frames.length}); }
      else if (f.type.startsWith('video') || ['mp4', 'mov', 'm4v', 'webm'].includes(ext)) { const v = await openVideo(f); Object.assign(c, {src: 'video', video: v, w: v.videoWidth, h: v.videoHeight, fps: 30, n: Math.max(1, Math.floor(v.duration * 30)), filmed: true}); }
      else if (['tif', 'tiff'].includes(ext)) { c.tif = tiffOpen(await f.arrayBuffer()); Object.assign(c, {src: 'tiff', w: c.tif.w, h: c.tif.h, fps: TIFF_FPS, n: c.tif.pages.length}); }
      else if (f.type.startsWith('image') || ['jpg', 'jpeg', 'png', 'heic'].includes(ext)) { const img = await createImageBitmap(f).catch(() => { throw new Error('this browser cannot open the image; use JPEG or PNG'); }); Object.assign(c, {src: 'image', img, w: img.width, h: img.height, n: 1, fps: 1}); }
      else if (await isDicom(f)) { const m = await dcmOpen(f); if (m.skip) continue; Object.assign(c, {src: 'dicom', dcm: m.dc, w: m.dc.cols, h: m.dc.rows, fps: m.fps, n: m.dc.n, view: m.caption, time: m.time, burned: m.burned}); }
      else { other++; continue; }
      await frameOf(c, 0); clips.push(c);
    } catch (e) { bad.push(`${f.name}: ${e.message}`); }
  }
  if (clips.some(c => c.time)) clips.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  clips.forEach((c, k) => c.no = k + 1); reading = false;
  $('#fstat').textContent = [`${clips.length} run${clips.length === 1 ? '' : 's'} loaded`, other && `${other} other files ignored`, ...bad].filter(Boolean).join('. ');
  if (!clip && clips.length) await pickClip(clips[0]); render();
}
async function pickClip(c) { stop(); clip = c; tool = ''; pts = []; $('#viewer').hidden = !c; if (!c) return; $('#scrub').max = c.n - 1; await go(c.i); rAngio(); }

/* ---------- viewer ---------- */
const cv = $('#cv'), g = cv.getContext('2d'); let playing = null, tool = '', pts = [], drag = null;
const filt = () => `contrast(${$('#fc').value}%) brightness(${$('#fb').value}%)${$('#fi').checked ? ' invert(1)' : ''}`;
const box = c => c.crop || {x: 0, y: 0, w: c.w, h: c.h};
function paintFrame(ctx, img, c, scale, filter) {        // crop, filter, then masks on top: masked pixels never survive into a kept frame
  const b = box(c); ctx.canvas.width = Math.round(b.w * scale); ctx.canvas.height = Math.round(b.h * scale);
  if (filter && 'filter' in ctx) ctx.filter = filter;
  ctx.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, ctx.canvas.width, ctx.canvas.height); if ('filter' in ctx) ctx.filter = 'none';
  ctx.fillStyle = '#000'; for (const m of c.masks) { const x = Math.floor((m.x - b.x) * scale) - 2, y = Math.floor((m.y - b.y) * scale) - 2; ctx.fillRect(x, y, Math.ceil(m.w * scale) + 5, Math.ceil(m.h * scale) + 5); }   // whole pixels, rounded outwards
}
const vscale = c => Math.min(1, 1280 / box(c).w);
cv.style.filter = '';
async function go(i) { const c = clip; if (!c) return; c.i = Math.max(0, Math.min(c.n - 1, Math.round(i))); const img = await frameOf(c, c.i); if (c !== clip) return; draw(img); }
function draw(img) { const c = clip; paintFrame(g, img, c, vscale(c), ''); cv.style.filter = filt(); overlay(); $('#scrub').value = c.i; $('#pos').textContent = `Frame ${c.i + 1} of ${c.n}${c.view ? ' · ' + c.view : ''}`; }
const redraw = () => clip && go(clip.i);
function overlay() {
  const s = vscale(clip), b = box(clip), P = p => [(p.x - b.x) * s, (p.y - b.y) * s]; g.lineWidth = Math.max(2, cv.width / 400);
  const seg = (a, z, col) => { if (!a) return; g.strokeStyle = g.fillStyle = col; const [x, y] = P(a); g.beginPath(); g.arc(x, y, g.lineWidth * 1.6, 0, 7); g.fill(); if (z) { const [u, v] = P(z); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); g.beginPath(); g.arc(u, v, g.lineWidth * 1.6, 0, 7); g.fill(); } };
  seg(pts[0], pts[1], '#37c8ff'); seg(pts[2], pts[3], '#ffd400');
  if (drag) { g.strokeStyle = '#37c8ff'; const [x, y] = P(drag.a), [u, v] = P(drag.b); g.strokeRect(Math.min(x, u), Math.min(y, v), Math.abs(u - x), Math.abs(v - y)); }
}
function stop() { if (!playing) return; playing.on = false; playing = null; if (clip?.video) clip.video.pause(); $('#play').textContent = 'Play'; }
async function play() {
  if (playing) return stop(); const c = clip; if (!c || c.n < 2) return; const me = playing = {on: true}; $('#play').textContent = 'Pause';
  if (c.video) { const v = c.video; v.playbackRate = +$('#speed').value; if (c.i >= c.n - 2) await seek(c, 0); c.cache = null; try { await v.play(); } catch { return stop(); }
    const tick = () => { if (!me.on) return; v.playbackRate = +$('#speed').value; if (v.ended) { v.currentTime = 0; v.play().catch(() => {}); } c.i = Math.min(c.n - 1, Math.floor(v.currentTime * c.fps)); draw(v); requestAnimationFrame(tick); }; tick(); }
  else while (me.on) { const t = performance.now(); await go((c.i + 1) % c.n); await wait(Math.max(4, 1000 / c.fps / +$('#speed').value - (performance.now() - t))); }
}
$('#play').onclick = play; $('#prev').onclick = () => { stop(); go(clip.i - 1); }; $('#next').onclick = () => { stop(); go(clip.i + 1); };
$('#scrub').oninput = e => { stop(); go(+e.target.value); }; ['fc', 'fb', 'fi'].forEach(i => $('#' + i).oninput = redraw);
addEventListener('keydown', e => { if (cur !== 'angio' || !clip || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') $('#prev').click(); else if (e.key === 'ArrowRight') $('#next').click(); else if (e.key === ' ') { e.preventDefault(); play(); } });
const TOOLS = [['mask', 'Mask details', 'Drag over any name, date of birth or number. The mask covers every frame of this run.'], ['crop', 'Crop to image', 'Drag a box round the angiogram to cut away the monitor and room.'], ['cal', 'Calibrate on catheter', 'Tap both edges of the contrast-filled catheter, then choose its size.'], ['sten', 'Measure stenosis', 'Tap both edges of the normal vessel, then both edges of the narrowest point.'], ['len', 'Measure length', 'Tap both ends of the lesion. Calibrate first.']];
function rTools() { $('#tools').innerHTML = TOOLS.map(([k, t]) => `<button data-tool="${k}" aria-pressed="${tool === k}">${t}</button>`).join('') + (clip?.masks.length ? '<button data-tool="unmask">Undo mask</button>' : '') + (clip?.crop ? '<button data-tool="uncrop">Undo crop</button>' : ''); cv.className = tool ? '' : 'look'; }
const help = t => { $('#toolhelp').textContent = t; };
$('#tools').onclick = e => { const b = e.target.closest('button'); if (!b) return; stop(); const k = b.dataset.tool; pts = [];
  if (k === 'unmask') clip.masks.pop(); else if (k === 'uncrop') clip.crop = null; else tool = tool === k ? '' : k;
  help(tool ? TOOLS.find(t => t[0] === tool)[2] : ''); if (tool === 'len' && !clip.mm) help('Calibrate on the catheter first.'); rTools(); redraw(); };
const at = e => { const r = cv.getBoundingClientRect(), b = box(clip); return {x: b.x + (e.clientX - r.left) / r.width * b.w, y: b.y + (e.clientY - r.top) / r.height * b.h}; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
cv.onpointerdown = e => { if (!tool || !clip) return; stop(); const p = at(e); if (tool === 'mask' || tool === 'crop') { drag = {a: p, b: p}; cv.setPointerCapture(e.pointerId); } else { pts.push(p); measure(); redraw(); } };
cv.onpointermove = e => { if (drag) { drag.b = at(e); redraw(); } };
cv.onpointerup = cv.onpointercancel = e => { if (!drag) return; const {a, b} = drag; drag = null; const r = {x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y)};
  if (r.w > 6 && r.h > 6 && e.type === 'pointerup') { if (tool === 'mask') clip.masks.push(r); else { const x = Math.max(0, r.x), y = Math.max(0, r.y); clip.crop = {x, y, w: Math.min(clip.w, r.x + r.w) - x, h: Math.min(clip.h, r.y + r.h) - y}; tool = ''; help(''); } }
  rTools(); redraw(); };
function measure() {
  if (tool === 'cal' && pts.length === 2) { const px = dist(...pts); $('#toolhelp').innerHTML = 'Catheter size: ' + [4, 5, 6, 7, 8].map(f => `<button data-fr="${f}">${f} Fr</button>`).join(' '); $('#toolhelp').onclick = e => { const b = e.target.closest('[data-fr]'); if (!b) return; clip.mm = +b.dataset.fr / 3 / px; pts = []; tool = ''; help(`Calibrated: 1 mm is ${(1 / clip.mm).toFixed(1)} pixels in this run. Valid only for this view and table height.`); rTools(); redraw(); }; }
  if (tool === 'sten' && pts.length === 4) { const ref = dist(pts[0], pts[1]), mld = dist(pts[2], pts[3]), pc = Math.max(0, Math.round((1 - mld / ref) * 100)); clip.last = {pc, ref: clip.mm ? +(ref * clip.mm).toFixed(1) : null, frame: clip.i};
    $('#toolhelp').innerHTML = `Diameter stenosis <b>${pc}%</b>${clip.mm ? `, reference vessel ${(ref * clip.mm).toFixed(1)} mm${ref * clip.mm < 1.5 ? ' (below 1.5 mm: SYNTAX does not score it)' : ''}` : ''}. Hand-placed callipers, one view. <button id="keepm">Keep frame with this measurement</button>`; $('#keepm').onclick = () => capture(`Calliper: ${pc}% diameter stenosis${clip.mm ? `, reference ${(ref * clip.mm).toFixed(1)} mm` : ''}`); }
  if (tool === 'sten' && pts.length > 4) pts = pts.slice(4);
  if (tool === 'len' && pts.length === 2) { if (clip.mm) { const l = dist(...pts) * clip.mm; help(`Length about ${l.toFixed(0)} mm${l > 20 ? ', over 20 mm: scores +1' : ''}. Foreshortening makes lesions look shorter.`); } else help('Calibrate on the catheter first.'); setTimeout(() => { pts = []; }, 0); }
}
$('#allmask').onclick = () => { clips.forEach(c => { if (c !== clip) c.masks = clip.masks.map(m => ({x: m.x / clip.w * c.w, y: m.y / clip.h * c.h, w: m.w / clip.w * c.w, h: m.h / clip.h * c.h})); }); toast('Masks copied to every run. Check each one.'); };

/* image quality: contrast-filled vessel signal, sharpness, glare. Plain image statistics, not a diagnosis */
const qc = document.createElement('canvas'), qg = qc.getContext('2d', {willReadFrequently: true});
function quality(img, c) {
  const b = box(c); paintFrame(qg, img, c, Math.min(1, 200 / b.w), ''); const W = qc.width, H = qc.height, d = qg.getImageData(0, 0, W, H).data, y = new Float32Array(W * H); let glare = 0;
  for (let k = 0; k < y.length; k++) { y[k] = (d[4 * k] * 2 + d[4 * k + 1] * 5 + d[4 * k + 2]) / 8; if (y[k] > 250) glare++; }
  const I = new Float64Array((W + 1) * (H + 1)); for (let r = 0; r < H; r++) { let a = 0; for (let x = 0; x < W; x++) { a += y[r * W + x]; I[(r + 1) * (W + 1) + x + 1] = I[r * (W + 1) + x + 1] + a; } }
  let ves = 0, lap = 0, l2 = 0, n = 0; const R = 7;
  for (let r = R; r < H - R - 1; r += 1) for (let x = R; x < W - R - 1; x += 1) { const A = (r - R) * (W + 1) + x - R, B = (r + R + 1) * (W + 1) + x - R, m = (I[B + 2 * R + 1] - I[B] - I[A + 2 * R + 1] + I[A]) / ((2 * R + 1) ** 2), k = r * W + x, dk = m - y[k]; if (dk > 12) ves += dk; const L = 4 * y[k] - y[k - 1] - y[k + 1] - y[k - W] - y[k + W]; lap += L; l2 += L * L; n++; }
  n = Math.max(1, n); return {ves: ves / n, sharp: l2 / n - (lap / n) ** 2, glare: glare / y.length};
}
$('#best').onclick = async () => {
  const c = clip; if (!c) return; stop(); $('#best').disabled = true; const N = Math.min(40, c.n), out = [];
  try { for (let k = 0; k < N; k++) { const i = Math.floor(k * (c.n - 1) / Math.max(1, N - 1)); out.push({i, ...quality(await frameOf(c, i), c)}); help(`Checking frame ${k + 1} of ${N}…`); if (k % 4 === 0) await wait(0); }
    const base = Math.min(...out.map(o => o.ves)), S0 = [...out].sort((a, b) => a.sharp - b.sharp)[N >> 1].sharp || 1; out.forEach(o => o.s = (o.ves - base + .01) * Math.min(1.5, .4 + o.sharp / S0));
    out.sort((a, b) => b.s - a.s); const pick = []; for (const o of out) if (pick.length < 3 && pick.every(p => Math.abs(p.i - o.i) > c.n / 12)) pick.push(o);
    pick.sort((a, b) => a.i - b.i); $('#toolhelp').innerHTML = 'Most contrast and sharpest: ' + pick.map(o => `<button data-fi="${o.i}">Frame ${o.i + 1}</button>`).join(' ') + ' Check for yourself that the lesion is best shown here.'; $('#toolhelp').onclick = e => { const b = e.target.closest('[data-fi]'); if (b) go(+b.dataset.fi); }; await go(out[0].i);
  } catch (e) { help('Could not read this run: ' + e.message); } $('#best').disabled = false; };

const VIEWS = {LCA: ['RAO caudal', 'AP or LAO caudal (spider)', 'AP or RAO cranial', 'LAO cranial'], RCA: ['LAO', 'AP or LAO cranial', 'RAO']};
const VOPT = ['LCA: RAO caudal', 'LCA: AP caudal', 'LCA: LAO caudal (spider)', 'LCA: AP cranial', 'LCA: RAO cranial', 'LCA: LAO cranial', 'LCA: lateral', 'RCA: LAO', 'RCA: LAO cranial', 'RCA: AP cranial', 'RCA: RAO', 'Graft', 'Other'];
async function capture(note = '') {
  const c = clip; if (!c) return; stop(); const img = await frameOf(c, c.i), k = document.createElement('canvas'), q = quality(img, c); paintFrame(k.getContext('2d'), img, c, Math.min(1, 1400 / box(c).w), filt());
  S.keys.push({id: 'k' + Date.now().toString(36) + S.keys.length, run: c.no, frame: c.i + 1, view: '', angle: c.src === 'dicom' ? c.view || '' : '', src: k.toDataURL('image/jpeg', .88), note, safe: false, warn: [q.glare > .06 && 'glare', q.sharp < 18 && 'soft focus'].filter(Boolean).join(', ')});
  touch(); rKeys(); toast('Frame kept. Label its view and check it for patient details.');
}
$('#cap').onclick = () => capture();
function rKeys() {
  $('#keys').innerHTML = S.keys.length ? S.keys.map((k, i) => `<figure><img src="${esc(k.src)}" alt="Key frame ${i + 1}"><figcaption><b>${i + 1}.</b> Run ${esc(k.run)}, frame ${esc(k.frame)}${k.angle ? `, ${esc(k.angle)}` : ''}${k.warn ? ` <span class="tag no">${esc(k.warn)}</span>` : ''}<select data-kv="${i}" aria-label="View" style="margin:6px 0"><option value="">Which view?</option>${[...new Set([...VOPT, k.view].filter(Boolean))].map(v => `<option ${v === k.view ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>${k.guessed ? '<span class="mut">The view is a guess, right about 1 time in 3. Check it.</span>' : ''}<input data-kn="${i}" aria-label="Note" placeholder="Note" value="${esc(k.note)}"><label class="c sm"><input type="checkbox" data-ks="${i}" ${k.safe ? 'checked' : ''}>No patient details visible</label><button class="bad" data-kx="${i}">Remove</button></figcaption></figure>`).join('') : '<p class="mut">No frames kept yet.</p>';
  const V = S.keys.map(k => k.view), has = {LCA: [/LCA: RAO caudal/, /LCA: (AP|LAO) caudal/, /LCA: (AP|RAO) cranial/, /LCA: LAO cranial/], RCA: [/RCA: LAO$/, /RCA: (AP|LAO) cranial/, /RCA: RAO/]};
  const miss = Object.entries(has).flatMap(([a, rs]) => rs.map((r, i) => V.some(v => r.test(v)) ? '' : `${a} ${VIEWS[a][i]}`)).filter(Boolean);
  $('#views').innerHTML = S.keys.length ? `<p class="note ${miss.length ? 'warn' : ''}" style="margin-top:12px">${miss.length ? `Views not yet shown: ${miss.join('; ')}. A lesion can hide in a missing view.` : 'All the usual views are represented.'}</p>` : '';
}
$('#keys').addEventListener('change', e => { const d = e.target.dataset; if (d.kv != null) S.keys[d.kv].view = e.target.value; if (d.ks != null) S.keys[d.ks].safe = e.target.checked; touch(); if (d.kn == null) { rKeys(); rAI(); } });
$('#keys').addEventListener('input', e => { if (e.target.dataset.kn != null) { S.keys[e.target.dataset.kn].note = e.target.value; touch(); } });
$('#keys').addEventListener('click', e => { const x = e.target.dataset.kx; if (x != null) { S.keys.splice(+x, 1); touch(); rKeys(); rAI(); } });
function rAngio() {
  $('#clips').innerHTML = clips.map(c => `<button data-c="${c.id}" aria-pressed="${c === clip}">Run ${c.no}${c.view ? ' · ' + esc(c.view) : ''}</button>`).join('') + (clip?.burned ? '<span class="tag no">May show patient details</span>' : '') + (clip?.filmed ? '<span class="tag">Filmed or re-encoded video</span>' : '');
  if (clip) rTools(); rKeys(); rAI(); rAuto();
}
$('#clips').onclick = e => { const b = e.target.closest('[data-c]'); if (b) pickClip(clips.find(c => c.id === b.dataset.c)); };

/* ---------- AI draft (online editions only) ---------- */
let apiKey = '', aiBusy = null, aiMsg = '', aiOK = false, sampler;
const YN = {type: 'string', enum: ['yes', 'no', 'unclear']}, obj = p => ({type: 'object', properties: p, required: Object.keys(p), additionalProperties: false});
const AI_SCHEMA = obj({dominance: {type: 'string', enum: ['right', 'left', 'unclear']}, lesions: {type: 'array', items: obj({segments: {type: 'array', items: {type: 'string', enum: SYN.ORDER}}, occluded_segment: {type: 'string', enum: ['none', ...SYN.ORDER]}, stenosis: {type: 'string', enum: ['50-69', '70-89', '90-99', '100', 'unclear']}, bifurcation_medina: {type: 'string', enum: ['none', 'unclear', ...Object.values(SYN.MEDINA)]}, trifurcation: YN, side_branch_angle_under_70: YN, aorto_ostial: YN, severe_tortuosity: YN, length_over_20mm: YN, heavy_calcification: YN, thrombus: YN, confidence: {type: 'string', enum: ['low', 'moderate', 'high']}, frames: {type: 'array', items: {type: 'integer'}}, what_is_seen: {type: 'string'}})}, not_assessable: {type: 'array', items: {type: 'string'}}, overall_limits: {type: 'string'}});
const aiPrompt = ks => `You are drafting lesion findings from still coronary angiogram frames for an interventional cardiologist, who will check and correct every item before any score is calculated. A missed or invented lesion can change a surgical decision, so report only what the frames show.

Frames, in order:
${ks.map((k, i) => `Frame ${i + 1}: ${k.view || 'view not labelled'}${k.angle ? ` (${k.angle})` : ''}`).join('\n')}

List each lesion with at least 50% diameter stenosis by eye in a vessel at least 1.5 mm wide, using SYNTAX segment numbers. Treat lesions less than 3 reference diameters apart as one lesion. Medina is written as proximal main, distal main, side branch; use "none" when no side branch of at least 1.5 mm is involved. Answer "unclear" when a still frame cannot show something. Thrombus, collaterals, occlusion age and dominance often cannot be judged from stills. Give the frame numbers that show each lesion and one short sentence on what is seen. Overlap, foreshortening, catheter spasm, glare and moiré from a filmed screen can all imitate a stenosis: say so and lower the confidence. If the frames are not coronary angiograms or are unreadable, return no lesions and explain in overall_limits. Do not calculate a score and do not recommend treatment.${learnedText()}`;
function rAI() {
  const el = $('#ai'); if (!el) return; if (EDITION === 'offline') { el.innerHTML = '<p class="sm mut">Not available in the offline edition: it would send frames to the internet.</p><button data-go="score">Mark lesions by hand</button>'; return; }
  const ok = S.keys.filter(k => k.safe);
  el.innerHTML = `<p class="note warn">Not validated for diagnosis. The ticked frames leave this device and go to Anthropic’s Claude${EDITION === 'online' ? ', which keeps API data for up to 30 days' : ''}. Your hospital’s information governance team must have approved this. No name, code or clinical details are sent.</p>
   ${EDITION === 'online' ? `<label class="f">Anthropic API key (kept in memory only)<input id="akey" type="password" autocomplete="off" value="${esc(apiKey)}"></label>` : ''}
   <label class="c"><input type="checkbox" id="aok" ${aiOK ? 'checked' : ''}>I have permission to send these de-identified frames</label>
   <div class="row"><button class="go" id="airun" ${aiBusy || !ok.length || !aiOK ? 'disabled' : ''}>Draft lesions from ${ok.length} ticked frame${ok.length === 1 ? '' : 's'}</button>${aiBusy ? '<button id="aistop">Stop</button>' : ''}<button data-go="score">Skip: mark lesions myself</button></div><p class="sm" role="status" style="margin-top:8px">${esc(aiMsg)}</p>`;
}
$('#ai').addEventListener('input', e => { if (e.target.id === 'akey') apiKey = e.target.value.trim(); if (e.target.id === 'aok') { aiOK = e.target.checked; rAI(); } });
$('#ai').addEventListener('click', e => { if (e.target.id === 'airun') aiDraft(); if (e.target.id === 'aistop') aiBusy?.abort(); });
async function aiDraft() {
  const ks = S.keys.filter(k => k.safe).slice(0, 20); if (!ks.length || !aiOK) return;
  if (EDITION === 'online' && !apiKey) { aiMsg = 'Enter an API key first.'; return rAI(); }
  const ctl = aiBusy = new AbortController(); aiMsg = 'Reading the frames. This usually takes under two minutes.'; rAI();
  try {
    let out;
    if (EDITION === 'claude') {
      sampler = sampler || await use('sample'); if (!sampler) throw new Error('Claude is not available in this view');
      if (!(await sampler.limits()).images) throw new Error('this view cannot send images');
      out = await sampler.json(aiPrompt(ks) + '\n\nReply with JSON only, matching this JSON Schema:\n' + JSON.stringify(AI_SCHEMA), {images: await Promise.all(ks.map(k => dataBlob(k.src))), modelTier: 'complex', signal: ctl.signal});
    } else {
      const content = ks.flatMap((k, i) => [{type: 'text', text: `Frame ${i + 1}`}, {type: 'image', source: {type: 'base64', media_type: 'image/jpeg', data: k.src.split(',')[1]}}]); content.push({type: 'text', text: aiPrompt(ks)});
      const r = await fetch('https://api.anthropic.com/v1/messages', {method: 'POST', signal: ctl.signal, headers: {'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true'},
        body: JSON.stringify({model: MODEL, max_tokens: 16000, output_config: {effort: 'high', format: {type: 'json_schema', schema: AI_SCHEMA}}, messages: [{role: 'user', content}]})});
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error({401: 'the API key was not accepted', 403: 'this key is not allowed to do that', 429: 'too many requests; wait a minute and try again', 529: 'the service is busy; try again shortly'}[r.status] || j.error?.message || `the service returned error ${r.status}`);
      if (j.stop_reason !== 'end_turn') throw new Error(j.stop_reason === 'refusal' ? 'the AI declined to read these frames' : 'the AI answer was incomplete; try fewer frames');
      out = JSON.parse(j.content.filter(b => b.type === 'text').map(b => b.text).join(''));
    }
    if (ctl.signal.aborted) return;
    const n = importDraft(out, ks); aiMsg = `${n} draft lesion${n === 1 ? '' : 's'} added to the SYNTAX score page. Each needs your confirmation. ${out.overall_limits || ''} ${(out.not_assessable || []).length ? 'Not assessable: ' + out.not_assessable.join('; ') + '.' : ''}`; toast(`${n} draft lesion${n === 1 ? "" : "s"} to check`);
  } catch (e) { aiMsg = ctl.signal.aborted ? 'Stopped. Nothing was added.' : e.code === 'not_granted' ? 'Permission to use Claude was not given.' : `No draft was made: ${e.message || e.code}. You can mark the lesions yourself.`; }
  finally { aiBusy = null; rAI(); }
}
const dataBlob = async u => { const [h, b] = u.split(','); return new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], {type: h.slice(5, h.indexOf(';'))}); };
function importDraft(o, ks) {          // anything outside the schema is dropped, anything "unclear" becomes a question that blocks confirmation
  if (!o || !Array.isArray(o.lesions)) throw new Error('the answer was not in the expected form');
  S.lesions = S.lesions.filter(l => l.source !== 'ai' || l.confirmed); const A = S.auto = S.auto || {uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), items: [], views: [], nR: 0, nL: 0, total: null}; A.items = A.items.filter(i => i.src !== 'ai'); S.looked = false; const drafts = []; const inv = Object.fromEntries(Object.entries(SYN.MEDINA).map(([a, b]) => [b, a])); let n = 0;
  if ((o.dominance === 'left' || o.dominance === 'right') && !S.lesions.length && S.auto?.total == null) S.dom = o.dominance;
  for (const x of o.lesions.slice(0, 12)) {
    const ids = [...new Set((x.segments || []).map(String))].filter(s => SYN.SEG[s]); if (!ids.length) continue; const l = {...SYN.blank(), source: 'ai', id: 'L' + (++seq)}, u = l.unknown;
    l.segs = ids.map(id => ({id, to: x.occluded_segment === id})); l.pct = ['50-69', '70-89', '90-99', '100'].includes(x.stenosis) ? x.stenosis : ''; if (!l.pct) u.push('stenosis grade'); if (SYN.isTO(l)) l.pct = '100';
    if (inv[x.bifurcation_medina]) l.bif = inv[x.bifurcation_medina]; else if (x.bifurcation_medina !== 'none') u.push('bifurcation'); if (x.trifurcation !== 'no') u.push('trifurcation');
    for (const [k, f, t] of [['side_branch_angle_under_70', 'ang', 'side-branch angle'], ['aorto_ostial', 'ostial', 'aorto-ostial'], ['severe_tortuosity', 'tort', 'tortuosity'], ['length_over_20mm', 'len', 'length over 20 mm'], ['heavy_calcification', 'calc', 'heavy calcification'], ['thrombus', 'thr', 'thrombus']]) { if (x[k] === 'yes') l[f] = true; else if (x[k] !== 'no' && (k !== 'side_branch_angle_under_70' || l.bif)) u.push(t); }
    const fr = (x.frames || []).filter(f => Number.isInteger(f) && ks[f - 1]).map(f => S.keys.indexOf(ks[f - 1]) + 1);
    l.note = `Claude draft, ${x.confidence} confidence${fr.length ? `, key frame ${fr.join(', ')}` : ''}: ${String(x.what_is_seen || '').slice(0, 300)}`; const it = {id: 'C' + (++seq) + A.uid, src: 'ai', segs: ids, conf: {low: .4, moderate: .6, high: .8}[x.confidence] || .5, hits: fr.map(f => ({key: S.keys[f - 1].id, box: null, view: S.keys[f - 1].view, conf: .5}))}; A.items.push(it); drafts.push(l); n++;
    const same = S.lesions.find(y => y.segs.some(s => ids.includes(s.id))); if (same) { same.note = [same.note, 'Claude also reports this. ' + String(x.what_is_seen || '').slice(0, 200)].filter(Boolean).join(' '); if (!same.autoId) same.autoId = it.id; continue; } l.autoId = it.id; S.lesions.push(l);
  }
  if (o.dominance === 'unclear') toast('The AI could not tell dominance. Set it yourself.'); A.aiTotal = SYN.score({dom: S.dom, lesions: drafts, diffuse: []}).total; act = S.lesions.findIndex(l => l.source === 'ai' && !l.confirmed); touch(); return n;
}

/* ---------- coronary map and lesions ---------- */
const MAP = {1: ['M235 100C200 88 150 98 122 140', 11], 2: ['M122 140C96 180 90 232 102 280', 11], 3: ['M102 280C112 330 140 372 190 390', 10], 4: ['M190 390C202 420 205 450 212 492', 7], 16: ['M190 390C225 384 255 388 288 398', 7], '16a': ['M222 387C236 412 246 440 250 474', 5], '16b': ['M256 389C274 412 284 438 288 466', 5], '16c': ['M288 398C308 412 318 432 322 456', 5],
  5: ['M288 84C308 84 326 88 346 95', 14], 6: ['M346 95C376 96 398 112 416 142', 12], 7: ['M416 142C440 176 452 206 456 242', 10], 8: ['M456 242C468 300 464 356 440 404', 7], 9: ['M398 114C436 112 478 134 512 168', 7], '9a': ['M428 160C464 168 496 192 522 226', 6], 10: ['M455 232C486 242 508 266 526 300', 6], '10a': ['M462 278C488 294 504 318 512 350', 5],
  11: ['M346 95C334 118 334 142 342 170', 11], 12: ['M348 97C364 136 376 170 398 212', 7], '12a': ['M341 164C366 194 384 224 394 268', 7], '12b': ['M346 214C368 242 384 276 390 318', 6], 13: ['M342 170C348 212 348 250 346 296', 9], 14: ['M346 296C366 322 384 344 402 376', 6], '14a': ['M346 296C354 336 366 368 378 408', 5], '14b': ['M346 296C348 340 350 380 352 430', 5], 15: ['M346 296C334 350 320 412 296 484', 7]};
const YES = [['ostial', 'Aorto-ostial (+1)'], ['tort', 'Severe tortuosity (+2)'], ['len', 'Length over 20 mm (+1)'], ['calc', 'Heavy calcification (+2)'], ['thr', 'Thrombus (+1)']];
const DEF = {ostial: 'At the origin from the aorta: segments 1 and 5 only, or 6 and 11 if there is no left main.', tort: 'One or more bends of 90° or more, or three or more bends of 45–90°, proximal to the diseased segment.', len: 'Length of the part with 50% or more narrowing, in the view where it looks longest.', calc: 'Persisting opacities of the wall seen in more than one projection, round the complete lumen at the lesion.', thr: 'Rounded or irregular filling defect surrounded on three sides by contrast, or visible embolisation downstream.'};
const real = () => S.lesions.length > 0, allOK = () => (real() ? S.lesions.every(l => l.confirmed) : S.none);
const sc = () => SYN.score({dom: S.dom, lesions: S.lesions, diffuse: S.diffuse});
function unconfirm(l) { l.confirmed = false; touch(); }
function rScore() { rMap(); rTotal(); rLesions();
  $('#dom').innerHTML = ['right', 'left'].map(d => `<button data-d="${d}" aria-pressed="${S.dom === d}">${d === 'right' ? 'Right' : 'Left'} dominant</button>`).join('') + '<span class="sm mut">SYNTAX has no co-dominant option.</span>';
  $('#diffuse').innerHTML = `<details ${S.diffuse.length ? 'open' : ''}><summary><b>Diffuse disease or small vessels (+1 each)</b></summary><p class="sm mut">Tick segments beyond a lesion where at least 75% of the length is under 2 mm wide.</p><div class="row">${SYN.segsFor(S.dom).map(s => `<label class="c sm"><input type="checkbox" data-df="${s}" ${S.diffuse.includes(s) ? 'checked' : ''}>${s}</label>`).join('')}</div></details>`;
}
function rMap() {
  const st = {}; S.lesions.forEach((l, i) => l.segs.forEach(s => { const o = st[s.id] = st[s.id] || {}; o.d = true; o.to = o.to || s.to; if (i === act) o.act = true; }));
  const segs = SYN.segsFor(S.dom), svg = $('#map');
  svg.innerHTML = `<text class="big" x="150" y="80">Right coronary</text><text class="big" x="420" y="80">Left coronary</text>` + [...segs].sort((a, b) => MAP[a][1] - MAP[b][1]).map(s => `<path class="v ${st[s] ? (st[s].to ? 'd t' : 'd') : ''} ${st[s]?.act ? 'act' : ''}" d="${MAP[s][0]}" stroke-width="${MAP[s][1] * (S.dom === 'left' && ['1', '2', '3'].includes(s) ? .5 : 1)}"/>`).join('') + segs.map(s => `<path class="hit" data-seg="${s}" d="${MAP[s][0]}" tabindex="0" role="button" aria-label="Segment ${s}, ${SYN.SEG[s][0]}, ${st[s] ? (st[s].to ? 'occluded' : 'narrowed') : 'normal'}"/><text data-l="${s}">${s}</text>`).join('');
  svg.querySelectorAll('.hit').forEach(p => { const n = p.getTotalLength(), q = p.getPointAtLength(n * (/[abc]$|^(4|8|9|10|12|14|15)$/.test(p.dataset.seg) ? .86 : .5)), t = svg.querySelector(`[data-l="${p.dataset.seg}"]`); t.setAttribute('x', q.x + 6); t.setAttribute('y', q.y - 5); });
}
function tapSeg(id) {
  if (act < 0 || !S.lesions[act]) { S.lesions.push({...SYN.blank(), id: 'L' + (++seq)}); act = S.lesions.length - 1; S.none = false; }
  const l = S.lesions[act], k = l.segs.findIndex(s => s.id === id);
  if (k < 0) l.segs.push({id, to: false}); else if (!l.segs[k].to) { l.segs[k].to = true; l.pct = '100'; } else { l.segs.splice(k, 1); if (!SYN.isTO(l) && l.pct === '100') l.pct = ''; }
  l.segs.sort((a, b) => SYN.ORDER.indexOf(a.id) - SYN.ORDER.indexOf(b.id)); unconfirm(l); rScore();
}
$('#map').addEventListener('click', e => { const s = e.target.dataset.seg; if (s) tapSeg(s); });
$('#map').addEventListener('keydown', e => { const s = e.target.dataset.seg; if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tapSeg(s); $(`#map [data-seg="${s}"]`)?.focus(); } });
$('#dom').onclick = e => { const d = e.target.dataset.d; if (d && d !== S.dom) { S.dom = d; S.diffuse = S.diffuse.filter(s => SYN.weight(s, d) !== null); S.lesions.forEach(unconfirm); if (real()) toast('Dominance changed. Confirm each lesion again.'); rScore(); } };
$('#diffuse').addEventListener('change', e => { const s = e.target.dataset.df; if (!s) return; S.diffuse = e.target.checked ? [...S.diffuse, s] : S.diffuse.filter(x => x !== s); touch(); rTotal(); });
function second() { const v = S.second.score; if (v === '' || !allOK()) return null; const a = sc().total, b = +v; return {b, diff: Math.abs(a - b), cross: SYN.band(a) !== SYN.band(b)}; }
function rTotal() {
  const r = sc(), ok = allOK(), s2 = second(), left = S.lesions.filter(l => !l.confirmed).length;
  $('#total').innerHTML = `<div class="total"><b>${ok || real() ? r.total : '–'}</b><div><span class="tag ${ok ? 'ok' : 'no'}">${ok ? 'Confirmed' : real() ? `Draft: ${left} to confirm` : 'No lesions yet'}</span><div>${ok || real() ? `${r.band[0].toUpperCase() + r.band.slice(1)} complexity (${{low: '0–22', intermediate: '23–32', high: '33 or more'}[r.band]})` : ''}</div></div></div>${s2?.cross ? `<p class="note stop" style="margin-top:10px">The two readers fall in different bands (${r.total} and ${s2.b}). Agree a score before the MDT.</p>` : ''}`;
  $('#reader').innerHTML = `${real() ? '' : `<label class="c"><input type="checkbox" id="nolesion" ${S.none ? 'checked' : ''}>All views reviewed: no lesion of 50% or more in a vessel of at least 1.5 mm</label>`}<h3>Readers</h3><div class="grid"><label class="f">Cardiologist confirming the score<input id="rd1" autocomplete="off" value="${esc(S.reader)}"></label><label class="f">Second reader<input id="rd2" autocomplete="off" value="${esc(S.second.name)}"></label><label class="f">Second reader’s score<input id="rd3" type="number" min="0" step="0.5" value="${esc(S.second.score)}"></label></div><p class="sm mut" style="margin-top:8px">Expert core-lab readers agree only moderately (weighted kappa 0.45). Site readers scored 3.4 points lower than the core lab on average.</p><button class="go" data-go="options">Next: options and evidence</button>`;
}
$('#reader').addEventListener('change', e => { const i = e.target.id; if (i === 'nolesion') { S.none = e.target.checked; learn(); } else if (i === 'rd1') S.reader = e.target.value.trim(); else if (i === 'rd2') S.second.name = e.target.value.trim(); else if (i === 'rd3') S.second.score = e.target.value; touch(); rTotal(); });
const sel = (i, k, v, opts, lab) => `<label class="f">${lab}<select data-k="${k}">${opts.map(([a, b]) => `<option value="${a}" ${String(v ?? '') === String(a) ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
const chk = (k, v, t) => `<label class="c sm" title="${esc(DEF[k] || '')}"><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}>${t}</label>`;
function rLesions() {
  const r = sc();
  $('#autosum').innerHTML = autoSummary(); $('#lesions').innerHTML = S.lesions.map((l, i) => { const open = i === act, pr = SYN.problems(l, S.dom), to = SYN.isTO(l), name = l.segs.map(s => `${s.id} ${SYN.SEG[s.id][0]}${s.to ? ' (occluded)' : ''}`).join(' + ') || 'tap a segment';
    return `<div class="lesion ${open ? 'on' : ''}" data-i="${i}"><header><div><h3>Lesion ${i + 1}: ${r.parts[i].total}</h3><div class="sm">${name}</div></div><div class="row"><span class="tag ${l.confirmed ? 'ok' : 'no'}">${l.confirmed ? 'Confirmed' : l.source ? 'AI draft' : 'To confirm'}</span><button data-a="open">${open ? 'Close' : 'Open'}</button></div></header>${open ? evidence(itemOf(l)) : quickCard(l, i)}${!open ? '' : `
     <div class="grid" style="margin-top:12px">${sel(i, 'pct', l.pct, [['', 'Choose'], ['50-69', '50–69%'], ['70-89', '70–89%'], ['90-99', '90–99%'], ['100', '100%']], 'Worst diameter stenosis')}${sel(i, 'phys', l.phys, [['nt', 'Not measured'], ['pos', 'Positive (FFR/QFR ≤0.80 or iFR ≤0.89)'], ['neg', 'Negative']], 'Pressure measurement')}</div>
     ${to ? `<h3>Total occlusion</h3><div class="grid">${chk('age', l.age, 'Over 3 months or age unknown (+1)')}${chk('blunt', l.blunt, 'Blunt stump (+1)')}${chk('bridging', l.bridging, 'Bridging collaterals (+1)')}<label class="f">Segments not seen beyond it (+1 each)<input type="number" min="0" max="12" step="1" data-k="nonvis" value="${esc(l.nonvis)}"></label>${sel(i, 'sb', l.sb, [['', 'Choose'], ['none', 'None'], ['small', 'Only under 1.5 mm (+1)'], ['both', 'Both under and over 1.5 mm (+1)'], ['large', 'Only 1.5 mm or more']], 'Side branch at the occlusion')}</div>` : ''}
     ${SYN.sideOK(l) ? `<div class="grid" style="margin-top:12px">${sel(i, 'tri', l.tri, [[0, 'No'], [1, '1 diseased (+3)'], [2, '2 diseased (+4)'], [3, '3 diseased (+5)'], [4, '4 diseased (+6)']], 'Trifurcation')}${+l.tri ? '' : sel(i, 'bif', l.bif, [['', 'No'], ...Object.entries(SYN.MEDINA).map(([a, m]) => [a, `Medina ${m} (+${'ABC'.includes(a) ? 1 : 2})`])], 'Bifurcation, side branch ≥1.5 mm')}${l.bif && !+l.tri ? chk('ang', l.ang, 'Angle under 70° between distal vessel and side branch (+1)') : ''}</div>` : '<p class="sm mut" style="margin-top:8px">Bifurcation is not scored: no side branch of 1.5 mm or more at the occlusion.</p>'}
     <div class="grid" style="margin-top:8px">${YES.map(([k, t]) => chk(k, l[k], t)).join('')}${l.segs.some(s => ['6', '11'].includes(s.id)) ? chk('noLM', l.noLM, 'No left main: separate ostia') : ''}</div><details class="sm"><summary>Definitions</summary>${YES.map(([k, t]) => `<p style="margin:6px 0"><b>${t.replace(/ \(.*/, '')}.</b> ${DEF[k]}</p>`).join('')}</details>
     <label class="f" style="margin-top:8px">Note<input data-k="note" value="${esc(l.note)}"></label>
     <table style="margin:12px 0">${r.parts[i].rows.map(([t, p]) => `<tr><td>${t}</td><td class="r">${p}</td></tr>`).join('')}</table>
     ${l.unknown.length ? `<p class="note warn">The AI could not tell: ${l.unknown.map(esc).join(', ')}. Set each one above, then <button data-a="known">I have decided these</button></p>` : ''}${pr.filter(x => !x.startsWith('The AI')).map(x => `<p class="note stop">${esc(x)}</p>`).join('')}
     <div class="row b"><button class="go" data-a="ok" ${pr.length || l.confirmed ? 'disabled' : ''}>${l.confirmed ? 'Confirmed' : 'Confirm this lesion'}</button><button class="bad" data-a="del">Delete lesion</button></div>`}</div>`; }).join('');
}
$('#lesions').addEventListener('click', e => { const q = e.target.dataset.q; if (q) { const i = +e.target.closest('[data-i]').dataset.i, l = S.lesions[i]; l.pct = q; if (q === '100') { l.segs[0].to = true; act = i; toast('Answer the occlusion questions, then confirm.'); } else { l.segs.forEach(s => s.to = false); l.confirmed = !SYN.problems(l, S.dom).length; if (!l.confirmed) act = i; } touch(); learn(); return rScore(); }
  const b = e.target.closest('[data-a]'); if (!b) return; const i = +b.closest('[data-i]').dataset.i, l = S.lesions[i], a = b.dataset.a;
  if (a === 'open') act = act === i ? -1 : i; else if (a === 'del') { S.lesions.splice(i, 1); act = -1; touch(); } else if (a === 'known') { l.unknown = []; touch(); } else if (a === 'ok') { l.confirmed = true; act = S.lesions.findIndex(x => !x.confirmed && !itemOf(x)); touch(); } learn(); rScore(); });
$('#lesions').addEventListener('change', e => { const k = e.target.dataset.k; if (!k) return; const l = S.lesions[+e.target.closest('[data-i]').dataset.i], v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (k === 'note') { l.note = v; return touch(); } l[k] = k === 'tri' ? +v : k === 'sb' ? v || null : k === 'nonvis' && v !== '' ? Math.max(0, Math.min(12, Math.floor(+v))) : v; if (+l.tri || !l.bif) l.ang = false;
  if (k === 'pct' && v === '100' && l.segs.length === 1) l.segs[0].to = true; if (k === 'pct' && v !== '100') l.segs.forEach(s => s.to = false); unconfirm(l); rScore(); });
$('#addl').onclick = () => { S.lesions.push({...SYN.blank(), id: 'L' + (++seq)}); act = S.lesions.length - 1; S.none = false; touch(); rScore(); toast('Tap the diseased segment on the map.'); };

/* ---------- options ---------- */
function anatomy() { const p = SYN.pattern(S), o = S.over, s = sc(), b = o.on ? {lm: o.lm, prox: o.prox, n: +o.n || 0} : p.max; return {score: s.total, band: s.band, lm: b.lm, prox: b.prox, lad: b.prox || S.lesions.some(l => SYN.significance(l) !== 'no' && l.segs.some(x => SYN.terr(x.id) === 'LAD')), diffuse: S.diffuse.length > 0, n: b.n, confirmed: allOK(), unknownLesions: o.on ? 0 : p.unknown, complexPci: b.lm || S.lesions.some(l => l.len || 'DFG'.includes(l.bif || '-') || +l.tri || SYN.isTO(l)), pat: p}; }
function result() { const a = anatomy(), r = GL.assess(S.p, a); r.a = a; const s2 = second(); if (s2?.cross) { r.flags.unshift(['stop', `Two readers disagree on the SYNTAX band (${a.score} and ${s2.b}).`]); r.provisional = true; } return r; }
const patText = a => a.lm || a.n ? [a.lm && 'left main disease', a.n && `${['', 'one', 'two', 'three'][a.n]}-vessel disease`, a.prox && 'proximal LAD involved'].filter(Boolean).join(', ') : 'no haemodynamically important lesion';
const list = x => x.length ? `<ul>${x.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="sm mut">None recorded.</p>';
const cardsHtml = r => ['cabg', 'pci', 'med'].map(k => { const p = r.pos[k]; return p ? `<div class="opt keep ${r.lead === k || (r.lead === 'medical' && k === 'med') ? 'lead' : ''}"><h3>${GL.NAMES[k]}</h3><div class="cls">${p.cls === '—' ? 'No class' : 'Class ' + p.cls}</div><p>${esc(p.txt)}</p><b class="sm">For</b>${list(r.factors[k].pro)}<b class="sm">Against</b>${list(r.factors[k].con)}</div>` : ''; }).join('');
const stTable = r => `<table class="st"><tr><th>Class</th><th>Level</th><th>Statement</th></tr>${r.statements.map(s => `<tr><td><b>${s.cls}</b></td><td>${s.lvl}</td><td>${esc(s.text)}<div class="sm mut">${esc(s.src)}</div></td></tr>`).join('')}</table>`;
const evTable = r => r.evidence.map(e => `<div class="keep"><p style="margin-bottom:2px"><b>${esc(e.name)}</b></p><p>${esc(e.text)} <span class="sm mut">${esc(e.ref)}</span></p></div>`).join('');
const flagHtml = r => r.flags.map(([s, t]) => `<p class="note ${s === 'info' ? '' : s}">${esc(t)}</p>`).join('');
function rOptions() {
  const el = $('#opt'); if (!real() && !S.none) { el.innerHTML = '<p>Add the lesions first. The options depend on the anatomy.</p><button class="go" data-go="score">Go to SYNTAX score</button>'; return; }
  const r = result(), a = r.a, o = S.over;
  el.innerHTML = `<div class="head"><h2>${esc(r.headline)}</h2><p>${r.provisional ? '<b>Provisional.</b> ' + (a.confirmed ? 'Key information is missing or in dispute.' : 'The SYNTAX score is not confirmed.') + ' ' : ''}SYNTAX ${a.score}, ${patText(a)}, surgical risk ${r.risk.level} (${esc(r.risk.why)}). This restates ESC guidance for the MDT. It is not a decision.</p></div>${flagHtml(r)}<div class="opts">${cardsHtml(r)}</div>
   <h3>Disease pattern used</h3><p class="sm mut">Worked out from the lesions: left main at 50% or more, other vessels at 70% or more, or a positive pressure measurement. Untested 50–69% lesions are counted, and flagged.</p><label class="c"><input type="checkbox" data-o="on" ${o.on ? 'checked' : ''}>Set the pattern myself</label>${o.on ? `<div class="grid"><label class="c"><input type="checkbox" data-o="lm" ${o.lm ? 'checked' : ''}>Left main</label><label class="c"><input type="checkbox" data-o="prox" ${o.prox ? 'checked' : ''}>Proximal LAD</label><label class="f">Main vessels diseased (LAD, LCx, RCA)<select data-o="n">${[0, 1, 2, 3].map(n => `<option ${+o.n === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>` : ''}
   <h3>Guideline statements that apply</h3>${stTable(r)}<h3>Trial evidence</h3>${evTable(r) || '<p>None specific to this pattern.</p>'}<p class="sm mut">Library reviewed ${GL.REVIEWED}. No newer ESC revascularization guideline was found then. ACS wording should be checked against the full 2023 document.</p><button class="go" data-go="mdt">Next: MDT and reports</button>`;
}
$('#opt').addEventListener('change', e => { const k = e.target.dataset.o; if (!k) return; if (k === 'on' && e.target.checked) { const m = SYN.pattern(S).max; Object.assign(S.over, {lm: m.lm, prox: m.prox, n: m.n}); } S.over[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; touch(); rOptions(); });

/* ---------- MDT and reports ---------- */
const DEC = [['cabg', 'Bypass surgery (CABG)'], ['pci', 'Stenting (PCI)'], ['hybrid', 'Hybrid: surgery and stents'], ['med', 'Medical therapy'], ['pall', 'Symptom control with palliative care support'], ['more', 'More tests before deciding']];
const ROLES = [['ic', 'Interventional cardiologist'], ['cs', 'Cardiac surgeon'], ['gc', 'General cardiologist'], ['im', 'Imaging specialist']], HOW = [['person', 'In person'], ['video', 'Video meeting'], ['region', 'Remote link to a regional surgical centre']];
const talk = r => GL.mdt(S.p, r.a), talkHtml = r => talk(r).map(x => `<div class="keep"><p style="margin-bottom:2px"><b>${esc(x.title)}</b></p>${list(x.points)}</div>`).join('');
const team = () => ROLES.filter(([k]) => S.mdt[k]).map(x => x[1]);
function gaps(r) { const p = S.p, m = S.mdt, a = r.a, big = a.lm || a.n >= 2, emer = p.pres === 'shock'; if (emer) return [];
  return [!allOK() && 'SYNTAX score confirmed', a.unknownLesions && 'Pressure measurement of the 50–69% lesions', !p.pres && 'Presentation', !p.ef && 'LVEF', !p.dm && 'Diabetes status', !p.gdmt && 'Response to medicines', !r.crcl && !p.dialysis && 'Kidney function (age, sex, weight, creatinine)', !p.cfs && 'Frailty scale', big && !p.sts && 'STS score', big && !p.surgeon && 'Surgeon’s view of risk', big && !p.graft && 'Graft targets and conduits', big && !p.pciFull && 'Whether PCI can be as complete as CABG', p.priorCabg && !p.lima && 'Whether the LIMA-to-LAD graft is open', !p.pref && 'Patient’s preference', !m.goals && 'What matters most to the patient', !m.ic && 'An interventional cardiologist at the meeting', big && !m.cs && 'A cardiac surgeon at the meeting, or by remote link'].filter(Boolean); }
function rReady() { const el = $('#mdtr'); if (!real() && !S.none) { el.innerHTML = '<p>Add the lesions first. The discussion points depend on the anatomy.</p>'; return; }
  const r = result(), g = gaps(r), shock = S.p.pres === 'shock', open = $('#talk') ? $('#talk').open : true;
  el.innerHTML = `${shock ? '<div class="note stop"><b>Emergency. Do not wait for an MDT.</b> Use this page to record the decision afterwards.</div>' : g.length ? `<div class="note"><b>Still missing for a full discussion</b><ul style="margin:6px 0">${g.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '<div class="note"><b>Everything needed for the discussion is recorded.</b></div>'}
   <details id="talk" ${open ? 'open' : ''}><summary><h3 style="display:inline">Points to discuss for this patient</h3></summary><p class="sm mut">From a 2026 JACC: Advances expert review by US cardiologists and surgeons. Prompts, not recommendations. The ESC guidance on the previous page is unchanged by them.</p>${talkHtml(r)}</details>`; }
function rMdt() {
  const m = S.mdt, f = (k, l, area) => `<label class="f"${area ? ' style="grid-column:1/-1"' : ''}>${l}${area ? `<textarea data-m="${k}">${esc(m[k])}</textarea>` : `<input data-m="${k}" autocomplete="off" value="${esc(m[k])}">`}</label>`;
  $('#mdtf').innerHTML = `<div class="grid"><label class="f">MDT date<input type="date" data-m="date" value="${esc(m.date)}"></label><label class="f">Decision<select data-m="decision"><option value="">Not yet decided</option>${DEC.map(([a, b]) => `<option value="${a}" ${a === m.decision ? 'selected' : ''}>${b}</option>`).join('')}</select></label><label class="f">How the team met<select data-m="how"><option value="">Not entered</option>${HOW.map(([a, b]) => `<option value="${a}" ${a === m.how ? 'selected' : ''}>${b}</option>`).join('')}</select></label>${ROLES.concat([['pt', 'Patient took part, or their views were presented'], ['aid', 'Leaflet or decision aid given']]).map(([k, l]) => `<label class="c"><input type="checkbox" data-m="${k}" ${m[k] ? 'checked' : ''}>${l}</label>`).join('')}${f('goals', 'What matters most to the patient (goals, beliefs, home circumstances)', 1)}${f('present', 'Others present (roles)')}${f('chair', 'Chair or signatory')}${f('why', 'Reason, including why if it differs from the guideline', 1)}${f('dissent', 'Dissenting views', 1)}${f('plain', 'Main reason in plain words, for the patient leaflet', 1)}</div>`;
  rReady(); rReport();
}
$('#mdtf').addEventListener('input', e => { const k = e.target.dataset.m; if (k) { S.mdt[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; touch(); clearTimeout(rMdt.t); rMdt.t = setTimeout(() => { rReady(); rReport(); }, 250); } });
const blockers = () => [!allOK() && (real() ? 'Confirm every lesion on the SYNTAX score page.' : 'Enter the lesions, or tick that none was found.'), S.auto && !S.looked && 'Tick that you have looked at every segment yourself, on the SYNTAX score page.', !S.reader && 'Name the cardiologist who confirmed the score.', !S.p.code && 'Enter a case code.', S.keys.some(k => !k.safe) && 'Tick each key frame to say no patient details are visible, or remove it.'].filter(Boolean);
function rReport() {
  const b = blockers(); $('#gate').innerHTML = b.length ? `<div class="note stop" style="margin-top:14px"><b>Reports are locked until:</b><ul style="margin:6px 0">${b.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '';
  if (b.length) { $('#rtabs').innerHTML = $('#report').innerHTML = ''; return; }
  $('#rtabs').innerHTML = `<button data-r="tech" aria-pressed="${repKind === 'tech'}">MDT report</button><button data-r="pt" aria-pressed="${repKind === 'pt'}">Patient leaflet</button>${EDITION === 'claude' ? '<button class="go" data-r="file">Save to print</button>' : '<button class="go" data-r="print">Print or save as PDF</button>'}<button data-r="copy">Copy as text</button>`;
  $('#report').innerHTML = repKind === 'tech' ? techReport() : ptReport();
}
$('#rtabs').onclick = async e => { const k = e.target.dataset.r; if (!k) return; if (k === 'tech' || k === 'pt') { repKind = k; return rReport(); }
  if (k === 'print') { $('#printroot').innerHTML = $('#report').innerHTML; await Promise.all($$('#printroot img').map(i => i.decode().catch(() => {}))); print(); }
  if (k === 'file') try { await saveFile(repKind === 'pt' ? 'patient-leaflet.html' : 'heart-team-report.html', new Blob([`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${repKind === 'pt' ? 'Patient leaflet' : 'Heart Team report'}</title><style>${$('style').textContent}@media print{body>.paper{display:block!important}}</style><body>${$('#report').innerHTML}</body></html>`])); toast(repKind === 'pt' ? 'Saved. This file holds the patient’s name and is not encrypted.' : 'Saved. This file is not encrypted.'); } catch (e) { toast('Not saved: ' + (e.message || e.code)); }
  if (k === 'copy') { const t = $('#report').innerText; try { await navigator.clipboard.writeText(t); toast('Copied. Paste it only into an approved system.'); } catch { const r = document.createRange(); r.selectNodeContents($('#report')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Selected. Press copy on your device.'); } } };
addEventListener('afterprint', () => { $('#printroot').innerHTML = ''; });
function techReport() {
  const r = result(), a = r.a, s = sc(), p = S.p, m = S.mdt, yn = FORM[2][1].filter(f => f[2] === 'c' && p[f[0]]).map(f => f[1]), s2 = second();
  const rows = [['Age and sex', [p.age && p.age + ' years', optText('sex')].filter(Boolean).join(', ')], ['Presentation', optText('pres')], ['Symptoms', [optText('gdmt'), p.ccsc && `CCS ${optText('ccsc')}`, p.nyha && `NYHA ${optText('nyha')}`].filter(Boolean).join('; ')], ['LVEF', p.ef && p.ef + '%'], ['Ischaemia or viability', p.isch], ['Diabetes', optText('dm')], ['Smoking', optText('smoke')], ['History', yn.join('; ') || 'Nothing ticked'], ['Renal function', r.crcl ? `Creatinine ${p.creat} µmol/L, clearance ${r.crcl} mL/min` : p.creat && p.creat + ' µmol/L'], ['Frailty scale', p.cfs], ['STS mortality', p.sts && p.sts + '%'], ['EuroSCORE II', p.es2 && p.es2 + '%'], ['SYNTAX II 2020, 10-year mortality', p.sts2pci && p.sts2cabg && `PCI ${p.sts2pci}%, CABG ${p.sts2cabg}%`], ['Surgical risk', `${r.risk.level} (${r.risk.why})`], ...(p.priorCabg ? [['LIMA-to-LAD graft open', optText('lima')]] : []), ['Graft targets', optText('graft')], ['Equally complete PCI', optText('pciFull')], ['Patient’s preference', optText('pref')], ['Notes', p.notes]];
  return `<article class="paper"><h1>Heart Team report</h1><p>Case ${esc(p.code)}. Prepared ${today()}. Contains no patient name.</p>${r.provisional ? '<p class="note stop"><b>Provisional.</b> Read the cautions before using this.</p>' : ''}
   <div class="note"><b>${esc(r.headline)}</b><br>SYNTAX ${a.score} (${a.band}), ${patText(a)}.</div>
   <h2>Clinical summary</h2><table>${rows.map(([k, v]) => `<tr><td style="width:36%">${k}</td><td>${v ? esc(v) : '<span class="mut">Not entered</span>'}</td></tr>`).join('')}</table>
   <h2>Anatomical SYNTAX score: ${s.total}</h2><p>${S.dom === 'right' ? 'Right' : 'Left'} dominant. Confirmed by ${esc(S.reader)}.${S.second.score !== '' ? ` Second reader${S.second.name ? ' ' + esc(S.second.name) : ''}: ${esc(S.second.score)}${s2?.cross ? ' (different band)' : ''}.` : ' No second reading.'}</p>
   ${S.lesions.length ? `<table><tr><th>Lesion</th><th class="r">Points</th></tr>${S.lesions.map((l, i) => `<tr class="keep"><td><b>${i + 1}. ${l.segs.map(x => `${x.id} ${SYN.SEG[x.id][0]}`).join(' + ')}</b>, ${l.pct.replace('-', '–')}%${l.phys === 'pos' ? ', pressure positive' : l.phys === 'neg' ? ', pressure negative' : ''}<div class="sm">${s.parts[i].rows.map(([t, n]) => `${t} = ${n}`).join('; ')}</div>${l.note ? `<div class="sm mut">${esc(l.note)}</div>` : ''}</td><td class="r"><b>${s.parts[i].total}</b></td></tr>`).join('')}${s.diffuse ? `<tr><td>Diffuse disease or small vessels: segments ${S.diffuse.join(', ')}</td><td class="r">${s.diffuse}</td></tr>` : ''}<tr><td><b>Total</b></td><td class="r"><b>${s.total}</b></td></tr></table>` : '<p>No lesion of 50% or more in a vessel of at least 1.5 mm.</p>'}
   ${S.keys.length ? `<h2>Key frames</h2><div class="thumbs">${S.keys.map((k, i) => `<figure><img src="${esc(k.src)}" alt=""><figcaption>${i + 1}. ${esc(k.view || 'View not labelled')}${k.note ? '. ' + esc(k.note) : ''}</figcaption></figure>`).join('')}</div>` : ''}
   ${r.flags.length ? `<h2>Cautions</h2>${flagHtml(r)}` : ''}<h2>Options</h2><div class="opts">${cardsHtml(r)}</div><h2>Guideline statements</h2>${stTable(r)}<h2>Trial evidence</h2>${evTable(r) || '<p>None specific to this pattern.</p>'}
   ${p.pres !== 'shock' && gaps(r).length ? `<h2>Missing at the time of this report</h2>${list(gaps(r))}` : ''}<h2>Points for discussion</h2><p class="sm mut">Prompts from Bakhshi 2026 (JACC: Advances), an expert review. They do not alter the ESC guidance above.</p>${talkHtml(r)}
   <h2>MDT decision</h2><table>${[['Date', m.date && new Date(m.date + 'T12:00').toLocaleDateString('en-GB')], ['Team', team().concat(m.present || []).join(', ')], ['How the team met', (HOW.find(h => h[0] === m.how) || [])[1]], ['Patient involved', [m.pt && 'Took part, or views presented', m.aid && 'Leaflet or decision aid given'].filter(Boolean).join('. ')], ['What matters most to the patient', m.goals], ['Decision', (DEC.find(d => d[0] === m.decision) || [])[1]], ['Reason', m.why], ['Dissenting views', m.dissent], ['Signed', m.chair]].map(([k, v]) => `<tr style="height:42px"><td style="width:36%">${k}</td><td>${esc(v || '')}</td></tr>`).join('')}</table>
   <h2>References and limits</h2><ol class="sm">${GL.REFS.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="sm">Evidence library reviewed ${GL.REVIEWED}. Software version ${VERSION}. The score arithmetic reproduces two published worked examples. This software is not a certified medical device and does not replace clinical judgement. ${S.lesions.some(l => l.source) ? 'Some lesions were first drafted by software and then confirmed by the named cardiologist. ' : ''}Limits of the anatomical score: it ignores symptoms, comorbidity and pressure measurements.</p></article>`;
}
const bars = (t, x, per) => `<div class="keep"><p><b>${t}</b></p>${x.map(([l, v, c]) => `<div class="bar"><span>${l}</span><span><i class="${c || ''}" style="width:${v / per * 100}%"></i></span><b>${v}</b></div>`).join('')}</div>`;
function ptReport() {        // plain English. Numbers are rounded from the trials in guidelines.js
  const r = result(), a = r.a, p = S.p, m = S.mdt, dm = p.dm && p.dm !== 'none', low = +p.ef && +p.ef <= 35, any = a.lm || a.n > 0, emer = p.pres === 'shock' || p.pres === 'stemi', T = [...new Set(S.lesions.filter(l => SYN.significance(l) !== 'no').flatMap(l => l.segs.map(s => SYN.terr(s.id))))];
  const VN = {LM: 'the main artery on the left side, which feeds most of the heart', LAD: 'the artery down the front of the heart', LCx: 'the artery round the back of the heart', RCA: 'the artery on the right side of the heart'}, blocked = S.lesions.some(l => SYN.isTO(l) && l.phys !== 'neg');
  const no = {cabg: 'bypass surgery', pci: 'stents', hybrid: 'a combination of bypass surgery and stents', med: 'treatment with medicines', pall: 'treatment that focuses on easing your symptoms and keeping you comfortable', more: 'more tests before choosing a treatment'}[m.decision];
  let num = '';
  if (any && !emer) num = a.lm && !(dm && a.n >= 2) ? `<p>These numbers come from studies of people with a narrowing in the main left artery. Out of every 100 people:</p>${bars('Died within 5 years', [['Surgery', 10], ['Stents', 11]], 25)}${bars('Had a later heart attack within 5 years', [['Surgery', 3], ['Stents', 6]], 25)}${bars('Had a stroke in the first year', [['Surgery', 2], ['Stents', 1]], 25)}<p>People with stents were also more likely to need another procedure later.</p>`
    : dm && a.n >= 2 ? `<p>These numbers come from studies of people with diabetes and several narrowed arteries. Out of every 100 people:</p>${bars('Died within 5 years', [['Surgery', 11], ['Stents', 16]], 25)}<p>Some of these studies used older stents. Stroke soon after treatment is more common with surgery.</p>`
    : low && a.n >= 2 ? `<p>This study was of people with a weak heart pump and narrowed arteries. Out of every 100 people:</p>${bars('Died within about 10 years', [['Surgery', 59], ['Medicines', 66]], 100)}<p>A similar study of stents, lasting about 3 years, did not find that they helped people live longer than medicines did.</p>`
    : a.n >= 3 ? `<p>These numbers come from a study of people with three narrowed arteries. Out of every 100 people:</p>${bars('Died, had a stroke or had a heart attack within 5 years', [['Surgery', 14], ['Stents', 16]], 25)}${bars('Had a heart attack within 5 years', [['Surgery', 5], ['Stents', 8]], 25)}`
    : p.pres === 'nste' ? '<p>After a heart attack or unstable angina, treating the narrowing that caused it lowers the chance of another heart attack. This is why your team is looking at stents or surgery as well as medicines.</p>'
    : a.prox || low ? '<p>Where the narrowing is and how well your heart pumps both affect how much a procedure can help. For some people it can lower the chance of a heart attack or of dying from heart disease, as well as easing symptoms. Ask your doctor what they expect for you.</p>'
    : '<p>For narrowings like yours, stents or surgery mainly help with symptoms such as chest pain. Medicines protect against heart attacks and are needed whichever treatment you have.</p>';
  if (num.includes('bar')) num += `<p>These are averages. ${a.band === 'high' ? 'Your narrowings are more complicated than those of many people in the studies, and complicated narrowings tend to do better with surgery. ' : ''}Your own risks may be higher or lower. Ask your doctor what they think yours are.</p>`;
  const view = !any ? 'Your artery narrowings do not look serious enough to need stents or surgery. Medicines and healthy habits are the main treatment.' : r.lead === 'cabg' ? 'For people with a pattern like yours, European guidelines usually favour bypass surgery if you are fit enough for it.' : r.lead === 'pci' ? (emer ? 'Your doctors need to open the blocked artery quickly, usually with a stent.' : 'For people with a pattern like yours, European guidelines usually favour stents over surgery when medicines are not enough.') : r.lead === 'medical' ? 'For people with a pattern like yours, European guidelines suggest getting the medicines right first.' : 'For people with a pattern like yours, there is more than one reasonable treatment. Your own views matter a great deal in choosing.';
  return `<article class="paper pt"><h1>Your heart arteries and your treatment choices</h1><p>${p.name ? `For ${esc(p.name)}. ` : ''}${today()}</p>
   ${no ? `<div class="note"><b>Your heart team recommends ${no}.</b>${m.plain ? ' ' + esc(m.plain) : ''} The final choice is yours.</div>` : `<div class="note"><b>No decision has been made yet.</b> A team of heart specialists will look at your results together. This leaflet is to help you prepare.</div>`}
   <h2>What your test showed</h2><p>Your angiogram is an X-ray film of the arteries that feed your heart. ${any ? `It showed ${blocked ? 'narrowing or blockage' : 'narrowing'} in:</p><ul>${T.map(t => `<li>${VN[t]}</li>`).join('')}</ul>` : 'It did not show a narrowing that needs stents or surgery.</p>'}${any ? `<p>${{low: 'The narrowings are at the simpler end of the scale doctors use.', intermediate: 'The narrowings are in the middle of the scale doctors use for how complicated they are.', high: 'The narrowings are at the more complicated end of the scale doctors use.'}[a.band]}</p>` : ''}
   ${any ? `<h2>Your options</h2><div class="keep"><h3>Bypass surgery</h3><p>A surgeon takes healthy blood vessels from your chest, arm or leg and uses them to carry blood past the narrowings. It is a major operation while you are asleep. Most people stay about a week in hospital and take two to three months to recover.</p><p><b>Good points:</b> it often treats all the narrowings at once, and fewer people need another procedure later. <b>Risks:</b> bleeding, infection, stroke, kidney problems, and a small risk of dying. Ask your surgeon for your own figures.</p>${r.risk.level === 'inoperable' ? '<p>Your surgeon feels an operation would be too dangerous for you.</p>' : ''}</div>
   <div class="keep"><h3>Stents</h3><p>A doctor passes a thin tube through your wrist or groin to the heart. A tiny balloon opens the narrowing and a small metal mesh tube, called a stent, holds it open. You are usually awake. Many people go home the same day or the next day.</p><p><b>Good points:</b> quicker recovery and a lower risk of stroke early on. <b>Risks:</b> bleeding, damage to the artery, heart attack, stroke, and a higher chance of needing another procedure later. You need two blood-thinning tablets for some months. Never stop them without asking your heart team.</p></div>
   ${m.decision === 'hybrid' ? '<div class="keep"><h3>Surgery and stents together</h3><p>A surgeon uses a blood vessel from your chest to bypass the narrowing at the front of the heart, often through a smaller cut. Stents treat the other narrowings, on the same day or later. You need blood-thinning tablets as you would with stents.</p></div>' : ''}<div class="keep"><h3>Medicines</h3><p>Tablets ease chest pain and lower the risk of a heart attack. Everyone needs them, with or without a procedure. ${emer ? 'After a heart attack like yours, medicines alone are not usually enough.' : 'For some people they are enough on their own.'}</p></div>${num ? `<h2>What studies have found</h2>${num}` : ''}` : ''}
   <h2>What the guidelines suggest</h2><p>${view}</p>${r.factors.cabg.con.length && any && !emer ? '<p>Your team will also think about your other health conditions, because these can change which treatment is safest.</p>' : ''}
   <h2>Questions you may want to ask</h2><p>Tell your team what matters most to you, such as living longer, having less pain, a quick recovery or staying independent.</p><ul><li>What happens if I choose medicines only?</li><li>What are my own risks from surgery and from stents?</li><li>Can stents treat all of my narrowings?</li><li>How long will recovery take, and who can help me at home?</li><li>When can I drive and go back to work?</li></ul>
   <h2>What you can do now</h2><ul><li>Take your medicines every day.</li><li>If you smoke, ask for help to stop. It makes a big difference.</li><li>Stay active, at the level your team advises.</li>${dm ? '<li>Keep your blood sugar well controlled. Ask your diabetes team for help.</li>' : ''}</ul>
   <div class="note stop keep"><b>Call 999 straight away</b> (112 also works across Europe) if you have chest pain that lasts more than a few minutes, or comes with sweating, breathlessness, sickness or faintness.</div>
   <p>Contact for questions: <span style="display:inline-block;border-bottom:1px solid #777;min-width:14em">&nbsp;</span></p><p class="sm">This leaflet is general information prepared with your heart team. It does not replace talking to them. Study numbers are rounded.</p></article>`;
}

/* ---------- case files: encrypted, no name, no video ---------- */
async function keyOf(pass, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256'}, k, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']); }
async function seal(o, pass) { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await keyOf(pass, salt), new TextEncoder().encode(JSON.stringify(o))); return new Blob(['HTCASE1', salt, iv, ct]); }
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
async function unseal(buf, pass) { let u = new Uint8Array(buf); if (u[0] === 123) try { u = Uint8Array.from(atob(JSON.parse(new TextDecoder().decode(u)).sealed), c => c.charCodeAt(0)); } catch { throw new Error('this is not a Heart Team case file'); } if (new TextDecoder().decode(u.subarray(0, 7)) !== 'HTCASE1') throw new Error('this is not a Heart Team case file'); try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: u.slice(23, 35)}, await keyOf(pass, u.slice(7, 23)), u.slice(35)))); } catch { throw new Error('wrong passphrase, or the file is damaged'); } }
async function saveFile(name, blob) { if (window.claude) { const d = await use('downloads'); if (!d) throw new Error('saving is not available in this view'); return d.save({filename: name, data: blob}); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
$('#savef').onclick = async () => { const pw = await ask('Save encrypted case file', 'Choose a passphrase of at least 12 characters. There is no way to recover it. The patient’s name and the videos are left out. Masked key frames are included.', true); if (pw == null) return; if (pw.length < 12) return toast('The passphrase needs at least 12 characters.');
  try { const c = structuredClone(S); delete c.p.name; const nm = `heart-team-${(S.p.code || 'case').replace(/[^\w-]+/g, '-')}`, box = await seal(c, pw);
    if (EDITION === 'claude') await saveFile(nm + '.json', new Blob([JSON.stringify({sealed: b64(new Uint8Array(await box.arrayBuffer()))})])); else await saveFile(nm + '.htcase', box); dirty = false; toast('Encrypted case file saved.'); } catch (e) { toast('Not saved: ' + (e.message || e.code)); } };
const opener = document.createElement('input'); opener.type = 'file'; opener.id = 'casefile'; opener.hidden = true; document.body.append(opener); $('#openf').onclick = () => opener.click();
opener.onchange = async () => { const f = opener.files[0]; opener.value = ''; if (!f) return; const pw = await ask('Open case file', 'Enter its passphrase. This replaces the case on screen.', true); if (pw == null) return; try { load(await unseal(await f.arrayBuffer(), pw)); toast('Case opened. Type the name again if you need the leaflet.'); } catch (e) { toast('Not opened: ' + e.message); } };
function load(o) { const n = newCase(), L0 = SYN.blank(); for (const k of Object.keys(n)) if (o[k] !== undefined) n[k] = Array.isArray(n[k]) ? o[k] : n[k] && typeof n[k] === 'object' ? {...n[k], ...o[k]} : o[k];
  n.lesions = n.lesions.map(l => ({...L0, ...l, segs: l.segs.filter(s => SYN.SEG[s.id])})); n.keys = n.keys.filter(k => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(k.src)); if (!n.auto || !Array.isArray(n.auto.items)) n.auto = null; S = n; act = -1; dirty = false; show('patient'); }
function wipe() { stop(); clips.forEach(c => { if (c.video) { URL.revokeObjectURL(c.video.src); c.video.removeAttribute('src'); c.video.load(); } }); clips = []; clip = null; S = newCase(); act = -1; dirty = false; apiKey = ''; aiOK = false; aiMsg = ''; pts = []; $('#viewer').hidden = true; g.clearRect(0, 0, cv.width, cv.height); $('#fstat').textContent = ''; $('#printroot').innerHTML = $('#report').innerHTML = $('#opt').innerHTML = $('#keys').innerHTML = $('#lesions').innerHTML = ''; help(''); show('patient'); }
$('#wipe').onclick = async () => { if (await ask('Clear everything?', 'The case, frames and videos are removed from this page. Unsaved work is lost.')) { wipe(); toast('Cleared.'); } };
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

/* made-up patient; anatomy is the published worked example, Sianos 2005 Figure 5 */
$('#demo').onclick = async () => { if (dirty && !await ask('Load the example?', 'It replaces the case on screen.')) return; wipe();
  const L = (segs, o) => ({...SYN.blank(), age: false, id: 'L' + (++seq), segs, pct: '90-99', confirmed: true, ...o}), s = (id, to = false) => ({id, to});
  Object.assign(S.p, {code: 'EXAMPLE-01', name: 'Example Patient', age: '67', sex: 'M', weight: '82', creat: '96', pres: 'ccs', gdmt: 'fail', ccsc: '3', nyha: '2', ef: '52', dm: 'none', smoke: 'ex', cfs: '3', htn: true, lipid: true, sts: '1.4', surgeon: '', graft: 'yes', pciFull: 'no', pref: 'none', notes: 'Fictional patient. Anatomy from the published example, Sianos 2005, Figure 5.'}); S.reader = 'Example reader';
  S.lesions = [L([s('5')], {bif: 'A', calc: true}), L([s('6')], {bif: 'A', ang: true, calc: true}), L([s('11', true)], {pct: '100', age: true, blunt: true, sb: 'small', nonvis: 1, calc: true, len: true}), L([s('1', true)], {pct: '100', age: true, blunt: true, sb: 'small', nonvis: 3, tort: true, calc: true, len: true})]; show('score'); toast('Fictional example loaded.'); };
if (EDITION === 'offline' && 'serviceWorker' in navigator && location.protocol === 'https:' && !window.claude) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { $('#badge').textContent = 'Offline ready: nothing leaves this device'; }).catch(() => {});

addEventListener('DOMContentLoaded', () => { show('patient');
  if (location.hash === '#selftest') window.__ht = {ptReport, techReport, gaps, learn, prior, autoRead, rLearn, get LOG() { return LOG; }, get S() { return S; }, set S(v) { S = v; }, seal, unseal, importDraft, sc, result, quality, addFiles, render, get clips() { return clips; }, get clip() { return clip; }, frameOf, box, wipe, AI_SCHEMA};
});
