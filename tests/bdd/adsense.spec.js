import { test, expect } from '@playwright/test';

/**
 * Pages exigées ou recommandées pour Google AdSense : confidentialité et
 * mentions légales, leurs liens de pied de page, leur référencement.
 */

const PAGES_LEGALES = [
  { chemin: '/confidentialite', titre: /Confidentialité et cookies/ },
  { chemin: '/mentions-legales', titre: /Mentions légales et droits d'auteur/ },
];

const TOUTES_LES_PAGES = [
  '/',
  '/calculateur',
  '/ressources',
  '/places-2026',
  '/chapitres-concours',
  '/apprendre-a-apprendre',
  '/confidentialite',
  '/mentions-legales',
];

// Liens exigés par les règles de Google (AdSense 1348695, Publisher Policies
// 10437794 et règlement sur le consentement), plus les politiques des prestataires.
const LIENS_CONFIDENTIALITE = [
  'https://www.google.com/settings/ads',
  'http://www.aboutads.info/choices/',
  'https://policies.google.com/technologies/partner-sites',
  'https://business.safety.google/privacy/',
  'https://policies.google.com/technologies/ads',
  'https://vercel.com/legal/privacy-notice',
  'https://formsubmit.co/privacy.pdf',
];

const CODE_PUBLICITAIRE = /adsbygoogle|googlesyndication|doubleclick|googleadservices|fundingchoices|ca-pub-|google-adsense-account/i;

for (const { chemin, titre } of PAGES_LEGALES) {
  test.describe(`Feature: ${chemin}`, () => {
    test('Scenario: Page is served at its clean URL', async ({ page }) => {
      const reponse = await page.goto(chemin);
      expect(reponse.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      await expect(page).toHaveTitle(titre);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://prep-upp.com${chemin}`);
    });

    test('Scenario: The .html address redirects', async ({ page, request }) => {
      const reponse = await request.get(`${chemin}.html`, { maxRedirects: 0 });
      expect(reponse.status()).toBe(301);
      expect(reponse.headers().location).toBe(chemin);

      await page.goto(`${chemin}.html`);
      await expect(page).toHaveURL(new RegExp(`${chemin}$`));
    });

    test('Scenario: Text is readable without scrolling tricks', async ({ page }) => {
      await page.goto(chemin);
      // Aucun bloc ne doit attendre le fondu au défilement de src/ui.js.
      await expect.poll(() => page.locator('main > *').evaluateAll(
        (blocs) => blocs.filter((b) => b.classList.contains('reveal') || getComputedStyle(b).opacity !== '1').length,
      )).toBe(0);
    });

    test('Scenario: No em dash and no placeholder left', async ({ page }) => {
      await page.goto(chemin);
      await expect(page.locator('.fb-fab')).toBeVisible();
      const texte = await page.locator('body').innerText();
      expect(texte).not.toMatch(/—/);
      expect(texte).not.toMatch(/[[\]]|à compléter|à confirmer/i);
      for (const meta of await page.locator('head meta[content]').evaluateAll((m) => m.map((e) => e.content))) {
        expect(meta).not.toMatch(/—/);
      }
    });

    test('Scenario: "Une idée ?" stays, the micro-survey does not appear', async ({ page }) => {
      await page.goto(chemin);
      // La pastille et le sondage sont posés par le même script, dans la foulée.
      await expect(page.locator('.fb-fab')).toBeVisible();
      await expect(page.locator('.fb-poll')).toHaveCount(0);
    });

    test('Scenario: No advertising code or advertising request', async ({ page, request }) => {
      const demandes = [];
      page.on('request', (r) => demandes.push(r.url()));
      await page.goto(chemin, { waitUntil: 'load' });
      await expect(page.locator('.fb-fab')).toBeVisible();

      expect(await (await request.get(chemin)).text()).not.toMatch(CODE_PUBLICITAIRE);
      expect(await page.content()).not.toMatch(CODE_PUBLICITAIRE);
      expect(demandes.filter((u) => CODE_PUBLICITAIRE.test(u))).toEqual([]);
    });

    test('Scenario: Email opens Gmail compose in a new tab, like on the homepage', async ({ page, request }) => {
      await page.goto(chemin);
      const liens = page.locator('main a[data-courriel]');
      await expect(liens).toHaveCount(2);
      for (const lien of await liens.all()) {
        await expect(lien).toHaveText('contact.prep.upp@gmail.com');
        await expect(lien).toHaveAttribute('href', 'https://mail.google.com/mail/?view=cm&fs=1&to=contact.prep.upp%40gmail.com');
        await expect(lien).toHaveAttribute('target', '_blank');
      }
      await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
      // Comme sur l'accueil : pas d'adresse en clair dans le HTML servi.
      expect(await (await request.get(chemin)).text()).not.toContain('contact.prep.upp@gmail.com');
      await expect(page.locator('main a[href="https://www.instagram.com/prep__upp/"]')).toBeVisible();
    });
  });
}

test.describe('Feature: Privacy policy content', () => {
  test('Scenario: Every link Google requires is there', async ({ page }) => {
    await page.goto('/confidentialite');
    for (const url of LIENS_CONFIDENTIALITE) {
      await expect(page.locator(`main a[href="${url}"]`), url).toBeVisible();
    }
  });

  test('Scenario: Ads are announced as possible, with cookies, web beacons and IP', async ({ page }) => {
    await page.goto('/confidentialite');
    const texte = await page.locator('main').innerText();
    expect(texte).toContain('Prep\'Up peut afficher des annonces avec Google AdSense');
    expect(texte).not.toMatch(/Prep'Up affiche/);
    expect(texte).toMatch(/fournisseurs tiers, dont Google, utilisent des cookies/);
    expect(texte).toMatch(/visites passées sur ce site ou sur d'autres/);
    expect(texte).toMatch(/Google et ses partenaires font ce choix grâce aux cookies publicitaires/);
    expect(texte).toMatch(/déposer et lire des cookies/);
    expect(texte).toMatch(/web beacons/);
    expect(texte).toMatch(/adresse IP/);
    expect(texte).toContain('Mise à jour : 21 décembre 2026');
  });
});

test.describe('Feature: Legal notice content', () => {
  test('Scenario: Publisher, host and takedown request are stated', async ({ page }) => {
    await page.goto('/mentions-legales');
    const main = page.locator('main');
    await expect(main).toContainText('Prep\'Up, fait par Rayen, passé par la prépa.');
    await expect(main).toContainText('Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis.');
    await expect(main).toContainText('Les résultats sont indicatifs');
    await expect(main).toContainText('Ils appartiennent à leurs auteurs.');
    await expect(main).toContainText('Demander un retrait');
    await expect(main).toContainText('Envoie seulement ce que tu as le droit de partager.');
    await expect(main).not.toContainText(/indépendant/i);
  });
});

test.describe('Feature: Footer links', () => {
  for (const chemin of TOUTES_LES_PAGES) {
    test(`Scenario: ${chemin} links to both legal pages`, async ({ page }) => {
      await page.goto(chemin);
      const pied = page.locator('.site-footer');
      await expect(pied.getByRole('link', { name: 'Confidentialité', exact: true })).toHaveAttribute('href', '/confidentialite');
      await expect(pied.getByRole('link', { name: 'Mentions légales', exact: true })).toHaveAttribute('href', '/mentions-legales');
    });
  }

  test('Scenario: Footer links are translated in Arabic', async ({ page }) => {
    await page.goto('/apprendre-a-apprendre?lang=ar');
    const pied = page.locator('.site-footer');
    await expect(pied.locator('a[href="/confidentialite"]')).toHaveText('سياسة الخصوصية');
    await expect(pied.locator('a[href="/mentions-legales"]')).toHaveText('الإشعارات القانونية');
  });
});

test.describe('Feature: Indexing files', () => {
  test('Scenario: Sitemap and llms.txt list both pages', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    const llms = await (await request.get('/llms.txt')).text();
    for (const { chemin } of PAGES_LEGALES) {
      expect(sitemap).toContain(`<loc>https://prep-upp.com${chemin}</loc>`);
      expect(llms).toContain(`https://prep-upp.com${chemin}`);
    }
  });
});
