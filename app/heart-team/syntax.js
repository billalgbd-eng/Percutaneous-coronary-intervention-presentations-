/* Anatomical SYNTAX score. Pure functions, no page access.
   Source: Sianos G et al. EuroIntervention 2005;1:219-227 (Tables 1-3, definitions p225).
   Weights cross-checked against PMC10692266 Table 1. Tested against the published worked examples (tests/heart-team/unit.js). */
const SYN = (() => {
  // id: [name, weight in right dominance, weight in left dominance]; null = segment does not exist in that dominance
  const SEG = {
    1: ['RCA proximal', 1, 0], 2: ['RCA mid', 1, 0], 3: ['RCA distal', 1, 0], 4: ['Posterior descending (RCA)', 1, null],
    16: ['Posterolateral from RCA', .5, null], '16a': ['Posterolateral a (RCA)', .5, null], '16b': ['Posterolateral b (RCA)', .5, null], '16c': ['Posterolateral c (RCA)', .5, null],
    5: ['Left main', 5, 6], 6: ['LAD proximal', 3.5, 3.5], 7: ['LAD mid', 2.5, 2.5], 8: ['LAD apical', 1, 1],
    9: ['First diagonal', 1, 1], '9a': ['First diagonal a', 1, 1], 10: ['Second diagonal', .5, .5], '10a': ['Second diagonal a', .5, .5],
    11: ['Circumflex proximal', 1.5, 2.5], 12: ['Intermediate', 1, 1], '12a': ['Obtuse marginal a', 1, 1], '12b': ['Obtuse marginal b', 1, 1],
    13: ['Circumflex distal', .5, 1.5], 14: ['Left posterolateral', .5, 1], '14a': ['Left posterolateral a', .5, 1], '14b': ['Left posterolateral b', .5, 1],
    15: ['Posterior descending (LCx)', null, 1]};
  const ORDER = ['5','6','7','8','9','9a','10','10a','11','12','12a','12b','13','14','14a','14b','15','1','2','3','4','16','16a','16b','16c'];
  const TERR = {LM: ['5'], LAD: ['6','7','8','9','9a','10','10a'], LCx: ['11','12','12a','12b','13','14','14a','14b','15'], RCA: ['1','2','3','4','16','16a','16b','16c']};
  const BIF_J = [['5','6','11'],['6','7','9'],['7','8','10'],['11','13','12a'],['13','14','14a'],['3','4','16'],['13','14','15']];
  const TRI_J = [['3','4','16','16a'],['5','6','11','12'],['11','12a','12b','13'],['6','7','9','9a'],['7','8','10','10a']];
  const MEDINA = {A: '1,0,0', B: '0,1,0', C: '1,1,0', D: '1,1,1', E: '0,0,1', F: '1,0,1', G: '0,1,1'};
  const weight = (s, dom) => SEG[s] ? SEG[s][dom === 'left' ? 2 : 1] : null;
  const segsFor = dom => ORDER.filter(s => weight(s, dom) !== null);
  const terr = s => Object.keys(TERR).find(t => TERR[t].includes(String(s)));
  const isTO = l => l.segs.some(s => s.to);
  const sideOK = l => !isTO(l) || l.sb === 'both' || l.sb === 'large';     // an occlusion has a scorable bifurcation only if a side branch >=1.5 mm is involved
  const touches = (l, js) => js.some(j => j.some(s => l.segs.some(x => x.id === s)));
  const ostialOK = l => l.segs.some(s => ['1','5'].includes(s.id) || (l.noLM && ['6','11'].includes(s.id)));

  function lesion(l, dom) {
    const rows = [], add = (t, p) => rows.push([t, p]);
    for (const s of l.segs) { const w = weight(s.id, dom); if (w === null) continue; add(`Segment ${s.id} (${SEG[s.id][0]}): ${w} × ${s.to ? 5 : 2}`, w * (s.to ? 5 : 2)); }
    if (isTO(l)) {
      if (l.age) add('Occlusion older than 3 months or age unknown', 1);
      if (l.blunt) add('Blunt stump', 1);
      if (l.bridging) add('Bridging collaterals', 1);
      const n = Math.max(0, Math.floor(+l.nonvis || 0)); if (n) add(`Segments not visualised beyond the occlusion: ${n}`, n);
      if (l.sb === 'small') add('Side branch <1.5 mm at the occlusion', 1);
      if (l.sb === 'both') add('Side branches both <1.5 mm and ≥1.5 mm', 1);
    }
    if (sideOK(l)) {
      if (+l.tri) add(`Trifurcation, ${l.tri} diseased segment${+l.tri > 1 ? 's' : ''}`, 2 + +l.tri);
      else if (l.bif) { add(`Bifurcation type ${l.bif} (Medina ${MEDINA[l.bif]})`, 'ABC'.includes(l.bif) ? 1 : 2); if (l.ang) add('Bifurcation angle <70°', 1); }
    }
    if (l.ostial && ostialOK(l)) add('Aorto-ostial', 1);
    if (l.tort) add('Severe tortuosity', 2);
    if (l.len) add('Length >20 mm', 1);
    if (l.calc) add('Heavy calcification', 2);
    if (l.thr) add('Thrombus', 1);
    return {rows, total: rows.reduce((a, r) => a + r[1], 0)};
  }
  function score(c) {               // {dom, lesions, diffuse:[segment ids]}
    const parts = c.lesions.map(l => lesion(l, c.dom)), diffuse = (c.diffuse || []).filter(s => weight(s, c.dom) !== null).length;
    const total = parts.reduce((a, p) => a + p.total, 0) + diffuse;
    return {parts, diffuse, total, band: band(total)};
  }
  const band = t => t <= 22 ? 'low' : t < 33 ? 'intermediate' : 'high';     // published tertiles: 0-22, 23-32, >=33. Halves above 22 and below 33 are intermediate
  function problems(l, dom) {       // what stops this lesion being confirmed
    const p = [];
    if (!l.segs.length) p.push('Choose at least one segment.');
    l.segs.forEach(s => { if (weight(s.id, dom) === null) p.push(`Segment ${s.id} does not exist in ${dom} dominance.`); });
    if (!l.pct) p.push('Choose the stenosis grade.');
    if (l.pct === '100' && !isTO(l)) p.push('Mark which segment is occluded.');
    if (l.pct && l.pct !== '100' && isTO(l)) p.push('A segment is marked occluded but the grade is below 100%.');
    if (isTO(l) && l.sb == null) p.push('Answer the side-branch question for the occlusion.');
    if (isTO(l) && (l.nonvis === '' || l.nonvis == null)) p.push('Enter how many segments are not visualised beyond the occlusion (0 if none).');
    if (l.bif && sideOK(l) && !+l.tri && !touches(l, BIF_J)) p.push('These segments are not at a junction where SYNTAX scores bifurcations.');
    if (+l.tri && sideOK(l) && !touches(l, TRI_J)) p.push('These segments are not at a junction where SYNTAX scores trifurcations.');
    if (l.ostial && !ostialOK(l)) p.push('Aorto-ostial applies only to segments 1 and 5 (or 6 and 11 when there is no left main).');
    (l.unknown || []).forEach(u => p.push(`The AI could not tell: ${u}. Decide it yourself.`));
    return p;
  }
  // Is the lesion haemodynamically important? ESC 2024: FFR <=0.80 / iFR <=0.89 / QFR <=0.80; only >90% predicts this reliably by eye.
  function significance(l) {
    if (l.phys === 'neg') return 'no';
    if (l.phys === 'pos' || isTO(l)) return 'yes';
    if (l.segs.some(s => s.id === '5')) return 'yes';                      // left main >=50%
    return l.pct === '50-69' ? 'unknown' : 'yes';
  }
  function pattern(c) {             // disease pattern used by the guideline tables; the operator can override it
    const hit = f => new Set(c.lesions.filter(l => f(significance(l))).flatMap(l => l.segs.map(s => s.id)));
    const sum = set => { const t = new Set([...set].map(terr)); return {lm: t.has('LM'), prox: set.has('6'), n: ['LAD','LCx','RCA'].filter(v => t.has(v)).length, v: ['LAD','LCx','RCA'].filter(v => t.has(v))}; };
    return {sure: sum(hit(x => x === 'yes')), max: sum(hit(x => x !== 'no')), unknown: c.lesions.filter(l => significance(l) === 'unknown').length};
  }
  const blank = () => ({segs: [], pct: '', phys: 'nt', age: true, blunt: false, bridging: false, nonvis: '', sb: null, tri: 0, bif: '', ang: false, ostial: false, noLM: false, tort: false, len: false, calc: false, thr: false, note: '', unknown: [], source: 'manual', confirmed: false});
  return {SEG, ORDER, TERR, MEDINA, weight, segsFor, terr, isTO, sideOK, ostialOK, lesion, score, band, problems, significance, pattern, blank};
})();
if (typeof module !== 'undefined') module.exports = SYN;
