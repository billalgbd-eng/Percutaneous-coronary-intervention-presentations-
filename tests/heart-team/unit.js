// node tests/heart-team/unit.js  — scoring against published worked examples, and the guideline rules
const assert = require('assert'), path = '../../app/heart-team/';
const SYN = require(path + 'syntax.js'), GL = require(path + 'guidelines.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ' + name); };
const L = (segs, o = {}) => ({...SYN.blank(), age: false, segs: segs.map(s => typeof s === 'string' ? {id: s.replace('*', ''), to: s.endsWith('*')} : s), pct: segs.some(s => s.endsWith('*')) ? '100' : '70-89', ...o});
const sc = (lesions, dom = 'right', diffuse = []) => SYN.score({dom, lesions, diffuse});

t('published example 1: EuroIntervention 2005 Fig 5 = 54.5', () => {
  const r = sc([L(['5'], {bif: 'A', calc: true}), L(['6'], {bif: 'A', ang: true, calc: true}),
    L(['11*'], {age: true, blunt: true, sb: 'small', nonvis: 1, calc: true, len: true}),
    L(['1*'], {age: true, blunt: true, sb: 'small', nonvis: 3, tort: true, calc: true, len: true})]);
  assert.deepStrictEqual(r.parts.map(p => p.total), [13, 11, 14.5, 16]); assert.strictEqual(r.total, 54.5); assert.strictEqual(r.band, 'high'); });
t('published example 2: EuroIntervention 2009 Fig 1 = 48.5', () => {
  const r = sc([L(['5'], {bif: 'A', calc: true}), L(['6'], {bif: 'A', ang: true, calc: true}),
    L(['11*'], {age: true, blunt: true, sb: 'small', nonvis: 0, calc: true}), L(['1*'], {age: true, blunt: true, sb: 'small', nonvis: 2, calc: true})]);
  assert.deepStrictEqual(r.parts.map(p => p.total), [13, 11, 12.5, 12]); assert.strictEqual(r.total, 48.5); });
t('every published segment weight', () => {
  const R = {1:1,2:1,3:1,4:1,16:.5,'16a':.5,'16b':.5,'16c':.5,5:5,6:3.5,7:2.5,8:1,9:1,'9a':1,10:.5,'10a':.5,11:1.5,12:1,'12a':1,'12b':1,13:.5,14:.5,'14a':.5,'14b':.5,15:null};
  const Lf = {1:0,2:0,3:0,4:null,16:null,'16a':null,'16b':null,'16c':null,5:6,6:3.5,7:2.5,8:1,9:1,'9a':1,10:.5,'10a':.5,11:2.5,12:1,'12a':1,'12b':1,13:1.5,14:1,'14a':1,'14b':1,15:1};
  for (const s of SYN.ORDER) { assert.strictEqual(SYN.weight(s, 'right'), R[s], s); assert.strictEqual(SYN.weight(s, 'left'), Lf[s], s); }
  assert.strictEqual(SYN.ORDER.length, 25); });
t('multi-segment lesion, bifurcation D, trifurcation, diffuse', () => {
  assert.strictEqual(sc([L(['5', '6'], {bif: 'D'})]).total, 10 + 7 + 2);
  assert.strictEqual(sc([L(['5', '6'], {bif: 'D', tri: 3, ang: true})]).total, 17 + 5);   // trifurcation replaces bifurcation
  assert.strictEqual(sc([L(['6'])], 'right', ['7', '8']).total, 9);
  assert.strictEqual(sc([L(['6'])], 'left', ['4']).total, 7); });                          // segment absent in left dominance
t('occlusion: bifurcation skipped unless a side branch >=1.5 mm', () => {
  for (const [sb, x] of [['none', 0], ['small', 1], ['both', 1 + 2], ['large', 2]]) assert.strictEqual(sc([L(['7*'], {sb, nonvis: 0, bif: 'D'})]).total, 12.5 + x, sb); });
