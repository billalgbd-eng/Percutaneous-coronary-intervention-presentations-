// End-to-end test of the all-in-one app in Microsoft Edge on Windows, with the launcher's settings.
// Synthetic test data only (tests/fixtures). Writes a summary to results.txt; exits 1 on any failure.
//   node e2e.js "<path to extracted PCI-Case-Deck.html>"
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
const JSZip = require('../../app/vendor/jszip.min.js');

const HTML = path.resolve(process.argv[2]);
const URL_ = 'file:///' + HTML.replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');   // C:\… on Windows, /Users/… on a Mac
const FIX = path.resolve(__dirname, '../fixtures'), WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'pci test '));
const LAUNCHER_FLAGS = ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'];
const results = [], fail = [];
const ok = (cond, what, detail = '') => { results.push(`${cond ? 'PASS' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`); if (!cond) fail.push(what); };
const info = (what) => results.push(`INFO  ${what}`);

// A case folder the way a user would name it, including a file with a (made-up) patient name.
const CASE = path.join(WORK, 'Case folder');
fs.mkdirSync(CASE);
const NAMES = {'01 pre-angio LCA.avi': 'cine-mjpeg.avi', '02 pre-angio RCA.avi': 'cine-mjpeg-nodht.avi', '03 wiring LCx OM1.avi': 'cine-mjpeg.avi',
  '04 IVUS run pre LCx.tif': 'ivus-jpeg.tif', '05 ballooning pre-stent LCx.avi': 'cine-mjpeg-nodht.avi', '06 IVUS run pre OM1.jpg': 'still.jpg',
  '07 cutting balloon OM1.avi': 'cine-mjpeg.avi', '08 DEB OM1 jail.mp4': 'clip.mp4', '09 stent 1 positioning LCx.avi': 'cine-mjpeg-nodht.avi',
  '10 stent 1 deployed.avi': 'cine-mjpeg.avi', '11 post-dilatation POT.tif': 'cine-multipage.tif', '12 kissing balloon.avi': 'cine-mjpeg-nodht.avi',
  '13 IVUS run post.tif': 'ivus-jpeg.tif', '14 final LCx OM1.avi': 'cine-mjpeg.avi', '15 LAD CTO attempt wire.avi': 'cine-mjpeg-nodht.avi',
  '16 DOE JANE oct.avi': 'cine-mjpeg.avi'};
for (const [n, f] of Object.entries(NAMES)) fs.copyFileSync(path.join(FIX, f), path.join(CASE, n));
fs.copyFileSync(path.join(FIX, 'report.txt'), path.join(CASE, 'cath report.txt'));
fs.writeFileSync(path.join(CASE, 'Thumbs.db'), 'x');

