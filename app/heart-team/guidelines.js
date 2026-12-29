/* Guideline statements, trial evidence and the rules that select them. Pure functions, no page access.
   CCS statements: transcribed from Recommendation Tables 17, 22 and 23 of the 2024 ESC CCS guideline (Vrints C et al. Eur Heart J 2024;45:3415-3537).
   ACS statements: 2023 ESC ACS guideline (Byrne RA et al. Eur Heart J 2023;44:3720-3826), wording checked in indexed guideline text and PMC11012418, not the full PDF.
   Reviewed 23 Dec 2026. Update REVIEWED whenever any entry changes. */
const GL = (() => {
  const REVIEWED = '23 December 2026';
  const CCS = '2024 ESC CCS', ACS = '2023 ESC ACS';
  const S = {   // id: [option it bears on, class, level, source, statement]
    team: ['process','I','C',CCS+', Table 22','For complex clinical cases, in particular when CABG and PCI hold the same level of recommendation, a Heart Team discussion is recommended to select the most appropriate treatment.'],
    plain: ['process','I','C',CCS+', Table 22','It is recommended to communicate the proposal of the Heart Team in a balanced way using language that the patient can understand.'],
    prefs: ['process','I','C',CCS+', Table 22','It is recommended that the decision be patient-centred, considering patient preferences, health literacy, cultural circumstances, and social support.'],
    syn: ['process','I','B',CCS+', Table 22','In patients with multivessel obstructive CAD, calculation of the SYNTAX score is recommended to assess the anatomical complexity of disease.'],
    sts: ['process','I','B',CCS+', Table 22','Calculation of the STS score is recommended to estimate in-hospital morbidity and 30-day mortality after CABG.'],
    ffr: ['process','I','A',CCS+', Table 22','Intracoronary pressure measurement (FFR or iFR) or computation (QFR) is recommended to guide lesion selection for intervention in patients with multivessel disease.'],
    img: ['pci','I','A',CCS+', Table 22','Intracoronary imaging guidance by IVUS or OCT is recommended when performing PCI on anatomically complex lesions, in particular left main stem, true bifurcations, and long lesions.'],
    rLM: ['revasc','I','A',CCS+', Table 22','LVEF >35%: myocardial revascularization is recommended, in addition to guideline-directed medical therapy, for functionally significant left main stem stenosis to improve survival.'],
    r3V: ['revasc','I','A',CCS+', Table 22','LVEF >35%: myocardial revascularization is recommended, in addition to guideline-directed medical therapy, for functionally significant three-vessel disease to improve long-term survival and to reduce cardiovascular mortality and spontaneous MI.'],
    rPL: ['revasc','I','B',CCS+', Table 22','LVEF >35%: myocardial revascularization is recommended, in addition to guideline-directed medical therapy, for functionally significant single- or two-vessel disease involving the proximal LAD, to reduce cardiovascular mortality and spontaneous MI.'],
    rSx: ['revasc','I','A',CCS+', Table 22','With persistent angina or anginal equivalent despite guideline-directed medical treatment, revascularization of functionally significant obstructive CAD is recommended to improve symptoms.'],
    lvTeam: ['process','I','C',CCS+', Table 22','LVEF ≤35%: it is recommended to choose between revascularization or medical therapy alone after careful evaluation, preferably by the Heart Team, of coronary anatomy, correlation between CAD and LV dysfunction, comorbidities, life expectancy, individual risk-to-benefit ratio, and patient perspectives.'],
    lvCABG: ['cabg','I','B',CCS+', Table 22','In surgically eligible CCS patients with multivessel CAD and LVEF ≤35%, CABG is recommended over medical therapy alone to improve long-term survival.'],
    lvPCI: ['pci','IIb','B',CCS+', Table 22','In selected CCS patients with functionally significant MVD and LVEF ≤35% who are at high surgical risk or not operable, PCI may be considered as an alternative to CABG.'],
    lmCABG1: ['cabg','I','A',CCS+', Table 23','Low surgical risk, significant left main stenosis: CABG is recommended over medical therapy alone to improve survival.'],
    lmCABG2: ['cabg','I','A',CCS+', Table 23','Low surgical risk, significant left main stenosis: CABG is recommended as the overall preferred revascularization mode over PCI, given the lower risk of spontaneous myocardial infarction and repeat revascularization.'],
    lmPCIlow: ['pci','I','A',CCS+', Table 23','Left main stenosis of low complexity (SYNTAX ≤22), in whom PCI can provide equivalent completeness of revascularization to CABG: PCI is recommended as an alternative to CABG, given its lower invasiveness and non-inferior survival.'],
    lmPCIint: ['pci','IIa','A',CCS+', Table 23','Left main stenosis of intermediate complexity (SYNTAX 23–32), in whom PCI can provide equivalent completeness of revascularization to CABG: PCI should be considered, given its lower invasiveness and non-inferior survival.'],
    lmMV: ['cabg','I','A',CCS+', Table 23','Left main with multivessel disease, low surgical risk, suitable anatomy: CABG is recommended over medical therapy alone to improve survival.'],
    lmMVpci: ['pci','IIb','B',CCS+', Table 23','Left main with multivessel disease, high surgical risk: PCI may be considered over medical therapy alone.'],
    dmCABG: ['cabg','I','A',CCS+', Table 23','Significant multivessel disease and diabetes, insufficient response to guideline-directed medical therapy: CABG is recommended over medical therapy alone and over PCI to improve symptoms and outcomes.'],
    dmPCI: ['pci','IIa','B',CCS+', Table 23','Multivessel disease and diabetes, very high surgical risk: PCI should be considered over medical therapy alone to reduce symptoms and adverse outcomes.'],
    v3CABG: ['cabg','I','A',CCS+', Table 23','Significant three-vessel disease, preserved LVEF, no diabetes, insufficient response to guideline-directed medical therapy: CABG is recommended over medical therapy alone to improve symptoms, survival, and other outcomes.'],
    v3PCI: ['pci','I','A',CCS+', Table 23','Three-vessel disease of low-to-intermediate anatomic complexity, preserved LVEF, no diabetes, insufficient response to medical therapy, in whom PCI can provide similar completeness of revascularization to CABG: PCI is recommended, given its lower invasiveness and generally non-inferior survival.'],
    plCABG: ['cabg','I','A',CCS+', Table 23','Single- or double-vessel disease involving the proximal LAD, insufficient response to medical therapy: CABG or PCI is recommended over medical therapy alone to improve symptoms and outcomes.'],
    plPCI: ['pci','I','A',CCS+', Table 23','Single- or double-vessel disease involving the proximal LAD, insufficient response to medical therapy: CABG or PCI is recommended over medical therapy alone to improve symptoms and outcomes.'],
    plHard: ['cabg','I','B',CCS+', Table 23','Complex single- or double-vessel disease involving the proximal LAD, less amenable to PCI, insufficient response to medical therapy: CABG is recommended to improve symptoms and reduce revascularization rates.'],
    npPCI: ['pci','I','B',CCS+', Table 23','Symptomatic single- or double-vessel disease not involving the proximal LAD, insufficient response to medical therapy: PCI is recommended to improve symptoms.'],
    npCABG: ['cabg','IIb','C',CCS+', Table 23','Symptomatic single- or double-vessel disease not involving the proximal LAD, insufficient response to medical therapy, not amenable to PCI: CABG may be considered to improve symptoms.'],
    dapt: ['pci','I','A',CCS+', Table 17','After PCI-stenting with no indication for oral anticoagulation: aspirin 75–100 mg plus clopidogrel 75 mg daily for up to 6 months is the default antithrombotic strategy.'],
    hbr: ['pci','I','A',CCS+', Table 17','High bleeding risk but not high ischaemic risk: it is recommended to discontinue DAPT 1–3 months after PCI and continue single antiplatelet therapy.'],
    acsBase: ['process','I','B',ACS+', multivessel disease','It is recommended to base the revascularization strategy (IRA PCI, multivessel PCI/CABG) on the patient’s clinical status and comorbidities, as well as their disease complexity.'],
    stComp: ['pci','I','A',ACS+', multivessel disease','Haemodynamically stable STEMI undergoing primary PCI: complete revascularization is recommended either during the index PCI or within 45 days.'],
    stAng: ['pci','I','B',ACS+', multivessel disease','STEMI: it is recommended that PCI of the non-infarct-related artery is based on angiographic severity.'],
    nsComp: ['pci','IIa','C',ACS+', multivessel disease','NSTE-ACS with multivessel disease: complete revascularization should be considered, preferably during the index procedure.'],
    shIRA: ['pci','I','B',ACS+', multivessel disease','Multivessel disease presenting in cardiogenic shock: infarct-related-artery-only PCI during the index procedure is recommended.'],
    shStage: ['pci','IIa','C',ACS+', multivessel disease','Cardiogenic shock: staged PCI of the non-infarct-related artery should be considered.'],
    shCABG: ['cabg','I','B',ACS+', cardiogenic shock','Emergency CABG is recommended for ACS-related cardiogenic shock if PCI of the infarct-related artery is not feasible or unsuccessful.']};

  const T = {   // trials. Figures as quoted in the 2024 ESC guideline text (section 4.4) unless stated
    lmIPD: ['Left main: patient-level meta-analysis of 4 trials (n=4394)','Sabatine MS et al. Lancet 2021;398:2247-57','5-year death 11.2% PCI vs 10.2% CABG (HR 1.10, 0.91–1.32). Spontaneous MI 6.2% vs 2.6% (HR 2.35, 1.71–3.23). Stroke in the first year 0.6% vs 1.6% (HR 0.37, 0.19–0.69).'],
    excel: ['EXCEL, left main, SYNTAX ≤32 (n=1905)','Stone GW et al. N Engl J Med 2019;381:1820-30','5-year death, stroke or MI 22.0% PCI vs 19.2% CABG (OR 1.19, 0.95–1.50).'],
    noble: ['NOBLE, left main (n=1201)','Holm NR et al. Lancet 2020;395:191-9','Death, non-procedural MI, repeat revascularization or stroke 28% PCI vs 19% CABG (HR 1.58, 1.24–2.01).'],
    syntaxes: ['SYNTAXES, 10-year follow-up of SYNTAX (n=1800)','Thuijs DJFM et al. Lancet 2019;394:1325-34','Similar 10-year death overall. With SYNTAX ≥33, mortality was higher after PCI (HR 1.41, 1.05–1.89).'],
    freedom: ['FREEDOM, diabetes and multivessel disease (n=1900)','Farkouh ME et al. J Am Coll Cardiol 2019;73:629-38 (follow-on)','Long-term death in the whole cohort 24.3% PCI vs 18.3% CABG (P=.01). First-generation stents, and only about half the patients had extended follow-up.'],
    dmPool: ['Pooled trials, diabetes and multivessel disease','Head SJ et al. Lancet 2018;391:939-48','5-year death 15.7% PCI vs 10.7% CABG (HR 1.44, 1.20–1.77 as quoted by ESC).'],
    fame3: ['FAME 3, three-vessel disease without left main (n=1500)','Fearon WF et al. Lancet 2025, 5-year results; published after the 2024 guideline','5-year death, stroke or MI 16.0% FFR-guided PCI vs 14.1% CABG (HR 1.16, 0.89–1.52). MI 8.2% vs 5.3%. The original 1-year non-inferiority test was not met.'],
    stich: ['STICH, LVEF ≤35%, CABG vs medical therapy (n=1212)','Velazquez EJ et al. N Engl J Med 2016;374:1511-20','Death at 9.8 years 58.9% CABG vs 66.1% medical therapy (HR 0.84, 0.73–0.97). Not significant at 4 years.'],
    revived: ['REVIVED-BCIS2, LVEF ≤35%, PCI vs medical therapy (n=700)','Perera D et al. N Engl J Med 2022;387:1351-60','Death or heart-failure admission not reduced by PCI at 3.4 years (HR 0.99, 0.78–1.27).'],
    ischemia: ['ISCHEMIA and ISCHEMIA-EXTEND, stable disease, no left main','Maron DJ et al. N Engl J Med 2020;382:1395-407; Hochman JS et al. Circulation 2023;147:8-19','No significant difference in the primary endpoint to 5 years. At 7 years cardiovascular death was 2.2% lower with an invasive start (HR 0.78, 0.63–0.96), all-cause death was not different.'],
    renovate: ['RENOVATE-COMPLEX-PCI, imaging-guided PCI','Lee JM et al. N Engl J Med 2023;388:1668-79','Cardiac death, target-vessel MI or revascularization 7.7% imaging vs 12.3% angiography (HR 0.64, 0.45–0.89).'],
    ivuschip: ['IVUS-CHIP, IVUS-guided complex high-risk PCI (n=2020)','Diletti R et al. N Engl J Med 2026;394:2200-11; as quoted in Bakhshi 2026, after the 2024 guideline','Target-vessel failure 13.9% IVUS vs 11.1% angiography at 19 months (HR 1.25, 0.97–1.60). Stent thrombosis 0.5% vs 1.5% (HR 0.33, 0.12–0.90).'],
    october: ['OCTOBER, OCT-guided bifurcation PCI','Holm NR et al. N Engl J Med 2023;389:1477-87','2-year major events 10.1% OCT vs 14.1% angiography (HR 0.70, 0.50–0.98).']};

  const n = x => x === '' || x == null || !isFinite(+x) ? null : +x;
  function crcl(p) {                  // Cockcroft-Gault, creatinine in µmol/L
    const a = n(p.age), w = n(p.weight), c = n(p.creat); if (a == null || !w || !c || !p.sex) return null;
    return Math.round((140 - a) * w * (p.sex === 'F' ? 1.04 : 1.23) / c);
  }
  function surgicalRisk(p) {          // the surgeon's view outranks the number. STS bands: ESC 2024 section 4.4.4
    if (p.surgeon) return {level: p.surgeon, why: 'surgeon’s assessment'};
    const s = n(p.sts); if (s == null) return {level: 'unknown', why: 'no STS score or surgical opinion entered'};
    return {level: s < 4 ? 'low' : s <= 8 ? 'intermediate' : 'high', why: `STS predicted mortality ${s}%`};
  }
  const NAMES = {cabg: 'Bypass surgery (CABG)', pci: 'Stenting (PCI)', med: 'Medical therapy alone'};

  /* p = clinical record; a = {score, band, lm, prox, n (0-3), confirmed, unknownLesions} */
  function assess(p, a) {
    const ids = new Set(['team','plain','prefs']), ev = new Set(), flags = [], pos = {cabg: null, pci: null, med: null};
    const f = {cabg: {pro: [], con: []}, pci: {pro: [], con: []}, med: {pro: [], con: []}};
    const add = (...x) => x.forEach(i => ids.add(i)), flag = (t, sev = 'warn') => flags.push([sev, t]);
    const ef = n(p.ef), lowEF = ef != null && ef <= 35, dm = p.dm && p.dm !== 'none', risk = surgicalRisk(p), R = risk.level;
    const inop = R === 'inoperable', highR = inop || R === 'high', acs = p.pres === 'nste' || p.pres === 'stemi', shock = p.pres === 'shock';
    const mvd = a.n >= 2, sx = p.gdmt === 'fail', full = p.pciFull, band = a.band, any = a.lm || a.n > 0;
    const set = (k, cls, txt) => { pos[k] = {cls, txt}; };

    if (ef == null) flag('LVEF is missing. The recommendations change at 35%, so this result assumes LVEF >35%.', 'stop');
    if (!p.pres) flag('Presentation (stable, ACS or shock) is missing. A stable presentation is assumed.', 'stop');
    if (!p.dm) flag('Diabetes status is missing. It decides between CABG and PCI in multivessel disease. No diabetes is assumed.', 'stop');
    if ((a.lm || mvd) && n(p.sts) == null) { flag('STS score is missing. ESC recommends it (Class I, B). Calculate it at the official STS site and enter the result.'); }
    if (R === 'unknown' && (a.lm || mvd)) flag('Surgical risk is unknown. The left main CABG recommendations apply to low surgical risk only.', 'stop');
    if (R === 'intermediate' && a.lm) flag('Surgical risk is intermediate. ESC left main statements cover low and high risk only, so this patient falls between them.');
    if (a.unknownLesions) flag(`${a.unknownLesions} lesion${a.unknownLesions > 1 ? 's are' : ' is'} 50–69% with no pressure measurement. ESC reports only 35% of 50–70% stenoses were flow-limiting. The vessel count could fall after FFR, iFR or QFR.`);
    if (any && !full && (a.lm || a.n >= 3)) flag('Whether PCI can match CABG for completeness has not been answered. The PCI recommendations for left main and three-vessel disease depend on it.', 'stop');
    if (n(p.cfs) >= 5) flag(`Clinical Frailty Scale ${p.cfs}. Frailty raises operative mortality and is not in the SYNTAX score.`);
    if (p.priorCabg) flag('Previous CABG: the SYNTAX score was built for native disease without grafts. Graft patency matters more than the number here. Trials excluded these patients.', 'stop');
    if (p.valve) flag('Valve or aortic disease that needs surgery favours a combined operation. The rules here cover coronary disease alone.', 'stop');
    if (acs || shock) flag('SYNTAX and the CABG-versus-PCI trials come mainly from stable patients. In ACS the score is a guide, and an acutely occluded culprit inflates it.');
    if (p.sts2pci && p.sts2cabg) flag(`SYNTAX II 2020 entered: predicted 10-year mortality ${p.sts2pci}% PCI, ${p.sts2cabg}% CABG. ESC notes modest discrimination and no prospective external validation.`, 'info');
    const near = a.score != null && any && [22.5, 32.5].some(c => Math.abs(a.score - c) <= 3);
    if (near) flag(`SYNTAX ${a.score} is within 3 points of a treatment cut-off. Core-lab readers differed by more than this (SD 9.1 points), so ask for an independent second reading.`);

    // factors
    if (dm && mvd) { f.cabg.pro.push('Diabetes with multivessel disease: lower mortality after CABG in trials'); f.pci.con.push('Diabetes with multivessel disease: higher mortality after PCI in trials'); }
    if (band === 'high' && (a.lm || mvd)) { f.cabg.pro.push('High anatomical complexity (SYNTAX ≥33)'); f.pci.con.push('High anatomical complexity: 10-year mortality was higher after PCI'); }
    if (band === 'low' && any) f.pci.pro.push('Low anatomical complexity (SYNTAX ≤22)');
    if (lowEF && mvd) { f.cabg.pro.push('LVEF ≤35% with multivessel disease: long-term survival gain in STICH'); f.pci.con.push('LVEF ≤35%: PCI did not reduce death or heart-failure admission in REVIVED-BCIS2'); }
    if (highR) { f.cabg.con.push(inop ? 'Surgeon considers the patient inoperable' : `High surgical risk (${risk.why})`); f.pci.pro.push('Surgical risk is high'); }
    if (n(p.cfs) >= 5) { f.cabg.con.push(`Frailty (scale ${p.cfs})`); f.med.pro.push('Frailty may limit the benefit of any procedure'); }
    if (p.stroke) f.cabg.con.push('Previous stroke or TIA: early stroke risk is higher with CABG');
    if (p.chest) f.cabg.con.push('Porcelain aorta, hostile chest or previous chest radiotherapy');
    if (p.copd) f.cabg.con.push('Chronic lung disease raises operative risk');
    if (p.graft === 'no') f.cabg.con.push('Poor distal targets or conduits');
    if (p.graft === 'yes') f.cabg.pro.push('Graftable distal vessels and conduits available');
    if (full === 'no') { f.pci.con.push('PCI is unlikely to achieve revascularization as complete as CABG'); f.cabg.pro.push('More complete revascularization expected with CABG'); }
    if (full === 'yes') f.pci.pro.push('Complete revascularization judged achievable by PCI');
    if (p.hbr) f.pci.con.push('High bleeding risk: dual antiplatelet therapy is a problem');
    if (p.oac) f.pci.con.push('Oral anticoagulation plus antiplatelet therapy raises bleeding risk');
    if (p.dapt) f.pci.con.push('Concern about taking dual antiplatelet therapy reliably');
    const cc = crcl(p); if (p.dialysis || (cc != null && cc < 60)) { const t = p.dialysis ? 'Dialysis' : `Creatinine clearance ${cc} mL/min`; f.pci.con.push(`${t}: contrast load and higher event rates`); f.cabg.con.push(`${t}: higher operative risk`); }
    if (p.life) { f.med.pro.push('Limited life expectancy: long-term gains may not be reached'); f.cabg.con.push('Limited life expectancy: the CABG advantage takes years to appear'); }
    if (p.pref === 'cabg' || p.pref === 'pci' || p.pref === 'med') f[p.pref].pro.push('Patient’s stated preference');

    if (a.lm || mvd) add('syn','sts','ffr');
    if (!any) {
      set('med','—','No haemodynamically important lesion is recorded, so there is no guideline indication to revascularize. Consider microvascular or vasospastic angina if symptoms persist.');
      if (a.unknownLesions) add('ffr');
      ids.delete('team');
      return out('medical', 'Medical therapy. No revascularization indication from the lesions recorded.');
    }
    if (!shock && !acs && !a.lm) ev.add('ischemia');

    if (shock) {
      add('acsBase','shIRA','shStage','shCABG'); ids.delete('sts');
      set('pci','I','Emergency PCI of the infarct-related artery only. Stage the rest (IIa).'); set('cabg','I','Emergency CABG if PCI of the infarct-related artery is not feasible or fails.');
      set('med','—','Supportive care alone is not a revascularization strategy in ACS-related shock.');
      return out('pci', 'Emergency. Treat the infarct-related artery now. Do not wait for a scheduled MDT.');
    }
    if (p.pres === 'stemi') {
      add('acsBase','stComp','stAng');
      set('pci','I','Infarct artery PCI, then complete revascularization during the index procedure or within 45 days.');
      set('cabg','—','Consider for non-culprit disease unsuitable for PCI. ESC gives no class for this choice after stable primary PCI.');
      set('med','—','Medical therapy continues alongside. It is not an alternative to reperfusion.');
      return out(band === 'high' || (dm && a.n >= 3) ? 'team' : 'pci', band === 'high' || (dm && a.n >= 3) ? 'Culprit PCI first, then Heart Team review of the remaining complex disease within 45 days.' : 'Culprit PCI, then complete revascularization within 45 days.');
    }
    if (acs) { add('acsBase','nsComp'); flag('ESC ACS guidance says to choose the mode by clinical status, comorbidity and complexity. The stable-disease table below is applied as the best available guide to mode.', 'info'); }

    // LVEF branch: whether to revascularize at all
    if (lowEF) { add('lvTeam'); ev.add('stich'); ev.add('revived'); if (mvd) { add('lvCABG'); if (highR) add('lvPCI'); } }
    else { if (a.lm) add('rLM'); if (a.n >= 3) add('r3V'); if (a.n < 3 && a.prox) add('rPL'); }
    if (sx) add('rSx');
    const prognostic = a.lm || a.n >= 3 || a.prox;
    if (!acs && p.gdmt !== 'fail') flag(p.gdmt === 'none' ? 'No symptoms despite treatment: the case for revascularization rests on prognosis, not symptom relief.' : p.gdmt === 'opt' ? 'Medical therapy is not yet optimised. Most of the CABG-or-PCI statements assume an insufficient response to it.' : 'Response to medical therapy is missing. Most of the CABG-or-PCI statements assume an insufficient response.', p.gdmt ? 'warn' : 'stop');

    // mode
    const canPCI = full !== 'no';
    if (a.lm) {
      ev.add('lmIPD'); ev.add('excel'); ev.add('noble'); ev.add('syntaxes');
      if (R === 'low' || R === 'unknown') { add('lmCABG1','lmCABG2'); if (a.n >= 2) add('lmMV'); set('cabg','I','Preferred over PCI at low surgical risk (Class I, A)' + (R === 'unknown' ? ', if low risk is confirmed.' : '.')); }
      else if (R === 'intermediate') set('cabg','—','No class stated for intermediate surgical risk. Individual Heart Team judgement.');
      else set('cabg','—', inop ? 'Not an option: inoperable.' : 'High surgical risk: the Class I left main statements do not apply.');
      if (band === 'low') { add('lmPCIlow'); set('pci', canPCI ? 'I' : '—', canPCI ? 'Alternative to CABG if equally complete (Class I, A).' : 'The Class I statement requires equivalent completeness, which is judged unlikely.'); }
      else if (band === 'intermediate') { add('lmPCIint'); set('pci', canPCI ? 'IIa' : '—', canPCI ? 'Should be considered if equally complete (Class IIa, A).' : 'The Class IIa statement requires equivalent completeness, which is judged unlikely.'); }
      else set('pci','—','SYNTAX ≥33: no supporting recommendation. The 2018 ESC/EACTS guideline rated PCI Class III here.');
      if (highR && a.n >= 2) { add('lmMVpci'); if (!pos.pci || pos.pci.cls === '—') set('pci','IIb','High surgical risk: may be considered over medical therapy alone (Class IIb, B).'); }
    }
    if (mvd && dm) {
      add('dmCABG'); ev.add('freedom'); ev.add('dmPool');
      if (!highR) { set('cabg','I','Recommended over both PCI and medical therapy in diabetes with multivessel disease (Class I, A).');
        if (!a.lm) set('pci','—','Not preferred: CABG is recommended over PCI (Class I, A).'); else flag('Left main guidance allows PCI at lower SYNTAX scores, but diabetes with multivessel disease carries a Class I recommendation for CABG over PCI. The diabetes statement is given priority here.'); }
      else { add('dmPCI'); set('cabg','—', inop ? 'Not an option: inoperable.' : 'Class I in principle, but surgical risk is high. Needs the surgeon’s judgement.'); if (!pos.pci || pos.pci.cls !== 'I') set('pci','IIa','Should be considered over medical therapy alone at very high surgical risk (Class IIa, B).'); }
    } else if (a.n >= 3 && !a.lm) {
      ev.add('fame3'); ev.add('syntaxes');
      if (!lowEF) { add('v3CABG'); set('cabg', highR ? '—' : 'I', inop ? 'Not an option: inoperable.' : highR ? 'Class I in principle, but surgical risk is high. Needs the surgeon’s judgement.' : 'Recommended (Class I, A).');
        if (band !== 'high') { add('v3PCI'); set('pci', canPCI ? 'I' : '—', canPCI ? 'Recommended if as complete as CABG (Class I, A).' : 'The Class I statement requires similar completeness, which is judged unlikely.'); }
        else set('pci','—','SYNTAX ≥33: outside the PCI recommendation, which covers low-to-intermediate complexity only.'); }
    } else if (!a.lm) {
      if (a.prox) { add('plCABG','plPCI'); set('cabg', highR ? '—' : 'I', inop ? 'Not an option: inoperable.' : highR ? 'Class I in principle, but surgical risk is high.' : 'Recommended, equal to PCI (Class I, A).'); set('pci','I','Recommended, equal to CABG (Class I, A).');
        if (full === 'no') { add('plHard'); set('pci','—','Judged less amenable to PCI, where CABG is recommended (Class I, B).'); } }
      else { add('npPCI'); set('pci','I','Recommended for symptoms not controlled by medical therapy (Class I, B).'); set('cabg','—','Not usually indicated without proximal LAD disease.');
        if (full === 'no') { add('npCABG'); set('pci','—','Judged not amenable to PCI.'); set('cabg','IIb','May be considered for symptoms when PCI is not possible (Class IIb, C).'); } }
    }
    if (lowEF && mvd) {       // applies on top of the anatomy rows
      if (!highR) set('cabg','I','LVEF ≤35% with multivessel disease: recommended over medical therapy alone if surgically eligible (Class I, B).');
      else if (!inop && !pos.cabg) set('cabg','—','Class I (B) only if surgically eligible. Surgical risk is high, so this needs the surgeon’s judgement.');
      if (highR) set('pci','IIb','LVEF ≤35% and high surgical risk: may be considered as an alternative to CABG (Class IIb, B).');
      else if (!a.lm && !dm) set('pci','—','LVEF ≤35%: PCI is supported only when surgical risk is high (Class IIb, B).');
      else if (a.lm) flag('LVEF ≤35%: the left main PCI statements do not set out a separate class for poor LV function. Weigh them against the Class I statement for CABG.');
    }
    if (inop) set('cabg','—','Not an option: inoperable.');
    if (p.graft === 'no' && !inop) flag('The surgeon reports poor targets or conduits. A Class I label for CABG assumes graftable vessels.', 'stop');
    set('med','—', acs ? 'Alone only if anatomy or risk rules out revascularization, or the patient declines.' : lowEF ? 'A legitimate alternative to weigh explicitly (Class I, C to choose carefully between them).' : prognostic ? 'Alone gives up a survival or MI benefit seen with revascularization. Still needed alongside either procedure.' : 'Reasonable first line. Revascularization here is for symptoms, not survival.');
    if (pos.pci && pos.pci.cls !== '—') { add('dapt'); if (p.hbr) add('hbr'); if (a.lm || a.complexPci) { add('img'); ev.add('renovate'); ev.add('october'); ev.add('ivuschip'); } }

    // overall position. It only restates which option the statements above support.
    const c = pos.cabg?.cls, q = pos.pci?.cls, ok = x => x && x !== '—';
    if (!prognostic && !sx && !acs && !lowEF) return out('medical','Optimise medical therapy first. Revascularization is for symptoms that persist.');
    if (c === 'I' && a.lm) return out('cabg', q === 'I' && !dm ? 'CABG is preferred overall. PCI is a Class I alternative at this SYNTAX score.' : ok(q) && !dm ? 'CABG is preferred. PCI should be considered (Class IIa).' : 'CABG is preferred.');
    if (c === 'I' && q === 'I') return out('team','CABG and PCI are both Class I. The Heart Team and the patient decide.');
    if (c === 'I') return out('cabg','CABG is the guideline-supported option.');
    if (q === 'I') return out('pci','PCI is the guideline-supported option.');
    if (ok(q)) return out('pci', `PCI is the option with guideline support (Class ${q}), because surgical risk is high. Weigh it against medical therapy.`);
    if (ok(c)) return out('cabg', `CABG may be considered (Class ${c}).`);
    return out('team','No option has a clear recommendation for this combination. Heart Team judgement is needed.');

    function out(lead, headline) {
      const stops = flags.filter(x => x[0] === 'stop').length;
      return {lead, headline, provisional: stops > 0 || !a.confirmed, pos, factors: f, flags, risk, crcl: cc, statements: [...ids].map(i => ({id: i, opt: S[i][0], cls: S[i][1], lvl: S[i][2], src: S[i][3], text: S[i][4]})), evidence: [...ev].map(i => ({id: i, name: T[i][0], ref: T[i][1], text: T[i][2]}))};
    }
  }
  /* Heart Team discussion points, in our own words, from Bakhshi H et al. JACC Adv 2026;5(12):103428 (expert review, ACC interventional and surgical councils).
     Prompts only: they never change the ESC classes or the headline above. */
  function mdt(p, a) {
    const o = [], add = (title, ...t) => o.push({title, points: t}), ef = n(p.ef), low = ef != null && ef <= 35, dm = p.dm && p.dm !== 'none', cc = crcl(p), age = n(p.age), cfs = n(p.cfs);
    const any = a.lm || a.n > 0, mvd = a.n >= 2, R = surgicalRisk(p).level, inop = R === 'inoperable', lad = a.lad || a.prox;
    if (p.pres === 'shock') { add('Cardiogenic shock', 'Open the culprit artery now. Routine non-culprit PCI in the same procedure is not advised.', 'Mechanical support is an individual decision. In DanGer Shock (infarct-related shock) a microaxial pump lowered 180-day mortality from 58.5% to 45.8%, with more bleeding, limb ischaemia and kidney injury.'); return o; }
    if (!any) return o;
    if (p.pres === 'stemi') add('Remaining disease after STEMI', 'Complete revascularization lowered cardiovascular death or MI in COMPLETE (7.8% vs 10.5%).', ...(lad ? ['If the culprit was not the LAD and the LAD disease is proximal or complex, discuss culprit PCI followed by a planned LIMA-to-LAD graft (conventional or minimally invasive). This rests on observational data.', 'Staged surgery needs a plan for P2Y12 inhibitor washout, stent thrombosis risk and recovery of the ventricle. An interval of a few weeks is usual; the best interval is not known.'] : []));
    if (p.pres === 'nste' && (a.lm || mvd)) add('NSTEMI with multivessel disease', 'In the SWEDEHEART registry (n=57,097) mortality was higher after PCI than CABG (OR 1.67), most clearly under 70, with left main disease or with poor LV function. This is observational: sicker patients may have been steered to PCI.', 'Set the cost of waiting for surgery against that possible benefit.');
    if (dm && mvd) add('Diabetes', 'The review points to CABG with a LIMA-to-LAD graft. PCI is for patients who are poor surgical candidates.');
    if (low) add('Poor LV function', 'Surgery is favoured if the patient is fit for it.', 'Do not let a viability scan decide on its own: viability did not predict who benefited in STICH or REVIVED-BCIS2. Use it selectively, when the anatomy or clinical picture is uncertain.');
    if (a.diffuse) add('Diffuse disease', 'The review leans to CABG, but also lists diffuse disease as a reason surgery can fail for lack of targets. Ask the surgeon to name the target for each graft.');
    if (a.complexPci && !a.lm) add('Bifurcation, long lesion or occlusion', 'Either CABG or PCI may suit. Ask the operator to state the PCI plan and the chance of complete revascularization.');
    if (p.dialysis || (cc != null && cc < 60)) add(p.dialysis ? 'Dialysis' : 'Kidney disease', p.dialysis ? 'Evidence conflicts. One large US registry favoured CABG for survival; a national inpatient study found more in-hospital death and bleeding with it. Five-year survival is about 25% whichever is chosen, so the patient’s goals weigh heavily.' : 'A registry in chronic kidney disease found no clear difference in death between CABG, PCI and medicines. Individualise.', 'Avoid harvesting the radial artery: it may be needed for dialysis access.');
    if (p.hbr || p.oac) add('Bleeding risk', 'If PCI: radial access, and agree the shortest safe antiplatelet course before the procedure.', ...(p.oac ? ['With an anticoagulant: usually 1–4 weeks of triple therapy, then clopidogrel plus a DOAC.'] : []), 'If surgery: ask about off-pump or minimally invasive options.');
    if ((age != null && age >= 75) || (cfs != null && cfs >= 5)) add('Older or frail patient', 'Discuss frailty, cognition, function, life expectancy and goals, not only the arteries.', ...(p.pres === 'nste' ? ['SENIOR-RITA (NSTEMI, age 75 or over): an invasive approach did not lower cardiovascular death or MI overall, though non-fatal MI alone was lower (HR 0.75). Let symptoms lead.'] : ['High-quality evidence in this group is limited.']));
    if (p.priorCabg) add('Previous CABG', p.lima === 'yes' ? 'The LIMA-to-LAD graft is open: PCI is generally preferred to repeat surgery.' : p.lima === 'no' ? 'No open LIMA-to-LAD graft: the review quotes ESC as saying repeat CABG should be considered (Class IIa, B).' : 'Establish first whether the LIMA-to-LAD graft is open. The choice turns on it.', 'If stable, optimise medicines first. Revascularize for refractory ischaemia or high risk.', 'Vein graft or native vessel PCI: older observational data favoured the native vessel, but the randomized PROCTOR trial had better 1-year results with vein graft PCI.');
    if (p.tavi) add('TAVI planned', 'Avoid routine PCI. Select proximal, severe or pressure-positive disease. NOTION-3 favoured PCI for such lesions, with more bleeding.', 'Timing: in PRO-TAVI, deferring PCI was non-inferior at 1 year (24% vs 26%), with less major bleeding (6.2% vs 14.8%).', 'If disease is highly complex and surgical risk acceptable, discuss surgical valve replacement with CABG.', 'The review cites the 2021 ESC/EACTS valve guideline. Check the 2025 edition.');
    if (p.txp) add('Transplant candidate', 'Routine revascularization of stable disease without symptoms is not advised.', ...(a.lm ? ['Unprotected left main stenosis over 50% is the exception: revascularization is recommended.'] : []), 'Agree timing and antiplatelet therapy with the transplant team. No large randomized trials exist.');
    if (lad && (mvd || a.lm) && !inop) add('Hybrid option', 'Consider a minimally invasive LIMA-to-LAD graft plus stents elsewhere, if the other vessels suit PCI and the patient can take dual antiplatelet therapy.', ...(p.dapt || p.hbr || p.oac ? ['This patient’s bleeding or tablet-taking concerns count against the stent part.'] : []), 'Evidence is mostly observational.');
    if ((a.lm || mvd) && !inop) add('If surgery is chosen', 'Record the conduit plan. LIMA to LAD is the priority (over 90% open at 10 years). Radial or right mammary grafts are about 85–90% open at 10 years, vein grafts about 50%.', ...(dm || p.copd ? ['Using both mammary arteries raises the risk of sternal infection in this patient (diabetes or lung disease).'] : []));
    if (a.complexPci || a.lm || low) add('If PCI is chosen', 'Imaging guidance has a Class I ESC recommendation for complex lesions, but trials conflict: IVUS-CHIP (2026) found no reduction in target-vessel failure (13.9% vs 11.1%, P=0.08).', 'Do not use a heart pump routinely if the patient is stable. In CHIP-BCIS3 cardiovascular death was higher with one (26.7% vs 14.5%).');
    if (inop && (p.pciFull === 'no' || p.pref === 'med') || (p.graft === 'no' && p.pciFull === 'no')) add('Neither procedure may suit', 'Say so plainly. Optimise medicines, and involve the palliative care team if symptoms stay uncontrolled.');
    add('For every patient', 'Record the patient’s goals, beliefs and home circumstances, and give an aid such as the leaflet.', 'Fairness check: women and some ethnic groups are offered revascularization or arterial grafts less often. Would the plan be the same for any patient with these findings?');
    return o;
  }
  const REFS = ['Vrints C, et al. 2024 ESC Guidelines for the management of chronic coronary syndromes (endorsed by EACTS). Eur Heart J 2024;45:3415-3537.',
    'Byrne RA, et al. 2023 ESC Guidelines for the management of acute coronary syndromes. Eur Heart J 2023;44:3720-3826.',
    'Sianos G, et al. The SYNTAX Score: an angiographic tool grading the complexity of coronary artery disease. EuroIntervention 2005;1:219-227.',
    'Serruys PW, et al. Assessment of the SYNTAX score in the Syntax study. EuroIntervention 2009;5:50-56.',
    'Bakhshi H, et al. Practical management of multivessel coronary artery disease. JACC Adv 2026;5(12):103428. Used for the discussion points only.'];
  return {S, T, REFS, REVIEWED, NAMES, mdt, assess, crcl, surgicalRisk};
})();
if (typeof module !== 'undefined') module.exports = GL;
