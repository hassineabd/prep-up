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

  test('1ère année : le TP de chimie se coche au semestre de son établissement', async ({ page }) => {
    await page.goto('/calculateur');
    await page.getByRole('button', { name: /Notes à viser/i }).click();
    await page.getByRole('button', { name: /1ère année/i }).click();

    const chimie = page.locator('#a1-matieres > *', { hasText: 'Chimie générale' }).first();
    const caseTp = chimie.getByRole('checkbox', { name: /avec TP/ });
    await expect(chimie).toContainText('TP au S1 ou au S2 selon l\'établissement');
    await chimie.getByRole('button', { name: /Détailler/ }).click();
    await expect(caseTp).not.toBeChecked();
    await caseTp.click();
    await expect(caseTp).toBeChecked();

    await page.locator('#a1-sem').getByRole('button', { name: 'Semestre 2' }).click();
    await chimie.getByRole('button', { name: /Détailler/ }).click();
    await expect(caseTp).not.toBeChecked();

    await page.locator('#a1-sem').getByRole('button', { name: 'Semestre 1' }).click();
    await expect(caseTp).toBeChecked();
  });

  test('la page des places trouve Polytechnique', async ({ page }) => {
    await page.goto('/places-2026');
    await page.locator('#places-search').fill('polytechnique');

    await expect(page.locator('#places-list')).toContainText('EPT - École Polytechnique de Tunisie');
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

const ongletCalculateur = (page, nom) => page.locator('#calc-tabs button', { hasText: nom }).click();

test.describe('Calculateur (petits bugs)', () => {
  test('« Notes à viser » suit la filière choisie dans le calculateur', async ({ page }) => {
    await page.goto('/calculateur');
    await page.locator('#filiere-select').getByRole('button', { name: 'PC', exact: true }).click();
    await ongletCalculateur(page, 'Notes à viser');

    await expect(page.locator('#obj-filiere-select button.active')).toHaveText('PC');

    // un choix fait dans cet onglet reste tant que le calculateur ne change pas
    await page.locator('#obj-filiere-select').getByRole('button', { name: 'BG' }).click();
    await ongletCalculateur(page, 'Calculer mon rang');
    await ongletCalculateur(page, 'Notes à viser');
    await expect(page.locator('#obj-filiere-select button.active')).toHaveText('BG');
  });

  test('session 2020 : une école proposée donne bien des notes', async ({ page }) => {
    await page.goto('/calculateur');
    await ongletCalculateur(page, 'Notes à viser');
    await page.locator('#obj-year-select').getByRole('button', { name: '2020' }).click();
    await page.locator('#obj-school-dd .sim-dd-btn').click();
    await page.locator('#obj-school-dd .sim-dd-option', { hasText: 'Génie Mécanique · rang 1399' }).click();

    await expect(page.locator('#obj-moy-value')).not.toHaveText('-');
    await expect(page.locator('#obj-school-dd .sim-dd-btn')).toContainText('Génie Mécanique');
  });

  test('1ère année : une moyenne visée hors bornes est signalée', async ({ page }) => {
    await page.goto('/calculateur');
    await ongletCalculateur(page, 'Notes à viser');
    await page.getByRole('button', { name: /1ère année/i }).click();
    const visee = page.locator('#a1-target');

    await visee.fill('25');
    await expect(visee).toHaveClass(/invalid/);
    await visee.fill('12');
    await expect(visee).not.toHaveClass(/invalid/);
  });

  test('les onglets tiennent à 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/calculateur');
    await page.evaluate(() => document.fonts.ready);
    for (const nom of ['Calculer mon rang', 'Simulateur de rang', 'Notes à viser']) {
      await ongletCalculateur(page, nom);
      const depasse = await page.locator('#calc-tabs').evaluate((barre) => {
        const fin = barre.getBoundingClientRect().right;
        return [...barre.children].some((b) => b.getBoundingClientRect().right > fin + 0.5 || b.scrollWidth > b.clientWidth);
      });
      expect(depasse, nom).toBe(false);
    }
  });

  test('« supcom » trouve SUP’COM dans les places', async ({ page }) => {
    await page.goto('/places-2026');
    await page.locator('#places-search').fill('supcom');

    await expect(page.locator('#places-list')).toContainText(/SUP.COM/i);
  });
});

