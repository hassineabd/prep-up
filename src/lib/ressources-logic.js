/** Resources browser: favorites, recents, search. */

import { normalizeText } from '../search.js';

export const RECENT_MAX = 15;

export function keyOf(item) {
  return item && item.url ? item.url : null;
}

export function snapshot(item, ctx) {
  return {
    url: item.url,
    titre: item.titre,
    type: item.type || '',
    matiere: ctx.matiere,
    filiere: ctx.filiere,
    annee: ctx.annee,
  };
}

export function matchesSearchItem(item, matiere, query) {
  const q = normalizeText(String(query || '').trim());
  if (!q) return true;
  return (
    normalizeText(item.titre).includes(q)
    || normalizeText(item.type || '').includes(q)
    || normalizeText(matiere).includes(q)
  );
}

/**
 * Toute la bibliothèque d'un coup, rangée filière → année → matière, pour le
 * bouton « Tout voir ». Les matières vides disparaissent : huit cartes « Aucun
 * document » n'aident personne à parcourir.
 *
 * Avec une recherche, chaque document n'apparaît qu'une fois, à sa première
 * place : le même cours d'informatique figure sous les quatre filières et les
 * deux années, et le voir huit fois de suite noierait les autres résultats.
 */
export function sectionsToutes(filieres, query = '') {
  const cherche = String(query || '').trim() !== '';
  const vus = new Set();
  const sections = [];
  for (const [filiere, annees] of Object.entries(filieres || {})) {
    for (const [annee, groupes] of Object.entries(annees || {})) {
      const groups = [];
      for (const groupe of groupes || []) {
        const items = (groupe.items || []).filter((it) => {
          if (!matchesSearchItem(it, groupe.matiere, query)) return false;
          if (!cherche || !it.url) return true;
          if (vus.has(it.url)) return false;
          vus.add(it.url);
          return true;
        });
        if (items.length) groups.push({ matiere: groupe.matiere, items });
      }
      if (groups.length) sections.push({ filiere, annee, groups });
    }
  }
  return sections;
}

export function compterDocuments(sections) {
  return sections.reduce(
    (total, s) => total + s.groups.reduce((n, g) => n + g.items.length, 0),
    0,
  );
}

export function isFavInList(favoris, item) {
  const k = keyOf(item);
  return k != null && favoris.some((f) => f.url === k);
}

export function toggleFavInList(favoris, item, ctx) {
  const k = keyOf(item);
  if (k == null) return favoris;
  if (isFavInList(favoris, item)) return favoris.filter((f) => f.url !== k);
  return [{ ...snapshot(item, ctx) }, ...favoris];
}

export function noteOpenedInList(recents, item, ctx, max = RECENT_MAX) {
  const k = keyOf(item);
  if (k == null) return recents;
  const entry = { ...snapshot(item, ctx), ts: Date.now() };
  return [entry, ...recents.filter((r) => r.url !== k)].slice(0, max);
}

export function parseStoredList(raw) {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((e) => e && e.url) : [];
  } catch {
    return [];
  }
}

/** True if the proposal has a non-empty link and/or at least one selected file. */
export function hasLinkOrFile(link, files) {
  const result = validateProposal(link, files);
  return result.ok;
}

/**
 * True for what people actually paste as an email address.
 *
 * Préfixée par https://, « prenom@gmail.com » donne une URL parfaitement
 * valide : le navigateur lit « prenom » comme identifiant et « gmail.com »
 * comme hôte. L'hôte ayant un point, la validation la laissait passer. On
 * refuse donc tout arobase dans la partie qui précède le chemin.
 */
export function looksLikeEmail(link) {
  const raw = String(link || '').trim();
  if (!raw) return false;
  if (/^mailto:/i.test(raw)) return true;
  return raw.split(/[/?#]/)[0].includes('@');
}

/** True for http(s) URLs (with or without a protocol prefix). */
export function isValidResourceLink(link) {
  const raw = String(link || '').trim();
  if (!raw) return false;
  if (/\s/.test(raw)) return false; // un lien n'a pas d'espace
  if (looksLikeEmail(raw)) return false;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    // Personne ne colle un lien Drive avec des identifiants dedans.
    if (url.username || url.password) return false;
    // Need a real host, not just "https://foo" with no dot / localhost-only junk
    const host = url.hostname;
    return host.includes('.') || host === 'localhost';
  } catch {
    return false;
  }
}

/**
 * Validate link-or-PDF rule.
 * - empty link + no file -> missing
 * - non-empty but invalid link (even with a file) -> invalid-link
 * - valid link and/or file -> ok
 */
export function validateProposal(link, files, { filiere = 'x', annee = 'x' } = {}) {
  if (!String(filiere || '').trim() || !String(annee || '').trim()) {
    return { ok: false, reason: 'missing-meta' };
  }
  const trimmed = String(link || '').trim();
  const hasFile = !!(files && files.length > 0);
  // Une adresse mail mérite son propre message : la personne l'a tapée exprès,
  // il faut lui dire ce qu'on attend à la place.
  if (trimmed && looksLikeEmail(trimmed)) {
    return { ok: false, reason: 'email-link' };
  }
  if (trimmed && !isValidResourceLink(trimmed)) {
    return { ok: false, reason: 'invalid-link' };
  }
  if (!trimmed && !hasFile) {
    return { ok: false, reason: 'missing' };
  }
  const file = hasFile ? files[0] : null;
  if (file && (file.name || file.type) && file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name || '')) {
    return { ok: false, reason: 'not-pdf' };
  }
  return { ok: true };
}
