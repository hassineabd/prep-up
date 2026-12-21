import { describe, expect, it } from 'vitest';
import { matchesAllWords, normalizeText } from '../../src/search.js';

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

describe('matchesAllWords', () => {
  it('finds the words in any order and across fields', () => {
    expect(matchesAllWords('ds analyse', 'Analyse réelle - MP', 'DS')).toBe(true);
    expect(matchesAllWords('analyse ds', 'Analyse réelle - MP', 'DS')).toBe(true);
    expect(matchesAllWords('physique td', 'Optique - TD', 'TD', 'Physique')).toBe(true);
  });

  it('requires every word', () => {
    expect(matchesAllWords('ds algebre', 'Analyse réelle', 'DS')).toBe(false);
  });

  it('keeps short words at the start of a word', () => {
    expect(matchesAllWords('tp', 'Outputs', 'Cours')).toBe(false);
    expect(matchesAllWords('ds', 'DS1 Analyse')).toBe(true);
    expect(matchesAllWords('ds 1', 'DS1 Analyse')).toBe(true);
    expect(matchesAllWords('s1', 'DS1 Analyse')).toBe(false);
  });

  it('ignores apostrophes and ligatures', () => {
    expect(matchesAllWords('supcom', "SUP'COM")).toBe(true);
    expect(matchesAllWords("d'ingenieurs", 'Cycle d’Ingénieurs')).toBe(true);
    expect(matchesAllWords('ingenieurs', "d'Ingénieurs")).toBe(true);
    expect(matchesAllWords('oeuvre', 'L’œuvre au programme')).toBe(true);
  });

  it('matches everything when the query is empty', () => {
    expect(matchesAllWords('  ', 'Analyse')).toBe(true);
    expect(matchesAllWords(undefined, 'Analyse')).toBe(true);
  });
});