test.describe('Clavier', () => {
  async function entree(bouton) {
    await bouton.focus();
    await bouton.press('Enter');
    await expect(bouton).toBeFocused();
  }

  test('le focus reste sur le filtre activé', async ({ page }) => {
    await page.goto('/calculateur');
    await ongletCalculateur(page, 'Simulateur de rang');
    await entree(page.locator('#sim-controls .sim-chip', { hasText: 'Hors de portée' }));

    await page.goto('/ressources');
    await entree(page.locator('#filiere-select button', { hasText: 'PC' }));

    await page.goto('/chapitres-concours');
    await entree(page.locator('#chap-filieres button', { hasText: 'PC' }));

    await page.goto('/places-2026');
    await entree(page.locator('#filiere-select button', { hasText: 'PC' }));

    await page.goto('/calculateur');
    await entree(page.locator('#filiere-select button', { hasText: 'PC' }));
    await ongletCalculateur(page, 'Notes à viser');
    await entree(page.locator('#obj-year-select button', { hasText: '2024' }));
    await page.getByRole('button', { name: /1ère année/i }).click();
    await entree(page.locator('#a1-sem button', { hasText: 'Semestre 2' }));
  });

  test('Échap ferme le menu Université et rend le focus', async ({ page }) => {
    await page.goto('/calculateur');
    await ongletCalculateur(page, 'Simulateur de rang');
    const bouton = page.locator('#sim-controls .sim-dd-btn');
    await bouton.focus();
    await bouton.press('Enter');
    await expect(page.locator('#sim-controls .sim-dropdown')).toHaveClass(/open/);

    await page.keyboard.press('Escape');

    await expect(page.locator('#sim-controls .sim-dropdown')).not.toHaveClass(/open/);
    await expect(bouton).toBeFocused();
  });
});

test.describe('Deux onglets et dates', () => {
  async function ajouter(page, nom) {
    await page.locator('#aa-plan-nom').fill(nom);
    await page.locator('#aa-plan-form button[type="submit"]').click();
  }

  test('le planificateur garde les chapitres des deux onglets', async ({ context, page }) => {
    await page.goto('/apprendre-a-apprendre');
    const autre = await context.newPage();
    await autre.goto('/apprendre-a-apprendre');

    await ajouter(page, 'Séries entières');
    await ajouter(autre, 'Intégrales généralisées');
    await page.reload();

    await expect(page.locator('#aa-plan-liste')).toContainText('Séries entières');
    await expect(page.locator('#aa-plan-liste')).toContainText('Intégrales généralisées');
  });

  test('les favoris des deux onglets sont gardés', async ({ context, page }) => {
    const etoiles = (p) => p.locator('#res-list .res-fav');
    const autre = await context.newPage();
    for (const p of [page, autre]) {
      await p.goto('/ressources');
    }
    await etoiles(page).nth(0).click();
    await etoiles(autre).nth(1).click();

    const gardes = await page.evaluate(() => JSON.parse(localStorage.getItem('prepup:favoris')).length);
    expect(gardes).toBe(2);
  });

  test('la date proposée suit le jour quand la page reste ouverte', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-21T23:50:00') });
    await page.goto('/apprendre-a-apprendre');
    await expect(page.locator('#aa-plan-date')).toHaveValue('2026-12-21');

    await page.clock.setFixedTime(new Date('2026-12-22T00:10:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

    await expect(page.locator('#aa-plan-date')).toHaveValue('2026-12-22');
  });
});

test.describe('Formulaires (petits bugs)', () => {
  test('micro-sondage : un envoi refusé garde le texte', async ({ page }) => {
    await repondre(page, 'false');
    await page.goto('/ressources');
    const sondage = page.locator('.fb-poll');
    await sondage.getByRole('button', { name: 'Non' }).click();
    await page.locator('#fb-poll-raison').fill('Il manque les TD de thermo.');
    await sondage.getByRole('button', { name: 'Envoyer' }).click();

    await expect(sondage).toContainText('L’envoi a échoué');
    await expect(page.locator('#fb-poll-raison')).toHaveValue('Il manque les TD de thermo.');
    await expect(sondage.getByRole('button', { name: 'Envoyer' })).toBeEnabled();
  });

  test('proposition : un fichier texte est refusé, l’erreur de titre s’efface en tapant', async ({ page }) => {
    await page.goto('/ressources');
    await page.locator('#submit-link').click();
    await page.locator('#modal-submit').click();
    await expect(page.locator('#submit-error')).toBeVisible();

    await page.locator('#submit-titre').fill('TD Analyse');
    await expect(page.locator('#submit-error')).toBeHidden();

    await page.locator('#submit-fichier').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes') });
    await page.locator('#modal-submit').click();
    await expect(page.locator('#submit-error')).toContainText('PDF');
  });
});

test.describe('Accueil et mise en page', () => {
  test.describe('sans JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('les blocs de l’accueil sont visibles', async ({ page }) => {
      await page.goto('/');
      const opacites = await page.locator('.reveal').evaluateAll((blocs) => blocs.map((b) => getComputedStyle(b).opacity));
      expect(opacites.length).toBeGreaterThan(0);
      expect(new Set(opacites)).toEqual(new Set(['1']));
    });
  });

  test('Pomodoro 60 min, et la FAQ déclarée est la FAQ affichée', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.hero-visual')).toContainText('60:00');

    const { declarees, affichees } = await page.evaluate(() => {
      const graphe = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
      const propre = (t) => t.replace(/\s+/g, ' ').trim();
      const textes = (sel) => [...document.querySelectorAll(sel)].map((e) => propre(e.textContent));
      const questions = textes('#faq dt');
      const reponses = textes('#faq dd');
      return {
        declarees: graphe.find((n) => n['@type'] === 'FAQPage').mainEntity.map((q) => [propre(q.name), propre(q.acceptedAnswer.text)]),
        affichees: questions.map((q, i) => [q, reponses[i]]),
      };
    });
    expect(declarees).toEqual(affichees);
  });

  test('« Prep’Up » s’écrit en un seul mot dans l’en-tête', async ({ page }) => {
    await page.goto('/ressources');
    await page.evaluate(() => document.fonts.ready);
    const ecart = await page.locator('header.site .brand').evaluate((marque) => {
      const span = marque.querySelector('span');
      const plage = document.createRange();
      plage.selectNodeContents(span.previousSibling);
      return span.getBoundingClientRect().left - plage.getBoundingClientRect().right;
    });
    expect(Math.abs(ecart)).toBeLessThan(1);
  });

  test('l’étoile des favoris reste sur la ligne du titre sur ordinateur', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/ressources');
    await page.evaluate(() => document.fonts.ready);
    const renvoyees = await page.locator('#res-list .res-item.live').evaluateAll((lignes) => lignes.filter((l) => {
      const titre = l.querySelector('.res-name').getBoundingClientRect();
      const etoile = l.querySelector('.res-fav').getBoundingClientRect();
      return etoile.top >= titre.bottom;
    }).length);
    expect(renvoyees).toBe(0);
  });

  test('le champ date a la même hauteur que le champ voisin', async ({ page }) => {
    await page.goto('/apprendre-a-apprendre');
    const date = await page.locator('#aa-plan-date').boundingBox();
    const nom = await page.locator('#aa-plan-nom').boundingBox();
    expect(Math.abs(date.height - nom.height)).toBeLessThanOrEqual(3);
  });
});

