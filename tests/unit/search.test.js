import { describe, expect, it } from 'vitest';
import { normalizeText } from '../../src/search.js';

describe('normalizeText', () => {
  it('lowercases and strips accents', () => {
    expect(normalizeText('Algèbre')).toBe('algebre');
    expect(normalizeText('Ingénieurs')).toBe('ingenieurs');
  });

  it('unifies apostrophe styles', () => {
    expect(normalizeText("d'Ingénieurs")).toBe(normalizeText('d’Ingénieurs'));
  });

  it('handles nullish input', () => {
    expect(normalizeText(null)).toBe('');
    expect(normalizeText(undefined)).toBe('');
  });
});

describe('recherche sans apostrophe ni ligature', () => {
  it('trouve SUP’COM, ENET’Com et œuvre comme on les tape', () => {
    expect(normalizeText("SUP'COM")).toContain(normalizeText('supcom'));
    expect(normalizeText('Enet’Com Sfax')).toContain(normalizeText('enetcom'));
    expect(normalizeText('Chef-d’œuvre')).toContain(normalizeText('oeuvre'));
    expect(normalizeText('Œuvre au programme')).toContain(normalizeText('œuvre'));
  });
});
