/* Automatic reading of still frames. Pure functions: network outputs in, draft lesions out. No page access.
   Networks: DxAssist angiography v0.3.0 (MIT licence, Hugging Face Fmalejki/dxassist-angiography), trained on ARCADE.
   Settings below were tuned on Philips studies of the CardioSyntax set (CC BY 4.0, MesserMMP/coronary-angiography-syntax)
   and tested on its Siemens studies. See tests/heart-team/VALIDATION.md. */
const AUTO = (() => {
  const N = 512, CLS = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '9a', '10', '10a', '11', '12', '12a', '13', '14', '14a', '15', '16', '16a', '16b', '16c', '12b', '14b'];
  const RIGHT = new Set(['1', '2', '3', '4', '16', '16a', '16b', '16c']);
  // calibration published with the model: highest probability in a region -> chance that the region is a labelled stenosis
  const CX = [.8141266, .979282, .9803777, .9873058, .9879333, .9898177, .9903218, .9952379, .9955631, .996856, .9969613, .9981769, .9981845, .9996315, .9996355, .9997579, .9997587, .9999051, .9999064, .999984, .9999841, .9999963, .9999965, .9999994],
    CY = [0, 0, .125, .125, .25, .25, .36364, .36364, .44444, .44444, .5, .5, .58621, .58621, .61111, .61111, .85714, .85714, .94805, .94805, .95238, .95238, .98, .98];
  const calib = p => { if (p <= CX[0]) return 0; for (let i = 1; i < CX.length; i++) if (p <= CX[i]) return CY[i - 1] + (CY[i] - CY[i - 1]) * (p - CX[i - 1]) / (CX[i] - CX[i - 1]); return .98; };
  // probabilities are kept as 36 x -log10(1-p) in one byte, so the top end keeps its resolution
  const enc = p => Math.min(252, Math.round(-Math.log10(Math.max(1 - p, 1e-7)) * 36)), dec = b => 1 - 10 ** (-b / 36);

  /* one frame: seg = class per pixel, st = encoded stenosis probability per pixel */
  function frame(seg, st) {
    const area = new Float64Array(26); for (let i = 0; i < seg.length; i++) area[seg[i]]++;
    let L = 0, R = 0; for (let k = 1; k < 26; k++) RIGHT.has(CLS[k]) ? R += area[k] : L += area[k];
    const side = L + R < 1500 ? '' : R > L ? 'R' : 'L', ok = k => k && (RIGHT.has(CLS[k]) === (side === 'R')), seen = {};
    if (side) for (let k = 1; k < 26; k++) if (ok(k) && area[k] >= 120) seen[CLS[k]] = area[k];
    const lab = new Uint8Array(seg.length), T = enc(.65), regions = [], q = new Int32Array(seg.length);
    if (side) for (let s = 0; s < seg.length; s++) if (st[s] >= T && !lab[s]) {
      let h = 0, t = 0, max = 0, x0 = N, x1 = 0, y0 = N, y1 = 0; q[t++] = s; lab[s] = 1;
      while (h < t) { const i = q[h++], x = i % N, y = i / N | 0; if (st[i] > max) max = st[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < seg.length && st[j] >= T && !lab[j]) { lab[j] = 1; q[t++] = j; } }
      if (t < 60) continue;
      const vote = new Float64Array(26); let tot = 0; for (let n = 0; n < t; n++) if (ok(seg[q[n]])) { vote[seg[q[n]]]++; tot++; }
      if (tot < t * .15) { const m = 14; for (let y = Math.max(0, y0 - m); y <= Math.min(N - 1, y1 + m); y++) for (let x = Math.max(0, x0 - m); x <= Math.min(N - 1, x1 + m); x++) { const k = seg[y * N + x]; if (ok(k)) { vote[k]++; tot++; } } }
      if (tot < 20) continue;                                  // not on a labelled vessel
      const segs = [...vote.keys()].filter(k => vote[k] >= .3 * tot).sort((a, b) => vote[b] - vote[a]).map(k => CLS[k]); if (!segs.length) continue;
      regions.push({segs, conf: calib(dec(max)), area: t, box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1]});
    }
    return {side, seen, regions, area: L + R};
  }
  const P = {thr: .5, w: .5};
  /* whole study: frames = results of frame(). prior(seg) = learned adjustment from this operator's confirmations (1 = none) */
  function study(frames, prior = () => 1, p = P) {
    const by = {}, pair = {};
    frames.forEach((f, i) => f.regions.forEach(r => { r.segs.forEach((s, k) => { const o = by[s] = by[s] || {seg: s, hits: [], }; const c = r.conf * (k ? .7 : 1), h = o.hits.find(h => h.frame === i); if (!h) o.hits.push({frame: i, conf: c, box: r.box}); else if (c > h.conf) Object.assign(h, {conf: c, box: r.box}); }); if (r.segs.length > 1) pair[r.segs.slice(0, 2).sort().join()] = 1; }));
    const cand = Object.values(by).map(o => { const seenIn = frames.filter(f => f.seen[o.seg] || f.regions.some(r => r.segs.includes(o.seg))).length; const miss = 1 - o.hits.reduce((a, h) => a * (1 - h.conf), 1), rate = o.hits.reduce((a, h) => a + h.conf, 0) / Math.max(1, seenIn); let c = miss * (1 - p.w) + rate * p.w; const od = c / (1 - Math.min(c, .995)) * prior(o.seg); return {...o, seenIn, conf: od / (1 + od)}; });
    const keep = cand.filter(c => c.conf >= p.thr), lesions = [];
    for (const c of keep.sort((a, b) => b.conf - a.conf)) { const m = lesions.find(l => l.segs.some(s => pair[[s, c.seg].sort().join()])); if (m) { m.segs.push(c.seg); m.hits.push(...c.hits.filter(h => !m.hits.some(x => x.frame === h.frame))); } else lesions.push({segs: [c.seg], conf: c.conf, hits: [...c.hits], seenIn: c.seenIn}); }
    const less = cand.filter(c => c.conf < p.thr && c.conf >= p.thr * .5).sort((a, b) => b.conf - a.conf);
    const Rf = frames.filter(f => f.side === 'R'), Lf = frames.filter(f => f.side === 'L'), sum = (fs, ks) => fs.reduce((a, f) => a + ks.reduce((b, k) => b + (f.seen[k] || 0), 0), 0) / Math.max(1, fs.length);
    return {lesions, less, nR: Rf.length, nL: Lf.length, distalR: sum(Rf, ['4', '16', '16a', '16b', '16c']), pdaL: sum(Lf, ['15'])};
  }
  /* view: ridge regression from pooled network features to C-arm angles. W is filled in by tools/heart_team_model.py */
  const VIEW = typeof AUTO_VIEW === 'undefined' ? null : AUTO_VIEW;
  function angles(feat, V = VIEW) { if (!V) return null; const o = [V.b[0], V.b[1]]; for (let i = 0; i < feat.length; i++) { const z = (feat[i] - V.mu[i]) / V.sd[i]; o[0] += z * V.w0[i]; o[1] += z * V.w1[i]; } return o; }
  const viewName = (a, side) => { const l = a[0] > 15 ? 'LAO' : a[0] < -15 ? 'RAO' : '', c = a[1] > 12 ? 'cranial' : a[1] < -12 ? 'caudal' : ''; if (side === 'L' && l === 'LAO' && c === 'caudal') return 'LAO caudal (spider)'; return [l || (c ? 'AP' : 'AP (PA)'), c].filter(Boolean).join(' '); };
  return {N, CLS, RIGHT, P, enc, dec, calib, frame, study, angles, viewName};
})();
if (typeof module !== 'undefined') module.exports = AUTO;
