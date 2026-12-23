// Shared text normalization for the site's search boxes.
//
// The content is French: it mixes accents (é, è, ç, ô…) and both apostrophe
// styles (' and ’), while people usually type without accents, especially on
// a phone keyboard. Normalizing both the query and the searched text means
// "algebre" matches "Algèbre" and "supcom" matches "SUP'COM".

export function normalizeText(str) {
  return String(str ?? '')
    .normalize('NFD') // split accented letters into base letter + combining mark
    .replace(/[\u0300-\u036f]/g, '') // drop the combining marks (é -> e, ç -> c)
    .toLowerCase()
    .replace(/['‘’]/g, '') // SUP'COM is typed "supcom"
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');
}

/** True if `word` occurs in `text` without continuing a previous word or number. */
function startsAWord(text, word) {
  const glue = /^\d/.test(word) ? /\d/ : /[a-z]/;
  for (let i = text.indexOf(word); i !== -1; i = text.indexOf(word, i + 1)) {
    if (i === 0 || !glue.test(text[i - 1])) return true;
  }
  return false;
}

/**
 * True when every word of the query is found in one of the fields, in any
 * order: "ds analyse" finds a "DS" whose title is about "Analyse".
 *
 * Words of one or two characters ("ds", "tp") must start a word, otherwise they
 * match inside unrelated words. Apostrophes are optional: "supcom" finds
 * "Sup'Com".
 */
export function matchesAllWords(query, ...fields) {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  // each field twice: apostrophe as a word break, then removed (as normalizeText does)
  const spaced = fields.map((f) => normalizeText(String(f ?? '').replace(/['‘’]/g, ' ')));
  const haystack = [...spaced, ...fields.map(normalizeText)].join(' ');
  return words.every((w) => (w.length > 2 ? haystack.includes(w) : startsAWord(haystack, w)));
}
