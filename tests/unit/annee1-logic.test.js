import { describe, expect, it } from 'vitest';
import coefficients from '../../src/data/coefficients_1ere_annee.json' with { type: 'json' };
import {
  avecTpParDefaut,
  cleAutreSemestre,
  computeAnnual,
  computeSemester,
  effectiveMoy,
  fmt,
  moyFromComponents,
  PONDERATION,
  resoudreAvecTp,
} from '../../src/lib/annee1-logic.js';

describe('moyFromComponents', () => {
  it('computes sans TP weighted average', () => {
    const row = { avecTP: false, tests: 12, ds: 14, exam: 16 };
    const { moy, partial } = moyFromComponents(row);
    expect(partial).toBe(false);
    expect(moy).toBeCloseTo(12 * 0.15 + 14 * 0.35 + 16 * 0.50, 5);
  });

  it('renormalizes partial components', () => {
    const row = { avecTP: false, tests: 10, ds: null, exam: 20 };
    const { moy, partial } = moyFromComponents(row);
    expect(partial).toBe(true);
    expect(moy).toBeCloseTo((10 * 0.15 + 20 * 0.5) / (0.15 + 0.5), 5);
  });

  it('uses TP weights when avecTP is true', () => {
    expect(PONDERATION.avecTP).toHaveLength(4);
    expect(PONDERATION.sansTP).toHaveLength(3);
  });
});

describe('effectiveMoy', () => {
  it('uses direct moy when not in detail mode', () => {
    expect(effectiveMoy({ detail: false, moy: 14.5 })).toBe(14.5);
  });
});

describe('computeSemester', () => {
  const matieres = [
    { nom: 'Maths', coef: 4, note: 'Maths' },
    { nom: 'Physique', coef: 3, note: 'Physique' },
  ];
  const rows = {};

  function getRow(m) {
    if (!rows[m.nom]) rows[m.nom] = { coef: m.coef, avecTP: false, detail: false, moy: null };
    return rows[m.nom];
  }

  it('computes semester average from filled matières', () => {
    getRow(matieres[0]).moy = 16;
    getRow(matieres[1]).moy = 12;
    const result = computeSemester(matieres, getRow, null);
    expect(result.moyenne).toBeCloseTo((16 * 4 + 12 * 3) / 7, 5);
    expect(result.verdict).toBe('none');
  });

  it('computes needed note for target', () => {
    getRow(matieres[0]).moy = 14;
    getRow(matieres[1]).moy = null;
    const result = computeSemester(matieres, getRow, 15);
    expect(result.verdict).toBe('need');
    expect(result.needed).toBeGreaterThan(0);
    expect(result.needed).toBeLessThanOrEqual(20);
  });

  it('flags impossible target', () => {
    getRow(matieres[0]).moy = 10;
    getRow(matieres[1]).moy = null;
    const result = computeSemester(matieres, getRow, 19);
    expect(result.verdict).toBe('impossible');
  });
});

describe('computeAnnual', () => {
  it('applies (2×S1 + 3×S2) / 5 formula', () => {
    expect(computeAnnual(12, 14)).toBeCloseTo((2 * 12 + 3 * 14) / 5, 5);
    expect(computeAnnual(null, 14)).toBeNull();
  });
});

describe('cleAutreSemestre', () => {
  it('garde une moyenne par semestre absent et par filière', () => {
    expect(cleAutreSemestre('S1', 'MP')).toBe('S2|MP');
    expect(cleAutreSemestre('S2', 'MP')).toBe('S1|MP');
    expect(cleAutreSemestre('S1', 'PC')).not.toBe(cleAutreSemestre('S1', 'MP'));
  });
});

describe('case « avec TP »', () => {
  const chimie = { nom: 'Chimie', coef: 4, tp: true, tpVariable: true };
  const physique = { nom: 'Physique', coef: 8, tp: true };

  it('n’est pas cochée d’office quand le semestre du TP dépend de l’établissement', () => {
    expect(avecTpParDefaut(chimie)).toBe(false);
    expect(avecTpParDefaut(physique)).toBe(true);
    expect(avecTpParDefaut({ nom: 'Maths', coef: 8 })).toBe(false);
  });

  it('corrige un ancien « avec TP » enregistré sans choix ni note', () => {
    expect(resoudreAvecTp({ avecTP: true }, chimie)).toBe(false);
  });

  it('respecte une case cochée ou une note de TP saisie', () => {
    expect(resoudreAvecTp({ avecTP: true, tpChoisi: true }, chimie)).toBe(true);
    expect(resoudreAvecTp({ avecTP: true, tp: 14 }, chimie)).toBe(true);
    expect(resoudreAvecTp({ avecTP: false, tpChoisi: true }, physique)).toBe(false);
  });

  it('données : TP de chimie variable dans chaque filière, aucun TP en MSI', () => {
    const toutes = Object.values(coefficients.filieres).flatMap((f) => f.matieres);
    const chimies = toutes.filter((m) => m.nom.startsWith('Chimie'));
    expect(chimies).toHaveLength(3);
    for (const m of chimies) expect(m).toMatchObject({ tp: true, tpVariable: true });
    const msi = toutes.filter((m) => m.nom.includes('(MSI)'));
    expect(msi).toHaveLength(3);
    for (const m of msi) expect(m.tp).toBeUndefined();
  });
});

describe('note demandée', () => {
  const matieres = [{ nom: 'A' }, { nom: 'B' }, { nom: 'C' }];
  const coefs = { A: 4, B: 3, C: 3 };

  it('saisie telle qu’affichée, elle atteint la visée', () => {
    for (let visee = 8; visee <= 18; visee += 0.25) {
      for (const connue of [7.25, 10, 11.5, 13.75, 16.2]) {
        const lignes = (reste) => (m) => ({ coef: coefs[m.nom], moy: m.nom === 'A' ? connue : reste });
        const demande = computeSemester(matieres, lignes(null), visee);
        if (demande.verdict !== 'need') continue;
        expect(demande.needed).toBe(Number(fmt(demande.needed)));
        expect(computeSemester(matieres, lignes(demande.needed), visee).verdict, `${visee} / ${connue}`).toBe('reached');
      }
    }
  });
});

describe('matières incomplètes', () => {
  const matieres = [{ nom: 'A' }, { nom: 'B' }];
  const testsSeuls = { coef: 2, detail: true, avecTP: false, tests: 15, ds: null, exam: null };
  const complete = { coef: 2, detail: true, avecTP: false, tests: 15, ds: 15, exam: 15 };

  it('avec les seuls « Tests », la visée n’est pas annoncée atteinte', () => {
    const res = computeSemester(matieres, () => testsSeuls, 12);
    expect(res.verdict).toBe('provisional');
    expect(res.incompletes).toBe(2);
  });

  it('ni « acquise » quand le reste est encore vide', () => {
    const lignes = (m) => (m.nom === 'A' ? { ...testsSeuls, tests: 20, coef: 4 } : { coef: 1, moy: null });
    expect(computeSemester(matieres, lignes, 10).verdict).toBe('provisional');
  });

  it('une fois tout saisi, elle l’est', () => {
    expect(computeSemester(matieres, () => complete, 12).verdict).toBe('reached');
  });
});
