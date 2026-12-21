import { describe, expect, it } from 'vitest';
import { envoiRefuse } from '../../src/lib/contact.js';

describe('envoiRefuse', () => {
  it('reconnaît un refus, en chaîne comme en booléen', () => {
    expect(envoiRefuse({ success: 'false', message: 'Please activate' })).toBe(true);
    expect(envoiRefuse({ success: false })).toBe(true);
  });

  it('laisse passer un envoi accepté ou une réponse sans verdict', () => {
    expect(envoiRefuse({ success: 'true' })).toBe(false);
    expect(envoiRefuse({ success: true })).toBe(false);
    expect(envoiRefuse({})).toBe(false);
    expect(envoiRefuse(null)).toBe(false);
  });
});
