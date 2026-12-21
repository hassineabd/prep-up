import { test, expect } from '@playwright/test';

/**
 * Un scénario par bug corrigé, pour qu'il ne revienne pas.
 * Les formulaires envoient de vrais mails : aucune requête ne doit sortir.
 */

const FORMSUBMIT = /formsubmit\.co/i;

test.beforeEach(async ({ page }) => {
  await page.route(FORMSUBMIT, (route) => route.abort());
});

// Répond à la place de FormSubmit.
function repondre(page, success) {
  return page.route(FORMSUBMIT, (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ success }),
  }));
}

async function ouvrirIdee(page) {
  // la pastille flotte en permanence : Playwright ne la voit jamais « stable »
  await page.getByRole('button', { name: 'Une idée ? Donner ton avis' }).click({ force: true });
  await expect(page.locator('#fb-modal')).toBeVisible();
}

async function envoyerIdee(page) {
  await page.locator('#fb-message').fill('Un message assez long pour passer.');
  await page.locator('#fb-modal').getByRole('button', { name: 'Envoyer' }).click();
}

test.describe('Calculateur et places', () => {
  test('notes effacées : le simulateur ne reprend pas l’ancien rang', async ({ page }) => {
    await page.goto('/calculateur');
    await page.locator('.matiere-row input').first().fill('15');
    await expect(page.locator('#rank-value')).toContainText('/');
    await page.locator('#reset-btn').click();
    await page.getByRole('button', { name: /Simulateur de rang/i }).click();

    await expect(page.locator('#sim-rank-input')).toHaveValue('');
  });

  test('notes effacées après une visite au simulateur : le rang calculé s’efface aussi', async ({ page }) => {
    const onglet = (nom) => page.locator('#calc-tabs button', { hasText: nom }).click();
    await page.goto('/calculateur');
    await page.locator('.matiere-row input').first().fill('15');
    await onglet('Simulateur de rang');
    await expect(page.locator('#sim-rank-input')).not.toHaveValue('');

    await onglet('Calculer mon rang');
    await page.locator('#reset-btn').click();
    await page.locator('#go-simulateur').click();

    await expect(page.locator('#sim-rank-input')).toHaveValue('');
  });

  test('changer de filière ne laisse pas un filtre d’école qui vide la liste', async ({ page }) => {
    await page.goto('/calculateur');
    await page.getByRole('button', { name: /Simulateur de rang/i }).click();
    await page.locator('#sim-rank-input').fill('300');
    const ecole = page.locator('#sim-controls .sim-dd-btn');
    await ecole.click();
    await page.locator('#sim-controls .sim-dd-option', { hasText: 'ENIT' }).first().click();

    await page.getByRole('button', { name: /Calculer mon rang/i }).click();
    await page.locator('#filiere-select').getByRole('button', { name: 'BG' }).click();
    await page.locator('.matiere-row input').first().fill('15');
    await page.locator('#go-simulateur').click();
    await page.locator('#sim-controls').getByRole('button', { name: 'Tous', exact: true }).click();

    await expect(ecole).toContainText('Toutes les universités');
    await expect(page.locator('#sim-list')).not.toContainText('Aucun programme');
  });

  test('1ère année : au S1, un TP du semestre 2 n’est pas coché', async ({ page }) => {
    await page.goto('/calculateur');
    await page.getByRole('button', { name: /Notes à viser/i }).click();
    await page.getByRole('button', { name: /1ère année/i }).click();

    const chimie = page.locator('#a1-matieres > *', { hasText: 'Chimie générale' }).first();
    await chimie.getByRole('button', { name: /Détailler/ }).click();
    await expect(chimie.getByRole('checkbox', { name: /avec TP/ })).not.toBeChecked();

    await page.locator('#a1-sem').getByRole('button', { name: 'Semestre 2' }).click();
    await chimie.getByRole('button', { name: /Détailler/ }).click();
    await expect(chimie.getByRole('checkbox', { name: /avec TP/ })).toBeChecked();
  });

  test('la page des places trouve Polytechnique', async ({ page }) => {
    await page.goto('/places-2026');
    await page.locator('#places-search').fill('polytechnique');

    await expect(page.locator('#places-list')).toContainText('EPT - École Tunisienne des Techniques (Polytechnique)');
  });
});

