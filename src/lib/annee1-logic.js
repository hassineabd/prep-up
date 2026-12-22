/** 1ère année semester averages and target solver. */

export const PONDERATION = {
  sansTP: [['tests', 'Tests & oral', 0.15], ['ds', 'Devoirs surveillés', 0.35], ['exam', 'Examen', 0.50]],
  avecTP: [['tests', 'Tests & oral', 0.15], ['ds', 'Devoirs surveillés', 0.25], ['tp', 'TP', 0.20], ['exam', 'Examen', 0.40]],
};

export function round2(n) {
  return Math.round(n * 100) / 100;
}

export function num(v) {
  const n = parseFloat(v);
  return Number.isNaN(n) ? null : n;
}

export function moyFromComponents(row) {
  const parts = PONDERATION[row.avecTP ? 'avecTP' : 'sansTP'];
  let sum = 0;
  let weight = 0;
  let filled = 0;
  for (const [key, , w] of parts) {
    const v = num(row[key]);
    if (v == null) continue;
    sum += v * w;
    weight += w;
    filled++;
  }
  if (weight === 0) return { moy: null, partial: false, filled: 0, total: parts.length };
  return { moy: sum / weight, partial: filled < parts.length, filled, total: parts.length };
}

/**
 * Storage key of the hand-typed average of the *other* semester. It is one per
 * semester and per filière: a S2 average must never come back as a S1 one.
 */
export function cleAutreSemestre(semestre, filiere) {
  return `${semestre === 'S1' ? 'S2' : 'S1'}|${filiere}`;
}

/**
 * A `tpVariable` TP is held in S1 or S2 depending on the school: we can't
 * guess which, so it starts unchecked and the student ticks the right one.
 */
export function avecTpParDefaut(matiere) {
  return Boolean(matiere.tp) && !matiere.tpVariable;
}

/**
 * The "avec TP" state of a row. A box the student ticked wins. Older visits
 * saved `true` without any choice: that default is dropped unless a TP mark
 * was typed.
 */
export function resoudreAvecTp(row, matiere) {
  const parDefaut = avecTpParDefaut(matiere);
  if (typeof row.avecTP !== 'boolean') return parDefaut;
  if (row.avecTP && !parDefaut && !row.tpChoisi && num(row.tp) == null) return false;
  return row.avecTP;
}

export function effectiveMoy(row) {
  if (row.detail) return moyFromComponents(row).moy;
  return num(row.moy);
}

export function computeSemester(matieres, getRow, target) {
  let weighted = 0;
  let coefSum = 0;
  let blankCoef = 0;
  let incompletes = 0; // matières détaillées dont il manque une note
  const rows = [];
  for (const m of matieres) {
    const r = getRow(m);
    const moy = effectiveMoy(r);
    const coef = typeof r.coef === 'number' && r.coef > 0 ? r.coef : 0;
    if (moy != null) {
      weighted += moy * coef;
      coefSum += coef;
      if (coef > 0 && r.detail && moyFromComponents(r).partial) incompletes += 1;
    } else blankCoef += coef;
    rows.push({ nom: m.nom, note: m.note, r, moy, coef });
  }
  const moyenne = coefSum > 0 ? weighted / coefSum : null;
  const totalCoef = coefSum + blankCoef;

  let needed = null;
  let verdict = 'none';
  if (target != null && totalCoef > 0) {
    if (blankCoef === 0) {
      verdict = moyenne != null && moyenne >= target - 1e-9 ? 'reached' : 'short';
    } else {
      needed = (target * totalCoef - weighted) / blankCoef;
      if (needed > 20 + 1e-9) verdict = 'impossible';
      else if (needed <= 1e-9) verdict = 'secured';
      else {
        verdict = 'need';
        // rounded up: typing the displayed figure has to reach the target
        needed = Math.ceil(needed * 100 - 1e-6) / 100;
      }
    }
  }
  // on n'annonce pas la visée atteinte tant qu'une matière est incomplète
  if (incompletes && (verdict === 'reached' || verdict === 'secured')) verdict = 'provisional';
  return { rows, moyenne, coefSum, blankCoef, totalCoef, needed, verdict, incompletes };
}

export function computeAnnual(s1, s2) {
  if (s1 == null || s2 == null) return null;
  return (2 * s1 + 3 * s2) / 5;
}

export function fmt(n) {
  const s = round2(n).toFixed(2);
  return s.replace(/\.?0+$/, '');
}