t('aorto-ostial only where allowed', () => { assert.strictEqual(sc([L(['7'], {ostial: true})]).total, 5); assert.strictEqual(sc([L(['1'], {ostial: true})]).total, 3); assert.strictEqual(sc([L(['6'], {ostial: true, noLM: true})]).total, 8); });
t('bands at the cut-offs', () => assert.deepStrictEqual([0, 22, 22.5, 23, 32, 32.5, 33].map(SYN.band), ['low','low','intermediate','intermediate','intermediate','intermediate','high']));
t('unanswered or AI-uncertain items block confirmation', () => {
  assert(SYN.problems(L([]), 'right').length); assert(SYN.problems(L(['7*'], {sb: null}), 'right').length >= 2);
  assert(SYN.problems(L(['7'], {unknown: ['calcification']}), 'right').length); assert.deepStrictEqual(SYN.problems(L(['7']), 'right'), []);
  assert(SYN.problems(L(['4']), 'left').length); });
t('disease pattern and FFR', () => {
  let p = SYN.pattern({lesions: [L(['6']), L(['1']), L(['11'], {pct: '50-69'})]}); assert.deepStrictEqual([p.sure.n, p.max.n, p.unknown, p.sure.prox], [2, 3, 1, true]);
  p = SYN.pattern({lesions: [L(['6'], {phys: 'neg'}), L(['5'], {pct: '50-69'})]}); assert.deepStrictEqual([p.sure.n, p.sure.lm], [0, true]); });

const P = o => ({pres: 'ccs', ef: 55, dm: 'none', sts: 1.5, gdmt: 'fail', pciFull: 'yes', ...o});
const A = o => { const x = {score: 18, lm: false, prox: false, n: 3, confirmed: true, unknownLesions: 0, ...o}; x.band = SYN.band(x.score); return x; };
const go = (p, a) => GL.assess(P(p), A(a)), has = (r, i) => r.statements.some(s => s.id === i);
t('left main: low / intermediate / high SYNTAX', () => {
  let r = go({}, {lm: true, n: 1}); assert.strictEqual(r.lead, 'cabg'); assert.strictEqual(r.pos.pci.cls, 'I'); assert(!r.provisional);
  r = go({}, {lm: true, n: 1, score: 28}); assert.strictEqual(r.pos.pci.cls, 'IIa');
  r = go({}, {lm: true, n: 1, score: 40}); assert.strictEqual(r.pos.pci.cls, '—'); assert(!has(r, 'lmPCIlow') && !has(r, 'lmPCIint')); });
t('left main, high surgical risk: PCI IIb, no low-risk CABG statement', () => {
  const r = go({sts: 11}, {lm: true, n: 2, score: 36}); assert.strictEqual(r.lead, 'pci'); assert.strictEqual(r.pos.pci.cls, 'IIb'); assert(!has(r, 'lmCABG2')); });
t('diabetes with multivessel disease: CABG over PCI, even with low SYNTAX', () => {
  let r = go({dm: 'oral'}, {n: 2}); assert.strictEqual(r.lead, 'cabg'); assert.strictEqual(r.pos.pci.cls, '—'); assert(has(r, 'dmCABG'));
  r = go({dm: 'insulin', surgeon: 'inoperable'}, {n: 3}); assert.strictEqual(r.lead, 'pci'); assert.strictEqual(r.pos.pci.cls, 'IIa'); assert.match(r.pos.cabg.txt, /inoperable/); });
t('three-vessel, no diabetes: both Class I, or CABG when complex or PCI incomplete', () => {
  assert.strictEqual(go({}, {}).lead, 'team'); assert.strictEqual(go({}, {score: 35}).lead, 'cabg'); assert.strictEqual(go({pciFull: 'no'}, {}).lead, 'cabg'); });
t('one or two vessels', () => {
  assert.strictEqual(go({}, {n: 1, prox: true}).lead, 'team'); assert.strictEqual(go({pciFull: 'no'}, {n: 1, prox: true}).lead, 'cabg');
  assert.strictEqual(go({}, {n: 1}).lead, 'pci'); assert.strictEqual(go({gdmt: 'opt'}, {n: 1}).lead, 'medical'); assert.strictEqual(go({pciFull: 'no'}, {n: 1}).pos.cabg.cls, 'IIb'); });
t('LVEF <=35%', () => { let r = go({ef: 30}, {}); assert.strictEqual(r.lead, 'cabg'); assert(has(r, 'lvCABG') && has(r, 'lvTeam') && !has(r, 'r3V') && !has(r, 'v3PCI')); assert(!has(r, 'lvPCI'));
  r = go({ef: 30, sts: 10}, {}); assert.strictEqual(r.pos.pci.cls, 'IIb'); assert(has(r, 'lvPCI')); });
