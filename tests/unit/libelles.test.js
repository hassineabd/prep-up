import { describe, expect, it } from 'vitest';
import coefficients from '../../src/data/coefficients.json' with { type: 'json' };
import ressources from '../../src/data/ressources.json' with { type: 'json' };

describe('libellés affichés', () => {
  it('les matières du calculateur sont accentuées', () => {
    const noms = Object.values(coefficients.filieres).flatMap((f) => Object.keys(f.matieres));
    for (const nom of noms) {
      expect(nom).not.toMatch(/Mathematiques|Francais|Genetique|egetale|Geologie|Systemes|mecanique/);
    }
  });

  it('aucun titre de ressource ne dit « toutes chapitres »', () => {
    expect(JSON.stringify(ressources)).not.toContain('toutes chapitres');
  });
});
