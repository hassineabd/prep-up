import { describe, expect, it } from 'vitest';
import {
  compterDocuments,
  isFavInList,
  hasLinkOrFile,
  isValidResourceLink,
  looksLikeEmail,
  matchesSearchItem,
  noteOpenedInList,
  parseStoredList,
  sectionsToutes,
  toggleFavInList,
  validateProposal,
} from '../../src/lib/ressources-logic.js';

const item = { titre: 'DS Algèbre', type: 'PDF', url: 'https://example.com/a' };
const ctx = { matiere: 'Maths', filiere: 'MP', annee: '2ème année' };

describe('matchesSearchItem', () => {
  it('matches accent-insensitive titre and matiere', () => {
    expect(matchesSearchItem(item, 'Maths', 'algebre')).toBe(true);
    expect(matchesSearchItem(item, 'Maths', 'physique')).toBe(false);
  });

  it('returns true for empty query', () => {
    expect(matchesSearchItem(item, 'Maths', '')).toBe(true);
  });
});

describe('favorites', () => {
  it('toggles favorite by URL', () => {
    let favs = [];
    favs = toggleFavInList(favs, item, ctx);
    expect(isFavInList(favs, item)).toBe(true);
    favs = toggleFavInList(favs, item, ctx);
    expect(isFavInList(favs, item)).toBe(false);
  });
});

describe('recents', () => {
  it('prepends and dedupes by URL', () => {
    const other = { ...item, url: 'https://example.com/b' };
    let recents = noteOpenedInList([], item, ctx);
    recents = noteOpenedInList(recents, other, ctx);
    recents = noteOpenedInList(recents, item, ctx);
    expect(recents).toHaveLength(2);
    expect(recents[0].url).toBe(item.url);
  });

  it('caps list at 15 entries', () => {
    let recents = [];
    for (let i = 0; i < 20; i++) {
      recents = noteOpenedInList(recents, { ...item, url: `https://example.com/${i}` }, ctx);
    }
    expect(recents).toHaveLength(15);
  });
});

describe('parseStoredList', () => {
  it('parses valid JSON array with urls', () => {
    const raw = JSON.stringify([{ url: 'https://a.com', titre: 'A' }, { titre: 'no url' }]);
    expect(parseStoredList(raw)).toHaveLength(1);
  });

  it('returns empty array on invalid JSON', () => {
    expect(parseStoredList('not json')).toEqual([]);
  });
});

describe('hasLinkOrFile', () => {
  it('accepts a valid link alone', () => {
    expect(hasLinkOrFile('https://drive.google.com/x', null)).toBe(true);
    expect(hasLinkOrFile('  https://mega.nz/x  ', [])).toBe(true);
    expect(hasLinkOrFile('drive.google.com/file/d/abc', null)).toBe(true);
  });

  it('accepts a selected file alone', () => {
    expect(hasLinkOrFile('', { length: 1 })).toBe(true);
    expect(hasLinkOrFile('   ', { length: 2 })).toBe(true);
  });

  it('rejects when both link and file are empty', () => {
    expect(hasLinkOrFile('', null)).toBe(false);
    expect(hasLinkOrFile('   ', [])).toBe(false);
    expect(hasLinkOrFile(undefined, undefined)).toBe(false);
  });

  it('rejects nonsense that is not a URL', () => {
    expect(hasLinkOrFile('asdf', null)).toBe(false);
    expect(hasLinkOrFile('hello world', { length: 1 })).toBe(false);
  });
});

describe('isValidResourceLink', () => {
  it('accepts http(s) URLs', () => {
    expect(isValidResourceLink('https://drive.google.com/file/d/x')).toBe(true);
    expect(isValidResourceLink('http://mega.nz/file/x')).toBe(true);
  });

  it('rejects empty or garbage values', () => {
    expect(isValidResourceLink('')).toBe(false);
    expect(isValidResourceLink('   ')).toBe(false);
    expect(isValidResourceLink('nimp')).toBe(false);
    expect(isValidResourceLink('ftp://files.example.com/a')).toBe(false);
    expect(isValidResourceLink('deux mots')).toBe(false);
  });

  // Préfixée par https://, une adresse mail donne une URL valide : le "prenom"
  // se lit comme un identifiant et "gmail.com" comme hôte. Des visiteurs
  // collaient donc leur mail dans le champ lien, et ça passait.
  it('rejects an email address, however it is written', () => {
    expect(isValidResourceLink('Boussaffasabrine7@gmail.com')).toBe(false);
    expect(isValidResourceLink('prenom.nom@yahoo.fr')).toBe(false);
    expect(isValidResourceLink('  prenom@gmail.com  ')).toBe(false);
    expect(isValidResourceLink('mailto:prenom@gmail.com')).toBe(false);
    expect(isValidResourceLink('https://prenom@gmail.com')).toBe(false);
  });

  it('still accepts a link whose path happens to contain an @', () => {
    expect(isValidResourceLink('https://drive.google.com/d/a@b')).toBe(true);
    expect(isValidResourceLink('drive.google.com/d/a@b')).toBe(true);
  });
});

