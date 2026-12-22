import { describe, expect, it } from 'vitest';
import { fermerSurLeFond, horsCadre } from '../../src/lib/dialog.js';

const CADRE = { left: 100, right: 400, top: 100, bottom: 500 };
const DEHORS = [20, 20];
const MARGE = [104, 300]; // dans la fenêtre, à côté des champs

function fausseFenetre() {
  const ecouteurs = {};
  return {
    fermee: false,
    addEventListener(type, fn) { ecouteurs[type] = fn; },
    getBoundingClientRect: () => CADRE,
    close() { this.fermee = true; },
    geste(type, [x, y], target = this) { ecouteurs[type]({ target, clientX: x, clientY: y }); },
  };
}

describe('horsCadre', () => {
  it('distingue le fond de la marge intérieure', () => {
    expect(horsCadre(CADRE, ...DEHORS)).toBe(true);
    expect(horsCadre(CADRE, ...MARGE)).toBe(false);
    expect(horsCadre(CADRE, 250, 501)).toBe(true);
  });
});

describe('fermerSurLeFond', () => {
  it('ferme sur un clic du fond', () => {
    const dlg = fausseFenetre();
    fermerSurLeFond(dlg);
    dlg.geste('pointerdown', DEHORS);
    dlg.geste('click', DEHORS);
    expect(dlg.fermee).toBe(true);
  });

  it('reste ouverte sur un clic dans la marge intérieure', () => {
    const dlg = fausseFenetre();
    fermerSurLeFond(dlg);
    dlg.geste('pointerdown', MARGE);
    dlg.geste('click', MARGE);
    expect(dlg.fermee).toBe(false);
  });

  it('reste ouverte quand une sélection commence dans un champ et finit dehors', () => {
    const dlg = fausseFenetre();
    const champ = {};
    fermerSurLeFond(dlg);
    dlg.geste('pointerdown', [250, 200], champ);
    dlg.geste('click', DEHORS);
    expect(dlg.fermee).toBe(false);
  });

  it('ignore un clic venu d’un élément de la fenêtre', () => {
    const dlg = fausseFenetre();
    const option = {};
    fermerSurLeFond(dlg);
    dlg.geste('pointerdown', DEHORS, option);
    dlg.geste('click', DEHORS, option);
    expect(dlg.fermee).toBe(false);
  });
});