test.describe('Formulaires', () => {
  test('un vote du sondage n’empêche pas d’envoyer une idée juste après', async ({ page }) => {
    await repondre(page, 'true');
    await page.goto('/ressources');

    const vote = page.waitForResponse(FORMSUBMIT);
    await page.locator('.fb-poll').getByRole('button', { name: 'Oui' }).click();
    await vote;

    await ouvrirIdee(page);
    await envoyerIdee(page);
    await expect(page.locator('#fb-modal .submit-thanks')).toBeVisible();
  });

  test('un refus de FormSubmit affiche une erreur sur « Une idée ? »', async ({ page }) => {
    await repondre(page, 'false');
    await page.goto('/ressources');
    await ouvrirIdee(page);
    await envoyerIdee(page);

    await expect(page.locator('#fb-error')).toContainText('L’envoi a échoué');
    await expect(page.locator('#fb-modal .submit-thanks')).toHaveCount(0);
  });

  test('un refus de FormSubmit affiche une erreur sur la proposition', async ({ page }) => {
    await repondre(page, 'false');
    await page.goto('/ressources');
    await page.locator('#submit-link').click();
    await page.locator('#submit-titre').fill('TD Analyse : suites');
    await page.locator('#submit-lien').fill('https://drive.google.com/file/d/abc/view');
    await page.locator('#modal-submit').click();

    await expect(page.locator('#submit-error')).toContainText('échoué');
    await expect(page.locator('.submit-card .submit-thanks')).toHaveCount(0);
  });

  test('rouvrir la proposition garde la filière et l’année choisies', async ({ page }) => {
    await page.goto('/ressources');
    await page.locator('#submit-link').click();
    await page.locator('#submit-filiere').selectOption('BG');
    await page.locator('#submit-annee').selectOption('2ème année');
    await page.locator('#modal-cancel').click();
    await page.locator('#submit-link').click();

    await expect(page.locator('#submit-filiere')).toHaveValue('BG');
    await expect(page.locator('#submit-annee')).toHaveValue('2ème année');
  });

  for (const [nom, ouvrir, selecteur, champ] of [
    ['la proposition', (page) => page.locator('#submit-link').click(), '#submit-modal', '#submit-titre'],
    ['« Une idée ? »', ouvrirIdee, '#fb-modal', '#fb-message'],
  ]) {
    test(`${nom} ne se ferme que d’un clic sur le fond`, async ({ page }) => {
      await page.goto('/ressources');
      await ouvrir(page);
      const fenetre = page.locator(selecteur);
      const cadre = await fenetre.boundingBox();

      // marge intérieure
      await page.mouse.click(cadre.x + 4, cadre.y + cadre.height / 2);
      await expect(fenetre).toBeVisible();

      // sélection qui commence dans le champ et finit dehors
      const saisie = await page.locator(champ).boundingBox();
      await page.mouse.move(saisie.x + saisie.width / 2, saisie.y + saisie.height / 2);
      await page.mouse.down();
      await page.mouse.move(2, 2, { steps: 5 });
      await page.mouse.up();
      await expect(fenetre).toBeVisible();

      await page.mouse.click(2, 2);
      await expect(fenetre).toBeHidden();
    });
  }
});

test.describe('Affichage', () => {
  test('une longue liste de favoris reste visible sur petit écran', async ({ page }) => {
    await page.addInitScript(() => {
      const favoris = Array.from({ length: 90 }, (_, i) => ({
        url: `https://drive.google.com/file/d/favori-${i}/view`,
        titre: `Analyse - Suites et séries numériques - TD corrigé n°${i} - MP`,
        type: 'PDF',
        matiere: 'Mathématiques',
        filiere: 'MP',
        annee: '1ère année',
      }));
      localStorage.setItem('prepup:favoris', JSON.stringify(favoris));
    });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/ressources');
    await page.getByRole('button', { name: /Favoris/ }).click();

    const liste = page.locator('#res-list .res-group');
    await liste.evaluate((el) => el.scrollIntoView());
    await expect(liste).toHaveClass(/visible/);
  });

  for (const largeur of [768, 900, 1024, 1280, 1440]) {
    test(`aucune carte de l’accueil n’en masque une autre à ${largeur} px`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await page.goto('/');
      // le flottement animé est coupé : on juge la mise en page
      await page.addStyleTag({ content: '.float-card { animation: none !important; transform: none !important; }' });
      await page.evaluate(() => document.fonts.ready);
      const masques = await page.locator('.float-card').evaluateAll((cartes) => {
        const dessus = (i, j) => {
          const [a, b] = [i, j].map((k) => Number(getComputedStyle(cartes[k]).zIndex));
          return a === b ? i > j : a > b;
        };
        const lignes = (carte) => [...carte.querySelectorAll('.fc-label, .fc-value, .fc-sub')].flatMap((el) => {
          const plage = document.createRange();
          plage.selectNodeContents(el);
          return [...plage.getClientRects()];
        });
        const trouves = [];
        cartes.forEach((carte, i) => cartes.forEach((autre, j) => {
          if (i === j || !dessus(i, j)) return;
          const c = carte.getBoundingClientRect();
          const cache = lignes(autre).some((t) =>
            c.left < t.right - 1 && t.left < c.right - 1 && c.top < t.bottom - 1 && t.top < c.bottom - 1);
          if (cache) trouves.push(`${i + 1} sur ${j + 1}`);
        }));
        return trouves;
      });

      expect(masques).toEqual([]);
    });
  }

  test('en arabe, le nom du site et les blocs en français gardent leur sens', async ({ page }) => {
    await page.goto('/apprendre-a-apprendre?lang=ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    const logo = await page.locator('header.site .brand-logo').boundingBox();
    const texte = await page.locator('header.site .brand span').boundingBox();
    expect(logo.x).toBeLessThan(texte.x);
    await expect(page.locator('.fb-fab')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('.fb-poll')).toHaveAttribute('dir', 'ltr');
  });
});

test.describe('Thème', () => {
  test.use({ colorScheme: 'light' });

  test('les pages restent sombres avant le chargement des scripts', async ({ page }) => {
    await page.route('**/*.js', (route) => route.abort());
    for (const chemin of ['/', '/calculateur', '/chapitres-concours', '/places-2026', '/ressources', '/apprendre-a-apprendre']) {
      await page.goto(chemin);
      await expect(page.locator('html'), chemin).toHaveAttribute('data-theme', 'dark');
    }
  });
});