describe('looksLikeEmail', () => {
  it('separates an address from a link', () => {
    expect(looksLikeEmail('prenom@gmail.com')).toBe(true);
    expect(looksLikeEmail('mailto:prenom@gmail.com')).toBe(true);
    expect(looksLikeEmail('https://drive.google.com/file/d/x')).toBe(false);
    expect(looksLikeEmail('')).toBe(false);
  });
});

describe('validateProposal', () => {
  it('requires filière and année', () => {
    expect(validateProposal('https://a.com/x', null, { filiere: '', annee: '1ère année' }).reason).toBe('missing-meta');
    expect(validateProposal('https://a.com/x', null, { filiere: 'MP', annee: '' }).reason).toBe('missing-meta');
  });

  it('requires a valid link or a PDF', () => {
    expect(validateProposal('', null, { filiere: 'MP', annee: '1ère année' }).reason).toBe('missing');
    expect(validateProposal('nimp', null, { filiere: 'MP', annee: '1ère année' }).reason).toBe('invalid-link');
    expect(validateProposal('https://drive.google.com/x', null, { filiere: 'MP', annee: '1ère année' }).ok).toBe(true);
  });

  it('tells an email apart from a bad link, so the message can say so', () => {
    const meta = { filiere: 'BG', annee: '1ère année' };
    expect(validateProposal('Boussaffasabrine7@gmail.com', null, meta).reason).toBe('email-link');
    // même avec un PDF joint : le champ lien reste faux
    expect(validateProposal('prenom@gmail.com', [{ name: 'x.pdf' }], meta).reason).toBe('email-link');
  });
});

describe('sectionsToutes', () => {
  const info = { titre: 'Cours Python', type: 'Drive', url: 'https://example.com/py' };
  const filieres = {
    MP: {
      '1ère année': [
        { matiere: 'Physique', items: [{ titre: 'TD Optique', type: 'PDF', url: 'https://example.com/op' }] },
        { matiere: 'STA', items: [] },
        { matiere: 'Informatique', items: [info] },
      ],
    },
    PC: {
      '1ère année': [
        { matiere: 'Physique', items: [] },
        { matiere: 'Informatique', items: [info] },
      ],
    },
  };

  it('keeps every filière and année in order, without empty matières', () => {
    const sections = sectionsToutes(filieres);
    expect(sections.map((s) => s.filiere)).toEqual(['MP', 'PC']);
    expect(sections[0].groups.map((g) => g.matiere)).toEqual(['Physique', 'Informatique']);
    expect(sections[1].groups.map((g) => g.matiere)).toEqual(['Informatique']);
    expect(compterDocuments(sections)).toBe(3);
  });

  it('lists a shared document once per search, at its first place', () => {
    const sections = sectionsToutes(filieres, 'python');
    expect(sections).toHaveLength(1);
    expect(sections[0].filiere).toBe('MP');
    expect(compterDocuments(sections)).toBe(1);
  });

  it('searches the matière name too', () => {
    expect(compterDocuments(sectionsToutes(filieres, 'physique'))).toBe(1);
    expect(sectionsToutes(filieres, 'chimie')).toEqual([]);
  });

  it('tolerates missing data', () => {
    expect(sectionsToutes(undefined)).toEqual([]);
    expect(sectionsToutes({ MP: { '1ère année': [{ matiere: 'X' }] } })).toEqual([]);
  });
});

describe('validateProposal : le fichier', () => {
  const fichier = (name, type) => [{ name, type }];

  it('refuse autre chose qu’un PDF', () => {
    expect(validateProposal('', fichier('notes.txt', 'text/plain')).reason).toBe('not-pdf');
    expect(validateProposal('https://a.com/x', fichier('photo.jpg', 'image/jpeg')).reason).toBe('not-pdf');
  });

  it('accepte un PDF, même sans type annoncé par le téléphone', () => {
    expect(validateProposal('', fichier('cours.pdf', 'application/pdf')).ok).toBe(true);
    expect(validateProposal('', fichier('COURS.PDF', '')).ok).toBe(true);
  });
});