(async () => {
  info(`${{win32: 'Windows', darwin: 'macOS'}[process.platform] || os.type()} ${os.release()} · ${os.cpus().length} CPUs · ${os.cpus()[0].model}`);
  info(`app file: ${HTML}`);
  info(`app SHA-256: ${crypto.createHash('sha256').update(fs.readFileSync(HTML)).digest('hex')}`);

  // Local server that counts any request reaching it: the leak detector.
  let hits = {};
  const srv = http.createServer((q, r) => { const tag = new URL(q.url, 'http://x').searchParams.get('via') || '?'; hits[tag] = (hits[tag] || 0) + 1; r.setHeader('Access-Control-Allow-Origin', '*'); r.end('1'); }).listen(8778, '127.0.0.1');

  const ctx = await chromium.launchPersistentContext(path.join(WORK, 'EdgeProfile'), {...(process.env.BROWSER_EXE ? {executablePath: process.env.BROWSER_EXE} : {channel: 'msedge'}), viewport: {width: 1400, height: 950}, acceptDownloads: true,
    args: [...LAUNCHER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']});
  const p = await ctx.newPage(); info(`browser: ${await p.evaluate(() => navigator.userAgent)}`); const errs = [], reqs = [], dialogs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  p.on('dialog', d => { dialogs.push(d.type()); d.accept(); });
  ctx.on('request', r => { if (!/^(file|blob|data|edge|chrome):/.test(r.url())) reqs.push(r.url()); });   // edge:// = the browser's own built-in pages (e.g. the downloads panel), not the network

  // 1. Start: blank, speech engine ready from inside the file
  let t = Date.now(); await p.goto(URL_, {timeout: 180000});
  const loadMs = Date.now() - t;
  await p.waitForFunction(() => !document.querySelector('#sp-file').disabled, null, {timeout: 180000});
  ok(true, 'app opens in Edge from a path with spaces', `page ${loadMs} ms, speech engine ready ${Date.now() - t} ms`);
  const filled = await p.$$eval('input[id^=f-],textarea[id^=f-]', els => els.filter(e => e.value && e.id !== 'f-date').map(e => e.id));
  ok(filled.length === 0, 'starts blank', filled.join(','));
  ok(await p.isHidden('#sp-load'), 'speech engine built in (no pack to load)');

  // 2. Whole case folder
  await p.click('#tabs button[data-step=clips]'); t = Date.now();
  await p.setInputFiles('#folder', CASE);
  await p.waitForFunction(() => /added/.test(document.querySelector('#filestatus').textContent), null, {timeout: 180000});
  const clips = await p.$$eval('.clip', e => e.map(x => ({name: x.querySelector('.name').textContent, phase: x.querySelector('[data-k=phase]').value, cap: x.querySelector('[data-k=caption]').value})));
  ok(clips.length === 16, 'case folder: 16 files loaded in number order', `${clips.length} clips in ${Date.now() - t} ms`);
  ok(clips.every((c, i) => c.name.startsWith(String(i + 1).padStart(2, '0'))), 'order follows file numbers');
  ok(!clips.some(c => /DOE|JANE/i.test(c.cap)), 'patient-like file name kept out of captions');
  ok(/SYNTHETIC|Sion Blue/.test(await p.inputValue('#f-report')), 'report .txt picked up from the folder');

  // 3. Voice note file
  await p.click('#tabs button[data-step=story]'); t = Date.now();
  await p.setInputFiles('#sp-audio', path.join(FIX, 'voice-note.m4a'));
  let st = '';
  while (Date.now() - t < 900000) { st = await p.textContent('#sp-status'); if (/^(Done|Transcription stopped)/.test(st)) break; await p.waitForTimeout(1000); }
  const text = await p.inputValue('#f-dictation');
  const TERMS = ['Lithix IVL', 'IVUS', 'OCT', 'Gaia', 'Gladius', 'Turnpike Spiral', 'Caravel', 'Corsair Pro', 'Hornet 14', 'CP 12', 'Suoh 03', 'dual-lumen', 'NHancer Rx', 'Sasuke'];
  const got = TERMS.filter(w => text.includes(w));
  ok(/^Done/.test(st), 'voice note transcribed offline', st.slice(0, 90));
  ok(got.length >= 11, 'PCI vocabulary recognised', `${got.length}/${TERMS.length}; missed: ${TERMS.filter(w => !got.includes(w)).join(', ') || 'none'}`);
  info(`transcript: ${text.replace(/\s+/g, ' ').slice(0, 400)}`);
  const deckText = await p.$$eval('#deck .slide', els => els.map(e => e.innerText.replace(/\n+/g, ' | ')));
  ok(!deckText.some(t => /\b(?:We|we)\b (?:used|wired|did|had)/.test(t)), 'slide text condensed into bullets (no "we used…" narration)', deckText.filter(t => /Lithix|Gaia|Suoh/.test(t)).join(' ‖ ').slice(0, 300));

  // 4. Record button (Edge's fake microphone)
  await p.fill('#f-dictation', '');
  await p.click('#sp-rec'); await p.waitForTimeout(4000); await p.click('#sp-rec'); t = Date.now();
  while (Date.now() - t < 300000) { st = await p.textContent('#sp-status'); if (/^(Done|Transcription stopped|Can't use)/.test(st)) break; await p.waitForTimeout(1000); }
  ok(/^Done/.test(st), 'Record › Stop › transcribe works with a microphone', st.slice(0, 90));

  // 5. Export
  await p.fill('#f-dictation', await p.inputValue('#f-dictation') || 'Slide 1. Diagnostic angiogram.');
  await p.click('#tabs button[data-step=case]'); await p.fill('#f-title', 'Windows test case');
  await p.click('#tabs button[data-step=export]'); t = Date.now();
  const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 600000}), p.click('#build')]);
  const out = path.join(WORK, await dl.suggestedFilename()); await dl.saveAs(out);
  const zip = await JSZip.loadAsync(fs.readFileSync(out)), names = Object.keys(zip.files);
  const slides = names.filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).length, videos = names.filter(n => /^ppt\/media\/.*\.mp4$/.test(n)).length;
  let leak = false; for (const n of names.filter(n => n.endsWith('.xml'))) if (/DOE|JANE/.test(await zip.file(n).async('string'))) leak = true;
  ok(slides >= 16 && videos >= 10, 'PowerPoint built and downloaded', `${slides} slides, ${videos} looping videos, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB in ${Date.now() - t} ms`);
  ok(!leak, 'no patient-like name anywhere in the PowerPoint');

  // 6. Nothing left the page; a blob worker inside the app cannot reach the network
  ok(reqs.length === 0, 'no network requests during the whole session', reqs.slice(0, 3).join(' '));
  const probe = via => `(async () => { const u = 'http://127.0.0.1:8778/?via=${via}';
    const w = new Worker(URL.createObjectURL(new Blob([\`
      const u = '\${u}'; const tries = [];
      tries.push(fetch(u + '-fetch').catch(() => 0));
      try { importScripts(u + '-importScripts'); } catch (e) {}
      try { const x = new XMLHttpRequest(); x.open('GET', u + '-xhr', false); x.send(); } catch (e) {}
      try { new WebSocket('ws://127.0.0.1:8778/?via=${via}-ws'); } catch (e) {}
      Promise.all(tries).then(() => setTimeout(() => postMessage('done'), 1500));
    \`], {type: 'text/javascript'})));
    try { await fetch(u + '-page'); } catch (e) {}
    return await new Promise(r => { w.onmessage = e => r(e.data); w.onerror = () => r('blocked'); setTimeout(() => r('timeout'), 6000); }); })()`;
  const sum = pre => Object.entries(hits).filter(([k]) => k.startsWith(pre)).reduce((a, [, v]) => a + v, 0);
  const plain = path.join(WORK, 'no-policy.html'); fs.writeFileSync(plain, '<p>control page without the app\'s policy</p>');
  const plainURL = 'file:///' + plain.replace(/\\/g, '/');
  const errsBefore = errs.length;
  // 6a. Launcher window: even an unprotected page can't reach the network
  let c = await ctx.newPage(); await c.goto(plainURL); await c.evaluate(probe('LCONTROL')).catch(() => {}); await c.close();
  // 6b. Ordinary Edge window (no launcher settings): only the app's own policy protects it
  const bare = await chromium.launch(process.env.BROWSER_EXE ? {executablePath: process.env.BROWSER_EXE} : {channel: 'msedge'});
  const bp = await bare.newPage(); await bp.goto(URL_, {timeout: 180000}); await bp.evaluate(probe('APP')).catch(() => {});
  c = await bare.newPage(); await c.goto(plainURL); await c.evaluate(probe('CONTROL')).catch(() => {});
  await bare.close(); await new Promise(r => setTimeout(r, 1500));
  ok(sum('LCONTROL') === 0, 'launcher window blocks the network even for an unprotected page', `reached: ${sum('LCONTROL')}`);
  ok(sum('APP') === 0 && sum('CONTROL') > 0, 'leak test in ordinary Edge: app and its workers reach nothing; an unprotected page does', `app ${sum('APP')}, control ${sum('CONTROL')}`);
  errs.splice(errsBefore);   // the probe's own blocked attempts are expected errors

  // 7. Closing erases the case; nothing about it on disk
  const keys = await p.evaluate(() => Object.keys(localStorage));
  ok(keys.every(k => /pcideck:(boxes|vocab)$/.test(k)), 'no case data stored on disk', keys.join(', '));
  await p.reload(); await p.waitForTimeout(2500);
  ok(dialogs.includes('beforeunload'), 'asks before closing with a case open');
  ok((await p.inputValue('#f-title')) === '' && (await p.$$('.clip')).length === 0, 'reopens blank');
  ok(errs.length === 0, 'no errors in the page', errs.slice(0, 3).join(' | '));

  // 8. DICOM: a whole synthetic study shaped like a Synapse export (fake patient name/ID in every file)
  const STUDY = path.join(FIX, 'dicom-study'), REF = path.join(FIX, 'dicom-study-ref');
  const d = await ctx.newPage(); const derrs = []; d.on('pageerror', e => derrs.push(e.message)); d.on('dialog', x => x.accept());
  await d.goto(URL_ + '#selftest', {timeout: 180000}); await d.waitForTimeout(1500);
  await d.click('#tabs button[data-step=clips]'); t = Date.now();
  await d.setInputFiles('#folder', STUDY);
  await d.waitForFunction(() => /added/.test(document.querySelector('#filestatus').textContent), null, {timeout: 300000});
  const dstat = await d.textContent('#filestatus');
  ok(/12 DICOM runs/.test(dstat) && /1 test shot skipped/.test(dstat) && /non-image/.test(dstat), 'DICOM study: runs read, test shot skipped, ECG object ignored', `${Date.now() - t} ms`);
  const tiles = await d.$$eval('#pickgrid .tile span', e => e.map(x => x.textContent));
  ok(tiles.slice(1, 4).join(' | ') === '09:01 · LAO 30 CAU 25 | 09:02 · RAO 20 CRA 30 | 09:03 · AP CRA 40', 'DICOM runs in acquisition order with projection captions', tiles.slice(0, 5).join(' | '));
  await d.evaluate(() => { for (const id of ['reftest', 'dirtest']) { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.id = id; if (id === 'dirtest') i.webkitdirectory = true; document.body.append(i); } });
  await d.setInputFiles('#reftest', fs.readdirSync(REF).map(f => path.join(REF, f))); await d.setInputFiles('#dirtest', STUDY);
  const px = await d.evaluate(async () => {
    const {isDicom, dcmOpen, dcmFrame, DCM_NAME} = window.__pciTest, refs = [...document.querySelector('#reftest').files], out = {};
    const grab = async img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    for (const f of document.querySelector('#dirtest').files) {
      if (!(await isDicom(f)) || /DICOMDIR/.test(f.name)) continue; const se = f.webkitRelativePath.split('/').slice(-2)[0];
      try { const m = await dcmOpen(f); if (m.skip) continue; const a = await grab(await dcmFrame({dcm: m.dc}, 0)), r = refs.find(x => x.name === se + '.png');
        const bb = await grab(await createImageBitmap(r)); let s = 0; for (let k = 0; k < a.length; k += 4) s += Math.abs(a[k] - bb[k]) + Math.abs(a[k + 1] - bb[k + 1]) + Math.abs(a[k + 2] - bb[k + 2]);
        out[DCM_NAME[m.dc.codec] + ' ' + se] = +(s / (a.length / 4 * 3)).toFixed(2); } catch (e) { out[se] = e.message.slice(0, 40); }
    }
    return out; });
  const lossless = Object.entries(px).filter(([k]) => !/^JPEG SE|^SE/.test(k));
  ok(lossless.length >= 9 && lossless.every(([, v]) => v === 0), 'DICOM decoding pixel-exact: uncompressed, RLE, JPEG lossless, JPEG-LS, JPEG 2000', JSON.stringify(px).slice(0, 300));
  ok(Object.entries(px).filter(([k]) => /^JPEG SE/.test(k)).every(([, v]) => v < 6), 'DICOM JPEG baseline decodes within JPEG tolerance');
  ok(!/TESTPATIENT|99999999|19000101/.test(await d.evaluate(() => document.body.innerText)), 'DICOM patient fields never shown');
  await d.click('#tabs button[data-step=export]');
  const [ddl] = await Promise.all([d.waitForEvent('download', {timeout: 600000}), d.click('#build')]);
  const dout = path.join(WORK, 'dicom deck.pptx'); await ddl.saveAs(dout);
  const dz = await JSZip.loadAsync(fs.readFileSync(dout)); let dleak = false;
  for (const n of Object.keys(dz.files).filter(n => !dz.files[n].dir)) if (/TESTPATIENT|SYNTHETIC|99999999|19000101/.test(await dz.file(n).async('string'))) dleak = true;
  ok(!dleak && Object.keys(dz.files).some(n => /media\/.*\.mp4$/.test(n)), 'DICOM deck built with looping runs, no patient fields inside');
  ok(derrs.length === 0, 'no errors with DICOM', derrs.slice(0, 2).join(' | '));
  await d.close();

  // 9. Quick deck: remembered exports folder → newest study → key runs picked → report placed → deck saved beside the study
  const EXP = path.join(WORK, 'Exports'), cpdir = (a, b) => { fs.mkdirSync(b, {recursive: true}); for (const n of fs.readdirSync(a)) { const s = path.join(a, n), t2 = path.join(b, n); fs.statSync(s).isDirectory() ? cpdir(s, t2) : fs.copyFileSync(s, t2); } };
  const touch = (dir, when) => { for (const n of fs.readdirSync(dir)) { const s = path.join(dir, n); if (fs.statSync(s).isDirectory()) touch(s, when); else fs.utimesSync(s, when, when); } };
  cpdir(STUDY, path.join(EXP, 'Study 1')); cpdir(path.join(FIX, 'dicom-workflow'), path.join(EXP, 'Study 2'));
  touch(path.join(EXP, 'Study 1'), new Date(Date.now() - 3 * 864e5)); touch(path.join(EXP, 'Study 2'), new Date(Date.now() - 36e5));   // the older study sorts first by name
  const q = await ctx.newPage(); const qerrs = []; q.on('pageerror', e => qerrs.push(e.message)); q.on('dialog', x => x.accept());
  await q.goto(URL_ + '#selftest', {timeout: 180000}); await q.waitForTimeout(1500);
  ok(await q.isVisible('#quick') && await q.isDisabled('#q-newest'), 'Quick deck shown first; one-click button waits for an exports folder');
  await q.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'qtest'; i.webkitdirectory = true; i.multiple = true; document.body.append(i); });
  await q.setInputFiles('#qtest', EXP);
  await q.evaluate(() => {          // the exports folder as the browser hands it over after "Set exports folder"; writes are captured
    window.__written = {};
    const dir = name => ({kind: 'directory', name, kids: new Map(), async *values() { yield* this.kids.values(); },
      async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; },
      async getFileHandle(n) { const chunks = []; return {createWritable: async () => ({write: async x => chunks.push(x), close: async () => { window.__written[n] = new Blob(chunks); }})}; }});
    const root = dir('Exports');
    for (const f of document.querySelector('#qtest').files) { const parts = f.webkitRelativePath.split('/').slice(1); let d = root;
      parts.slice(0, -1).forEach(n => { if (!d.kids.has(n)) d.kids.set(n, dir(n)); d = d.kids.get(n); }); d.kids.set(parts.at(-1), {kind: 'file', name: parts.at(-1), getFile: async () => f}); }
    window.__pciTest.setRoot(root); });
  t = Date.now(); await q.click('#q-newest');
  await q.waitForFunction(() => /^(Done|Couldn't)/.test(document.querySelector('#q-status').textContent), null, {timeout: 600000});
  const qst = await q.textContent('#q-status'), qms = Date.now() - t;
  ok(/^Done/.test(qst) && /of 29 runs/.test(qst), 'Quick deck: one click found the newest study (not the older one)', qst.slice(0, 160));
  const kept = await q.$$eval('#pickgrid .tile[aria-pressed=true] span', e => e.map(x => x.textContent));
  ok(kept.length >= 8 && kept.length <= 12 && kept.filter(x => /IVUS/.test(x)).length === 2, 'Quick deck: key runs picked automatically (diagnostic, working, IVUS, final; test shot and screen capture left out)', `${kept.length} kept: ${kept.join(' | ')}`.slice(0, 300));
  ok(/CTO PCI · LAD/.test(await q.inputValue('#f-title')), 'Quick deck: report read from the Word file; title made from it', await q.inputValue('#f-title'));
  const qn = await q.evaluate(() => Object.keys(window.__written));
  const qb = qn.length && Buffer.from(await q.evaluate(async n => { const u = new Uint8Array(await window.__written[n].arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, qn[0]), 'base64');
  ok(qn.length === 1 && /\.pptx$/.test(qn[0]), 'Quick deck: PowerPoint saved straight into the study folder', `${qn[0]} · ${qb ? (qb.length / 1048576).toFixed(1) : 0} MB in ${qms} ms`);
  if (qb) { fs.writeFileSync(path.join(WORK, 'quick deck.pptx'), qb);
    const qz = await JSZip.loadAsync(qb), slides = {}; let qleak = false;
    for (const n of Object.keys(qz.files).filter(n => !qz.files[n].dir)) { const x = await qz.file(n).async('string'); if (/TESTPATIENT|SYNTHETIC|99999999|1900/.test(x)) qleak = true;
      const m = n.match(/^ppt\/slides\/slide(\d+)\.xml$/); if (m) slides[m[1]] = (x.match(/<a:t>[^<]*/g) || []).map(y => y.slice(5)).join(' | '); }
    ok(!qleak, 'Quick deck: no patient name, date of birth or number in the deck (report header lines dropped)');
    const PRE = {Baseline: /^(?:Diagnostic angiogram|BASELINE)$/, Wiring: /[Ww]iring|WIRING/, 'Lesion prep': /[Ll]esion prep|[Pp]re-dilatation|LESION PREP/, Stenting: /[Ss]tent|STENTING/, IVUS: /IVUS/, Final: /^(?:Final result|FINAL)$/};
    const on = (word, phase) => Object.values(slides).some(v => v.includes(word) && v.split(' | ').slice(2, 4).some(t => PRE[phase].test(t)));      // the slide's title or its stage tag
    const placed = [['septal collaterals', 'Baseline'], ['Gaia', 'Wiring'], ['Shockwave', 'Lesion prep'], ['Xience', 'Stenting'], ['MSA', 'IVUS'], ['TIMI 3', 'Final']];
    ok(placed.every(([w, ph]) => on(w, ph)), 'Quick deck: each report sentence on a run titled or tagged with the right stage', placed.map(([w, ph]) => `${w}→${ph} ${on(w, ph) ? 'ok' : 'MISSING'}`).join(', '));
    ok(Object.keys(qz.files).filter(n => /media\/.*\.mp4$/.test(n)).length >= 6, 'Quick deck: runs are playing videos in the deck'); }
  await q.check('#q-review'); await q.setInputFiles('#q-folder', path.join(EXP, 'Study 2'));
  await q.waitForFunction(() => /^(Picked|Couldn't)/.test(document.querySelector('#q-status').textContent), null, {timeout: 300000});
  ok(/^Picked/.test(await q.textContent('#q-status')) && await q.isVisible('#pickgrid'), 'Quick deck: "check the picked runs first" stops at the run picker', (await q.textContent('#q-status')).slice(0, 120));
  ok(qerrs.length === 0, 'no errors with Quick deck', qerrs.slice(0, 2).join(' | '));
  await q.close();

  // 10. Learning: a simulated doctor who keeps different runs from the rule; 3 reviewed cases, then the 4th is picked their way
  const POLICY = new Set([1, 2, 11, 13, 19, 21, 22, 24, 25, 26, 27]);   // minutes of the runs this "doctor" keeps
  const STAGE = {1: 'Baseline', 2: 'Baseline', 11: 'Lesion prep', 13: 'Stenting', 19: 'Stenting', 21: 'Final', 24: 'Final', 25: 'Final', 26: 'Final', 27: 'Final'};   // and the stage they put each on
  const lp = await ctx.newPage(); const lerrs = []; lp.on('pageerror', e => lerrs.push(e.message)); lp.on('dialog', x => x.accept());
  await lp.goto(URL_ + '#selftest', {timeout: 180000}); await lp.evaluate(() => localStorage.removeItem('pcideck:picklog')); await lp.reload(); await lp.waitForTimeout(1500);
  await lp.check('#q-review');
  const lstate = () => lp.$$eval('#pickgrid .tile', ts => ts.map(x => [+x.querySelector('span').textContent.slice(3, 5), x.getAttribute('aria-pressed') === 'true', x.dataset.id]));
  const lstage = () => lp.evaluate(() => Object.fromEntries([...document.querySelectorAll('#pickgrid .tile')].map(x => [+x.querySelector('span').textContent.slice(3, 5), x.dataset.id])));
  const phaseOf = id => lp.$eval(`#cliplist [data-id="${id}"] .chip[aria-pressed="true"]`, b => b.dataset.phase).catch(() => '');
  const lhits = [], shits = [], agrees = [];
  for (let k = 1; k <= 4; k++) {
    await lp.click('#tabs button[data-step=case]'); await lp.setInputFiles('#q-folder', path.join(FIX, 'dicom-workflow'));
    await lp.waitForFunction(() => /^(Picked|Couldn't)/.test(document.querySelector('#q-status').textContent), null, {timeout: 300000});
    const st = await lstate(), on = st.filter(([, v]) => v).map(([m]) => m); lhits.push(`${on.filter(m => POLICY.has(m)).length}/${POLICY.size}+${on.filter(m => !POLICY.has(m)).length}`);
    const ids = await lstage(); let same = 0; for (const m of Object.keys(STAGE)) if (await phaseOf(ids[m]) === STAGE[m]) same++; shits.push(same);
    if (k === 4) break;
    for (const [i, [m, v]] of st.entries()) if (v !== POLICY.has(m)) await (await lp.$$('#pickgrid .tile'))[i].click();
    for (const m of Object.keys(STAGE)) if (await phaseOf(ids[m]) !== STAGE[m]) await lp.click(`#cliplist [data-id="${ids[m]}"] .chip[data-phase="${STAGE[m]}"]`);
    const [ldl] = await Promise.all([lp.waitForEvent('download', {timeout: 300000}), lp.click('#go')]); await ldl.path();
  }
  const note = await lp.textContent('#learnnote'), last = lhits[3].split(/[/+]/).map(Number);
  ok(/Using learned picks/.test(note) && /learned from your 3 cases/.test(await lp.textContent('#q-status')) && last[0] >= 10 && last[2] <= 2,
    'Learning: after 3 reviewed cases the picks follow the doctor, and the held-out test is reported', `doctor's runs caught/extra per case: ${lhits.join(', ')} · ${note.slice(0, 220)}`);
  const n2 = await lp.textContent('#learnnote');
  ok(/Using learned stages/.test(n2) && shits[3] >= 8 && shits[3] >= shits[0] + 3, 'Vision stage 2: after 3 cases the stage on each run follows the doctor (held-out test reported)', `doctor's stages matched per case: ${shits.join(', ')} of ${Object.keys(STAGE).length} · ${(n2.match(/Stages[^.]*\.[^.]*\./) || [''])[0]}`);
  ok(!/TESTPATIENT|SYNTHETIC|99999999|1900|LAO|RAO|CRA|CAU/.test(await lp.evaluate(() => localStorage.getItem('pcideck:picklog'))), 'Learning keeps only numbers (no names, captions or angles)');
  ok(lerrs.length === 0, 'no errors while learning', lerrs.slice(0, 2).join(' | '));
  await lp.close();

  // 11. Clinical meeting: a week of studies and a separate folder of PDF reports → paired, own cases flagged, one deck per case + agenda
  const MW = path.join(FIX, 'meeting-week'), mp = await ctx.newPage(); const merrs = []; mp.on('pageerror', e => merrs.push(e.message)); mp.on('dialog', x => x.accept());
  await mp.goto(URL_, {timeout: 180000}); await mp.evaluate(() => localStorage.removeItem('pcideck:picklog'));   // rule picks, not section 10's learned ones
  await mp.goto('about:blank'); await mp.goto(URL_ + '#selftest', {timeout: 180000}); await mp.waitForTimeout(1500);
  await mp.click('#meetingtab'); await mp.fill('#m-me', 'Testop');
  await mp.evaluate(() => { for (const id of ['ms', 'mr']) { const i = document.createElement('input'); i.type = 'file'; i.id = id; i.webkitdirectory = true; i.multiple = true; document.body.append(i); } });
  await mp.setInputFiles('#ms', path.join(MW, 'Studies')); await mp.setInputFiles('#mr', path.join(MW, 'Reports'));
  await mp.evaluate(async () => {   // the studies folder as the browser hands it over; the meeting folder and its decks are captured
    window.__written = {};
    const dir = (name, pre = '') => ({kind: 'directory', name, kids: new Map(), async *values() { yield* this.kids.values(); },
      async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; },
      async getDirectoryHandle(n, o) { if (!this.kids.has(n)) { if (!o || !o.create) throw new DOMException('no', 'NotFoundError'); this.kids.set(n, dir(n, pre + name + '/')); } return this.kids.get(n); },
      async getFileHandle(n, o) { const full = pre + name + '/' + n; if (!(o && o.create) && !(full in window.__written)) throw new DOMException('no', 'NotFoundError');
        const chunks = []; return {createWritable: async () => ({write: async x => chunks.push(x), close: async () => { window.__written[full] = new Blob(chunks); }})}; }});
    await window.__pciTest.meetStudies([...document.querySelector('#ms').files], dir('Studies'));
    await window.__pciTest.meetReports([...document.querySelector('#mr').files]); });
  const mc = await mp.evaluate(() => window.__pciTest.MT.cases.map(c => [c.how, c.mine]));
  ok(mc.length === 4 && mc.map(x => x[0]).join() === 'accession,hospital no.,name,date + time', 'Meeting: 4 studies paired with their PDF reports by accession, hospital number, name and date + time; the stray report left out', JSON.stringify(mc));
  ok(mc.map(x => x[1]).join() === 'true,false,false,true', 'Meeting: your cases found from the operator line', mc.map(x => x[1]).join());
  const mtext = await mp.evaluate(() => document.body.innerText);
  ok(!/ALPHATEST|BRAVOTEST|CHARLIETEST|DELTATEST|9000000|9000 000|1900|Alphatest/i.test(mtext) && /ACC1001/.test(mtext), 'Meeting: the case list shows accession numbers only (no names, numbers or report file names)');
  const npick = await mp.$$eval('#m-cases .m-pick', b => b.length), ncase = await mp.$$eval('#m-cases tr[data-i]', r => r.length);
  ok(npick === ncase && ncase === 4, 'Meeting: every case has Pick runs (not only your own)', `${npick} buttons, ${ncase} cases`);
  await mp.click('tr[data-i="0"] .m-pick'); await mp.waitForSelector('#m-back:not([hidden])', {timeout: 120000});
  const mt = await mp.$$eval('#pickgrid .tile', ts => ts.map(x => [x.querySelector('span').textContent, x.getAttribute('aria-pressed') === 'true']));
  const fl = mt.find(([n]) => /09:12/.test(n));
  const vis = await mp.evaluate(() => window.__pciTest.clipVis().filter(([, v]) => v));
  ok(vis.length >= 9 && vis.every(([, v]) => v.length === 12 && v.every(Number.isFinite)), 'Vision stage 1: twelve picture measurements for every angiogram run (IVUS, stills and screen captures left out)', `${vis.length} runs measured`);
  const ks = await mp.evaluate(async () => {      // a Windows-like encoder that makes requested key frames 2 frames late, or ignores requests
    const T = window.__pciTest, c = T.allClips().filter(x => x.kind === 'video' && !x.isIvus).sort((a, b) => b.n - a.n)[0], Real = VideoEncoder, out = [];
    const firstKey = u => { for (let i = 0; i + 8 < u.length; i++) if (u[i + 4] === 0x73 && u[i + 5] === 0x74 && u[i + 6] === 0x73 && u[i + 7] === 0x73) { const v = new DataView(u.buffer, u.byteOffset + i);
      return v.getUint32(12) ? v.getUint32(16) : 0; } return 1; };      // stss: the first sync sample (no box = every frame a key frame)
    for (const mode of ['lag', 'ignore']) {
      window.VideoEncoder = class extends Real { constructor(i) { super(i); this.j = 0; this.due = new Set(); }
        encode(f, o = {}) { const j = this.j++; if (o.keyFrame && j > 0 && mode === 'lag') this.due.add(j + 2); return super.encode(f, {...o, keyFrame: j === 0 || this.due.has(j)}); } };
      window.VideoEncoder.isConfigSupported = Real.isConfigSupported.bind(Real);
      try { const v = await T.encode(c, () => {}); out.push(`${mode}: first sync sample ${firstKey(v.bytes)}, ${Math.round(v.secs * c.fps)} of ${c.n - v.lead} frames, first key ${v.keys[0]} B vs next ${v.keys[1] || '-'} B`); }
      finally { window.VideoEncoder = Real; } }
    return out; });
  ok(ks.length === 2 && ks.every(x => /first sync sample 1,/.test(x) && /(\d+) of \1 frames/.test(x)), 'Cines: every video opens on a key frame with no frame lost, even with an encoder that makes key frames late or ignores requests (the dark purple blocks at each loop)', ks.join(' · '));
  ok(mt.length === 12 && !mt[0][1] && fl && !fl[1] && mt.filter(([, v]) => v).length >= 8, 'Meeting: Pick runs opens your case with pre, each procedure step, IVUS and post picked (test shot and fluoro store left out)', mt.map(([n, v]) => n + (v ? '*' : '')).join(' | '));
  await (await mp.$$('#pickgrid .tile'))[0].click(); await mp.click('#m-backbtn');
  const ag = (await mp.textContent('#m-status')).match(/agreed with you on (\d+) of (\d+) runs/);
  ok(ag && +ag[1] === 11 && +ag[2] === 11, 'Vision stage 2: after Back to meeting it says how often the offer was already right (the test shot kept here is not a run, so 11 of 11)', ag ? ag[0] : await mp.textContent('#m-status'));
  t = Date.now(); await mp.click('#m-build');
  await mp.waitForFunction(() => /built|Couldn't/.test(document.querySelector('#m-status').textContent), null, {timeout: 900000});
  const mst = await mp.textContent('#m-status'), mms = Date.now() - t, mw = await mp.evaluate(() => Object.keys(window.__written));
  ok(/^4 built/.test(mst) && mw.length === 5 && mw.every(n => /^Studies\/Meeting \d{4}-\d\d-\d\d\/(00_Agenda|0[1-4]_Acc-ACC100[1-4]_)/.test(n)), 'Meeting: Build all wrote 4 case decks + an agenda into a "Meeting <date>" folder', `${mst.slice(0, 140)} · ${mms} ms · ${mw.map(n => n.split('/').pop()).join(', ')}`);
  const mleak = [], mslides = {}; let links = 0;
  for (const n of mw) { const u = Buffer.from(await mp.evaluate(async n => { const u = new Uint8Array(await window.__written[n].arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, n), 'base64');
    const z = await JSZip.loadAsync(u), sl = [];
    for (const f of Object.keys(z.files).filter(f => !z.files[f].dir && !/media\//.test(f))) { const x = await z.file(f).async('string');
      const m = x.match(/ALPHATEST|BRAVOTEST|CHARLIETEST|DELTATEST|Alphatest|9000000\d|9000 000|1900|Testop|Otherdoc|Supervisor|Uniform|Oscar|Papa|Quebec|Romeo|Sierra Tango|Whiskey|Physiologist|Radiographer|radiographer|RN Scrub/); if (m) mleak.push(`${n.split('/').pop()}:${m[0]}`);
      if (/00_Agenda/.test(n) && /slides\/_rels/.test(f)) links += (x.match(/Target="0[1-4]_[^"]+" TargetMode="External"/g) || []).length;
      const k = f.match(/^ppt\/slides\/slide(\d+)\.xml$/); if (k) sl[+k[1]] = (x.match(/<a:t>[^<]*/g) || []).map(y => y.slice(5)).join(' | '); }
    mslides[n.split('/').pop().slice(0, 2)] = sl; }
  ok(!mleak.length, 'Meeting: no patient name, hospital number, date of birth, operator or other staff name (roster lines, "discussed with Dr …", "(radiographer)") in any deck', mleak.slice(0, 4).join(', '));
  ok(links === 4, 'Meeting: the agenda links to each case deck (relative links: keep the folder together)', `links: ${links}`);
  const c2 = (mslides['02'] || []).filter(Boolean), has = (re, ph) => c2.some(v => re.test(v) && (!ph || v.includes(`| ${ph} |`)));
  const ttl = c2.map(v => v.split(' | ')[2]), hi = c2.findIndex(v => v.includes('| Diagnosis')), hs = c2[hi] || '', hasT = (re, tre) => c2.some(v => re.test(v) && tre.test(v.split(' | ')[2] || '')), runs = c2.filter(v => /\| (BASELINE|WIRING|LESION PREP|STENTING|IVUS|FINAL) \|/.test(v));
  ok(hi === 0 && ['Accession ACC1002', 'Diagnosis', 'NSTEMI', 'History', '66-year-old male', 'Previous PCI to the RCA in 2021', 'Risk factors', 'Type 2 diabetes', 'ECG', 'Sinus rhythm', 'Echo', 'LVEF 50%', 'Troponin', '1450', 'Bloods', 'Hb 132'].every(w => hs.includes(w)) && !/NKDA|CIN risk|Contrast reaction|radial|Supervisor|Attending|Allerg/.test(hs),
    'Meeting: first slide = the presentation: diagnosis, admission, risk factors, ECG, echo, troponin, bloods (checklist fields left out)', hs.split(' | ').slice(4).join(' | ').slice(0, 300));
  ok(!runs.some(v => /66-year-old|troponin|LVEF|NKDA|radial|DAPT/.test(v)) && hasT(/[Ss]evere calcified stenosis/, /^Diagnostic angiogram$/) && hasT(/Sion/, /LAD · .*[Ww]iring/) && hasT(/Shockwave/, /LAD · .*(?:lesion prep|Lesion preparation)/) && hasT(/Xience/, /LAD · .*(?:[Ss]tent)/),
    'Meeting: diagnostic findings on the diagnostic angiogram; each step on its run, titled vessel · step (wiring, lesion preparation, stent); history and plan kept off the runs', ttl.slice(1, -2).join(' / '));
  ok(ttl.at(-2) === 'Before and after' && ttl.at(-1) === 'Summary and plan' && ['Summary', 'Successful PCI to the proximal LAD', 'Procedure', 'LAD: Xience 3.0 x 28 mm', 'Result', 'TIMI 3', 'Complications', 'None reported', 'Plan', 'Continue DAPT for 12 months', 'Staged PCI'].every(w => c2.at(-1).includes(w)),
    'Meeting: deck order = presentation, angiogram, procedure, IVUS, final, before/after, then summary and plan (summary, procedure, result, complications, plan)', ttl.join(' / ') + ' · ' + c2.at(-1).split(' | ').slice(4).join(' ').slice(0, 260));
  const h1 = ((mslides['01'] || []).filter(Boolean).find(v => v.includes('| Diagnosis')) || '');
  ok(/The patient is a 66-year-old male/.test(h1) && !/Alphatest|ALPHATEST/i.test(h1), 'Meeting: a history sentence that names the patient is kept, with the name taken out', (h1.match(/The patient[^|]{0,80}/) || [''])[0]);
  await mp.click('#m-build'); await mp.waitForFunction(() => /already there/.test(document.querySelector('#m-status').textContent), null, {timeout: 300000});
  ok(/^0 built, 4 already there/.test(await mp.textContent('#m-status')), 'Meeting: Build all again keeps decks already made (resumable)', (await mp.textContent('#m-status')).slice(0, 80));
  await mp.check('#m-ident'); await mp.evaluate(() => { window.__written = Object.fromEntries(Object.entries(window.__written).filter(([n]) => !/\.pptx$/.test(n))); });
  await mp.click('#m-build'); await mp.waitForFunction(() => /built|Couldn't/.test(document.querySelector('#m-status').textContent) && !/already there/.test(document.querySelector('#m-status').textContent), null, {timeout: 900000});
  const iw = await mp.evaluate(() => Object.keys(window.__written)), idSlides = [], idWhere = [];
  for (const n of iw.filter(n => /0[01]_/.test(n))) { const z = await JSZip.loadAsync(Buffer.from(await mp.evaluate(async n => { const u = new Uint8Array(await window.__written[n].arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, n), 'base64'));
    for (const f of Object.keys(z.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f))) { const x = await z.file(f).async('string'); if (/ALPHATEST, Alpha|ALPHATEST/.test(x) || /9000000\d/.test(x)) idWhere.push(`${n.split('/').pop().slice(0, 2)}:${f.match(/\d+/)[0]}`); } }
  ok(idWhere.includes('01:1') && idWhere.includes('00:2') && idWhere.every(w => w === '01:1' || /^00:/.test(w)) && iw.every(n => !/ALPHATEST|9000000\d/i.test(n)),
    'Meeting, IG box ticked: name and hospital number on the case\'s first slide and the agenda only; never in a file name', `found on: ${idWhere.join(', ')}`);
  await mp.uncheck('#m-ident');
  ok(merrs.length === 0, 'no errors in meeting mode', merrs.slice(0, 2).join(' | '));
  await mp.close();

  // 12. One click each week: the meeting drive (year › month › week folders) → newest week → its Angio list + reports → decks built
  const DRV = path.join(WORK, 'Drive'), wk = path.join(DRV, 'WJM 2026', 'December', '28th December'), ST = path.join(MW, 'Studies'), RP = path.join(MW, 'Reports');
  cpdir(path.join(ST, 'Export 1'), path.join(DRV, 'WJM 2025', 'December', '29th December', 'Angio', 'Monday', 'Export 1'));      // older year
  cpdir(path.join(ST, 'Export 2'), path.join(DRV, 'WJM 2026', 'December', '21st December', 'Angio', 'Monday', 'Export 2'));      // older week
  fs.mkdirSync(path.join(DRV, 'WJM 2026', 'November', '30th November'), {recursive: true}); fs.writeFileSync(path.join(DRV, 'WJM 2026', 'November', '30th November', 'note.txt'), 'x');
  fs.mkdirSync(path.join(DRV, 'PCI-Case-Deck'), {recursive: true}); fs.writeFileSync(path.join(DRV, 'PCI-Case-Deck', 'READ ME.txt'), 'app');
  ['Export 1', 'Export 2'].forEach(e => cpdir(path.join(ST, e), path.join(wk, 'Angio', 'Monday 28th', e)));
  ['Export 3', 'Export 4'].forEach(e => cpdir(path.join(ST, e), path.join(wk, 'Angio', 'Tuesday 29th', e)));
  cpdir(RP, path.join(wk, 'Angio reports')); cpdir(path.join(ST, 'Export 1'), path.join(wk, 'EP implant', 'Monday', 'Export 1'));
  fs.mkdirSync(path.join(wk, 'EP reports'), {recursive: true}); fs.copyFileSync(path.join(RP, 'Report E.pdf'), path.join(wk, 'EP reports', 'EP 1.pdf'));
  const wp = await ctx.newPage(); const werrs = []; wp.on('pageerror', e => werrs.push(e.message)); wp.on('dialog', x => x.accept());
  await wp.goto(URL_ + '#selftest', {timeout: 180000}); await wp.waitForTimeout(1500);
  const pd = await wp.evaluate(() => ['WJM 2026/December/28th December', 'WJM 2026/December/7th December', 'WJM 2026/December/Week 4', 'WJM 2025', 'X/28.12.26', 'PCI-Case-Deck'].map(window.__pciTest.pathDate));
  ok(pd.join() === '20261228,20261207,20261204,20250000,20261228,0', 'Meeting drive: dates read from folder names (28th December, Week 4, 28.12.26)', pd.join());
  await wp.click('#meetingtab'); await wp.fill('#m-me', 'Testop'); await wp.check('#m-autobuild');
  await wp.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'drv'; i.webkitdirectory = true; i.multiple = true; document.body.append(i); });
  await wp.setInputFiles('#drv', DRV);
  await wp.evaluate(() => {
    window.__written = {};
    const dir = (name, pre = '') => ({kind: 'directory', name, kids: new Map(), async *values() { yield* this.kids.values(); },
      async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; },
      async getDirectoryHandle(n, o) { if (!this.kids.has(n)) { if (!o || !o.create) throw new DOMException('no', 'NotFoundError'); this.kids.set(n, dir(n, pre + name + '/')); } return this.kids.get(n); },
      async getFileHandle(n, o) { const full = pre + name + '/' + n; if (!(o && o.create) && !(full in window.__written)) throw new DOMException('no', 'NotFoundError');
        const chunks = []; return {createWritable: async () => ({write: async x => chunks.push(x), close: async () => { window.__written[full] = new Blob(chunks); }})}; }});
    const root = dir('Drive');
    for (const f of document.querySelector('#drv').files) { const parts = f.webkitRelativePath.split('/').slice(1); let d = root, pre = 'Drive/';
      parts.slice(0, -1).forEach(n => { if (!d.kids.has(n)) d.kids.set(n, dir(n, pre)); d = d.kids.get(n); pre += n + '/'; }); d.kids.set(parts.at(-1), {kind: 'file', name: parts.at(-1), getFile: async () => f}); }
    window.__pciTest.setMRoot(root); });
  t = Date.now(); await wp.click('#m-week');
  await wp.waitForFunction(() => /built|Couldn't|Not built|No reports/.test(document.querySelector('#m-status').textContent), null, {timeout: 900000});
  const wst = await wp.textContent('#m-status'), wweek = await wp.textContent('#m-weekname'), wlist = await wp.$eval('#m-list', s => s.options[s.selectedIndex].text);
  ok(/28th December/.test(wweek) && /WJM 2026/.test(wweek) && /^Angio \+ Angio reports$/.test(wlist), 'Meeting drive: one click went to WJM 2026 › December › 28th December and chose Angio + Angio reports (not EP)', `${wweek} · ${wlist}`);
  const wc = await wp.evaluate(() => window.__pciTest.MT.cases.map(c => c.how));
  ok(wc.length === 4 && wc.join() === 'accession,hospital no.,name,date + time', 'Meeting drive: the 4 Angio studies (in day folders) paired with their reports', wc.join());
  ok(/^Not built automatically/.test(wst), 'Meeting drive: not built automatically while a case is matched by date + time only (needs a check)', wst.slice(0, 90));
  await wp.click('#m-build'); await wp.waitForFunction(() => /built|Couldn't/.test(document.querySelector('#m-status').textContent), null, {timeout: 900000});
  const ww = await wp.evaluate(() => Object.keys(window.__written)), wst2 = await wp.textContent('#m-status');
  ok(/^4 built/.test(wst2) && /Saved in Drive › WJM 2026 › December › 28th December › Meeting [\d-]+: open 00_Agenda/.test(wst2) && ww.length === 5 && ww.every(n => /^Drive\/WJM 2026\/December\/28th December\/Meeting [\d-]+\//.test(n)), 'Meeting drive: after the check, Build all puts the decks in the week folder', `${wst2.slice(0, 90)} · ${Date.now() - t} ms · ${ww[0] || ''}`);
  ok(werrs.length === 0, 'no errors with the meeting drive', werrs.slice(0, 2).join(' | '));
  await wp.close();

  // 13. A real cath-lab report layout (synthetic copy): two-column metadata table, wrapped lines, bullet history, staff table, mm² superscripts
  const rp = await ctx.newPage(); await rp.goto(URL_ + '#selftest', {timeout: 180000}); await rp.waitForTimeout(1000);
  const rl = await rp.evaluate(async b64 => { const T = window.__pciTest, f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'r.pdf', {type: 'application/pdf'});
    const text = await T.reportText(f), fx = T.reportFacts(text); return {fx, items: T.parseReport(text).items.map(i => i.text).filter(t => !T.idRisk(t)), steps: T.stepsWanted(text), mine: [T.isMine(text, 'Testop'), T.isMine(text, 'Otherdoc'), T.isMine(text, 'Nobody')]};
  }, fs.readFileSync(path.join(FIX, 'report-layout', 'sample-report.pdf')).toString('base64'));
  const hj = rl.fx.history.join(' | '), pj = rl.fx.conclusion.join(' | '), ij = rl.items.join(' | '), all = [hj, pj, ij].join(' | ');
  ok(/^Staged PCI to a chronic total occlusion/.test(hj) && /71-year-old male admitted with anterior STEMI and treated with primary PCI to the proximal LAD; the angiogram at that time showed/.test(hj)
    && /EF of 45%/.test(hj) && /Background: Type 2 diabetes mellitus on insulin; Chronic kidney disease stage 3; Hypertension\./.test(hj),
    'Report layout: history slide = indication, history (wrapped lines joined), echo, past history bullets', hj.slice(0, 250));
  ok(/^71-year-old male with recent anterior STEMI/.test(pj) && /Continue DAPT for 12 months/.test(pj) && /Cardiac rehabilitation referral/.test(pj),
    'Report layout: plan slide = conclusions and recommendations', pj.slice(0, 200));
  ok(/Gaia Second wire/.test(ij) && /6\.1 mm² in the mid RCA and 8\.4 mm²/.test(ij) && !/Omnipaque|mmHg|CVT|Interventional Cardiologist|Test copy|71-year-old|DAPT|Penicillin/.test(ij) && rl.steps >= 3,
    'Report layout: run captions = procedure sentences only (no metadata, staff, radiation, history or plan); mm² kept', `${rl.items.length} items, steps ${rl.steps}`);
  const lk = all.match(/Zulu|Yankee|ECHOTEST|Foxtrot|Testop|Otherdoc|Golf|Hotel|India Juliet|Kilo Lima|90000005|900101|1900|02\/01\/2026|CIN Risk|Mortality|Penicillin|BSA|AUC/i);
  ok(!lk, 'Report layout: no name, number, date, staff, allergy or risk score on any slide text', lk ? lk[0] : '');
  ok(rl.mine.join() === 'true,true,false', 'Report layout: "Operator 1 / Operator 2" table row marks the case as yours', rl.mine.join());
  await rp.close();

  await ctx.close(); srv.close();
})().catch(e => ok(false, 'test ran to the end', String(e && e.stack || e).slice(0, 400))).finally(() => {
  const txt = results.join('\n'); console.log(txt); fs.writeFileSync(path.join(__dirname, 'results.txt'), txt + '\n');
  process.exit(fail.length ? 1 : 0);
});