test.describe('Navigateur intégré', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/128 Mobile Safari/537.36 Instagram 350.0' });

  test('le bandeau écrit « d’Instagram »', async ({ page }) => {
    await page.goto('/ressources');
    await expect(page.locator('body')).toContainText("dans le navigateur d'Instagram.");
  });
});

test.describe('Les quatre choix', () => {
  test('1ère année : avec les seuls « Tests », pas d’« objectif atteint »', async ({ page }) => {
    await page.goto('/calculateur');
    await ongletCalculateur(page, 'Notes à viser');
    await page.getByRole('button', { name: /1ère année/i }).click();
    await page.locator('#a1-target').fill('12');
    const matieres = page.locator('#a1-matieres > *');
    for (let i = 0; i < await matieres.count(); i += 1) {
      await matieres.nth(i).getByRole('button', { name: /Détailler/ }).click();
      await matieres.nth(i).locator('.a1-cell input').first().fill('15');
    }

    await expect(page.locator('#a1-verdict')).toContainText('incomplètes');
    await expect(page.locator('#a1-verdict')).not.toContainText('objectif atteint');
  });

  test('chaque filière a sa liste de vœux', async ({ page }) => {
    const filiere = (nom) => page.locator('#sim-controls .sim-track button', { hasText: nom }).click();
    const voeux = page.locator('#sim-wishlist .sim-wishlist li');
    await page.goto('/calculateur');
    await ongletCalculateur(page, 'Simulateur de rang');
    await page.locator('#sim-rank-input').fill('300');
    await page.locator('#sim-list .sim-add').first().click();
    await expect(page.locator('.sim-wishlist-title')).toContainText('Mes vœux MP');

    await filiere('BG');
    await expect(voeux).toHaveCount(0);
    await filiere('MP');
    await expect(voeux).toHaveCount(1);
  });

  for (const [mouvement, duree] of [['no-preference', 0.24], ['reduce', 0.001]]) {
    test(`le dépliant des chapitres dure ${duree} s (mouvement : ${mouvement})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: mouvement });
      await page.goto('/chapitres-concours');
      const bouton = page.locator('#chap-panel .chap-toggle').first();
      const panneau = page.locator('#chap-panel .chap-detail').first();
      await expect(bouton).toBeVisible();
      const secondes = await panneau.evaluate((p) => new Promise((resolve) => {
        const bloc = p.querySelector('.chap-detail-box');
        bloc.addEventListener('animationstart', () => resolve(parseFloat(getComputedStyle(bloc).animationDuration)), { once: true });
        document.querySelector('#chap-panel .chap-toggle').click();
      }));
      expect(secondes).toBeCloseTo(duree, 3);

      // et il se referme, même réduit à 1 ms
      await expect(panneau).not.toHaveClass(/is-animating/);
      await bouton.click();
      await expect(panneau).not.toHaveClass(/open/);
    });
  }
});