t('ACS and shock', () => { assert(has(go({pres: 'stemi'}, {}), 'stComp')); assert(has(go({pres: 'nste'}, {}), 'nsComp')); const r = go({pres: 'shock'}, {}); assert(has(r, 'shIRA') && !has(r, 'stComp')); assert.match(r.headline, /Do not wait/); });
t('no important lesion: medical', () => assert.strictEqual(go({}, {n: 0, score: 0}).lead, 'medical'));
t('missing data makes the result provisional', () => { for (const k of ['ef', 'dm', 'pres', 'sts', 'gdmt', 'pciFull']) assert(go({[k]: ''}, {lm: true}).provisional, k); assert(go({}, {confirmed: false}).provisional); });
t('creatinine clearance', () => { assert.strictEqual(GL.crcl({age: 70, weight: 80, creat: 100, sex: 'M'}), 69); assert.strictEqual(GL.crcl({age: 70, weight: 80, creat: '', sex: 'M'}), null); });
t('every combination gives an answer, a class for every quoted statement, and never recommends CABG for the inoperable', () => {
  let k = 0;
  for (const pres of ['ccs','nste','stemi','shock']) for (const ef of [25, 60]) for (const dm of ['none','insulin']) for (const surgeon of ['','low','intermediate','high','inoperable']) for (const gdmt of ['fail','opt','none']) for (const pciFull of ['yes','no','']) for (const lm of [true, false]) for (const prox of [true, false]) for (const nn of [0,1,2,3]) for (const score of [12, 27, 40]) {
    if (prox && !nn) continue;
    const r = go({pres, ef, dm, surgeon, gdmt, pciFull}, {lm, prox, n: nn, score}); k++;
    assert(r.headline && r.lead); for (const s of r.statements) assert(/^(I|IIa|IIb|III)$/.test(s.cls) && /^[ABC]$/.test(s.lvl));
    if (nn || lm) for (const o of ['cabg','pci','med']) assert(r.pos[o] && r.pos[o].txt, JSON.stringify([pres, ef, dm, surgeon, lm, prox, nn, score, o]));
    if (surgeon === 'inoperable' && pres !== 'shock' && pres !== 'stemi') assert(r.lead !== 'cabg' && (!r.pos.cabg || r.pos.cabg.cls === '—'));
    if (r.lead === 'pci' && pres === 'ccs') assert.notStrictEqual(r.pos.pci.cls, '—');
    if (r.lead === 'cabg') assert.notStrictEqual(r.pos.cabg.cls, '—'); }
  console.log('    ' + k + ' combinations'); });
t('discussion points match the patient and never touch the ESC result', () => {
  const m = (p, a) => GL.mdt(P(p), A({lad: true, ...a})), T = (p, a) => m(p, a).map(x => x.title), txt = (p, a) => JSON.stringify(m(p, a));
  assert.deepStrictEqual(T({pres: 'shock'}, {}), ['Cardiogenic shock']); assert.deepStrictEqual(m({}, {n: 0, lm: false}), []);
  assert(T({dm: 'oral'}, {n: 2}).includes('Diabetes')); assert(!T({dm: 'none'}, {n: 2}).includes('Diabetes'));
  assert.match(txt({priorCabg: true}, {}), /Establish first/); assert.match(txt({priorCabg: true, lima: 'yes'}, {}), /generally preferred to repeat surgery/); assert.match(txt({priorCabg: true, lima: 'no'}, {}), /Class IIa, B/);
  assert(!/heart pump routinely|Hybrid/.test(txt({surgeon: 'inoperable'}, {n: 1, lm: false, complexPci: false}))); assert(!T({surgeon: 'inoperable'}, {n: 3}).some(x => /Hybrid|surgery is chosen/.test(x)));
  assert(T({surgeon: 'inoperable', pciFull: 'no'}, {}).includes('Neither procedure may suit')); assert(T({age: 80}, {}).includes('Older or frail patient')); assert(T({tavi: true}, {}).includes('TAVI planned')); assert.match(txt({txp: true}, {lm: true}), /exception/); assert(!/exception/.test(txt({txp: true}, {lm: false})));
  assert(!/planned LIMA/.test(txt({pres: 'stemi'}, {lad: false, prox: false}))); assert.match(txt({pres: 'stemi'}, {}), /planned LIMA/);
  for (const extra of [{tavi: true}, {txp: true}, {lima: 'no'}]) assert.deepStrictEqual(go(extra, {}), go({}, {})); });
console.log(n + ' tests passed');
