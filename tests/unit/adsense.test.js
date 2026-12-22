import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { urlsDuSitemap, urlsModifiees } from '../../scripts/indexnow-logic.mjs';
import { sansSondage } from '../../src/lib/feedback-logic.js';

const lire = (chemin) => readFileSync(resolve(__dirname, '../..', chemin), 'utf8');
const sitemap = urlsDuSitemap(lire('public/sitemap.xml'));
const vercel = JSON.parse(lire('vercel.json'));
const S = 'https://prep-upp.com';
const PAGES = ['confidentialite', 'mentions-legales'];

describe('pages légales', () => {
  it('get no micro-survey, unlike tool pages', () => {
    for (const chemin of ['/', '/confidentialite', '/confidentialite.html', '/mentions-legales/']) {
      expect(sansSondage(chemin), chemin).toBe(true);
    }
    for (const chemin of ['/calculateur', '/ressources', '/places-2026', '/apprendre-a-apprendre']) {
      expect(sansSondage(chemin), chemin).toBe(false);
    }
  });

  it('are served at their clean URL on Vercel, the .html address redirecting', () => {
    for (const page of PAGES) {
      expect(vercel.rewrites).toContainEqual({ source: `/${page}`, destination: `/${page}.html` });
      expect(vercel.redirects).toContainEqual({ source: `/${page}.html`, destination: `/${page}`, permanent: true });
    }
  });

  it('are announced to IndexNow when their file changes', () => {
    for (const page of PAGES) {
      expect(urlsModifiees([`${page}.html`], sitemap)).toEqual([`${S}/${page}`]);
    }
  });
});
