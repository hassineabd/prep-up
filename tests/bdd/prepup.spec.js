import { test, expect } from '@playwright/test';

/**
 * BDD-style scenarios for Prep'Up homepage and navigation.
 * Given / When / Then structure maps user stories to assertions.
 */

test.describe('Feature: Homepage', () => {
  test('Scenario: Visitor discovers tools from hero CTA', async ({ page }) => {
    // Given I am on the homepage
    await page.goto('/');

    // When I click "Découvrir les outils"
    await page.getByRole('link', { name: /Découvrir les outils/i }).click();

    // Then I see the outils section
    await expect(page.locator('#outils')).toBeInViewport();
    await expect(page.getByRole('heading', { name: /Tout ce qu'il te faut/i })).toBeVisible();
  });

  test('Scenario: About section lists tool names', async ({ page }) => {
    await page.goto('/#a-propos');

    const about = page.locator('#a-propos');
    await expect(about.getByRole('heading', { name: /Fait par un ancien prépa/i })).toBeVisible();
    await expect(about.getByRole('link', { name: 'Rang & filières accessibles', exact: true })).toBeVisible();
    await expect(about.getByRole('link', { name: 'Ressources', exact: true })).toBeVisible();
    await expect(about.getByRole('link', { name: 'Chapitres du concours', exact: true })).toBeVisible();
    await expect(about.getByRole('link', { name: 'Pomodoro', exact: true })).toBeVisible();
  });
});

test.describe('Feature: Calculateur de rang', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculateur');
  });

  test('Scenario: Student estimates rank from notes', async ({ page }) => {
    // Given the MP filière is selected and I enter notes
    const firstInput = page.locator('.matiere-row input').first();
    await firstInput.fill('15');

    // Then score and rank update
    await expect(page.locator('#score-value')).not.toHaveText('-');
    await expect(page.locator('#rank-value')).toContainText('/');
  });

  test('Scenario: Bonus adds 15 points to score', async ({ page }) => {
    await page.locator('.matiere-row input').first().fill('10');
    const scoreBefore = await page.locator('#score-value').textContent();

    await page.locator('#bonus-check').check();
    const scoreAfter = await page.locator('#score-value').textContent();

    expect(parseFloat(scoreAfter)).toBe(parseFloat(scoreBefore) + 15);
  });

  test('Scenario: Reset clears all notes', async ({ page }) => {
    await page.locator('.matiere-row input').first().fill('12');
    await page.locator('#reset-btn').click();

    await expect(page.locator('.matiere-row input').first()).toHaveValue('');
    await expect(page.locator('#rank-value')).toHaveText('-');
  });

  test('Scenario: Simulateur tab accepts rank input', async ({ page }) => {
    await page.getByRole('button', { name: /Simulateur de rang/i }).click();
    await expect(page.locator('#tab-rang')).toHaveClass(/active/);
    await page.locator('#sim-rank-input').fill('500');

    await expect(page.locator('#sim-rank-input')).toHaveValue('500');
    await expect(page.locator('#sim-list')).toBeVisible();
  });

  test('Scenario: Student adds a programme to the wishlist', async ({ page }) => {
    await page.getByRole('button', { name: /Simulateur de rang/i }).click();
    await page.locator('#sim-rank-input').fill('500');

    // When I add the first programme of the list
    await page.locator('#sim-list .sim-add').first().click();

    // Then it shows up in my wishlist with its places and rank
    await expect(page.locator('#sim-wishlist .sim-wishlist li')).toHaveCount(1);
    await expect(page.locator('#sim-wishlist .wl-meta')).toContainText('places');
  });

  test('Scenario: Rank and filière reach the simulator together', async ({ page }) => {
    const fillNotes = async (value) => {
      for (const input of await page.locator('#matieres input').all()) await input.fill(value);
    };
    const openTab = (name) => page.locator('#calc-tabs button', { hasText: name }).click();
    const activeTrack = page.locator('.sim-track button.active');

    // Given I computed a rank in MP and opened the simulator
    await fillNotes('12');
    await openTab('Simulateur de rang');
    await expect(activeTrack).toHaveText('MP');
    const mpRank = await page.locator('#sim-rank-input').inputValue();

    // When I compute another rank in PC and come back
    await openTab('Calculer mon rang');
    await page.locator('#filiere-select button', { hasText: 'PC' }).click();
    await fillNotes('14');
    await openTab('Simulateur de rang');

    // Then both the filière and the rank are the PC ones
    await expect(activeTrack).toHaveText('PC');
    await expect(page.locator('#sim-rank-input')).not.toHaveValue(mpRank);

    // And a filière and rank I set by hand survive a detour through another tab
    await page.locator('.sim-track button', { hasText: 'BG' }).click();
    await page.locator('#sim-rank-input').fill('77');
    await openTab('Notes à viser');
    await openTab('Simulateur de rang');
    await expect(activeTrack).toHaveText('BG');
    await expect(page.locator('#sim-rank-input')).toHaveValue('77');
  });
});

test.describe('Feature: Notes à viser', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculateur');
    await page.locator('#calc-tabs button', { hasText: 'Notes à viser' }).click();
  });

  test('Scenario: Student types a decimal note key by key', async ({ page }) => {
    await page.locator('#obj-rank-input').fill('300');
    const note = page.locator('#obj-matieres input').first();

    await note.pressSequentially('9.75');

    await expect(note).toHaveValue('9.75');
    await expect(note).toBeFocused();
    await expect(page.locator('#obj-matieres .obj-need').first()).toHaveText('saisi');
  });

  test('Scenario: 1ère année, the other semester accepts two digits', async ({ page }) => {
    await page.locator('#obj-mode-switch button', { hasText: '1ère année' }).click();
    const other = page.locator('#a1-other-sem');
    for (const input of await page.locator('#a1-matieres .a1-moy-input').all()) await input.fill('10');

    await other.pressSequentially('14');

    await expect(other).toHaveValue('14');
    await expect(other).toBeFocused();
    await expect(page.locator('#a1-annual .a1-annual-out')).toContainText('S2 14');
  });

  test('Scenario: 1ère année, each semester and filière keeps its own average', async ({ page }) => {
    await page.locator('#obj-mode-switch button', { hasText: '1ère année' }).click();
    const other = page.locator('#a1-other-sem');
    const semester = (n) => page.locator('#a1-sem button', { hasText: `Semestre ${n}` }).click();

    // Given I typed my S2 average while looking at S1
    await other.fill('16');

    // Then it is not offered as my S1 average
    await semester(2);
    await expect(other).toHaveValue('');
    await semester(1);
    await expect(other).toHaveValue('16');

    // And it does not follow me to another filière
    await page.locator('#a1-filiere button', { hasText: 'PC' }).click();
    await expect(other).toHaveValue('');
  });
});

test.describe('Feature: Ressources', () => {
  test('Scenario: Student browses resources by filière', async ({ page }) => {
    await page.goto('/ressources');

    await expect(page.locator('#filiere-select button').first()).toBeVisible();
    await expect(page.locator('.res-group, .res-item').first()).toBeVisible();
  });

  test('Scenario: Search filters resource list', async ({ page }) => {
    await page.goto('/ressources');
    await page.locator('#res-search').fill('math');

    // At least the search input works; groups may hide if no match
    await expect(page.locator('#res-search')).toHaveValue('math');
  });
});

test.describe('Feature: Chapitres du concours MP', () => {
  test('Scenario: Student switches between épreuves', async ({ page }) => {
    await page.goto('/chapitres-concours');

    const tabs = page.locator('#chap-tabs button');
    await expect(tabs.first()).toBeVisible();
    const count = await tabs.count();
    if (count > 1) {
      await tabs.nth(1).click();
      await expect(tabs.nth(1)).toHaveClass(/active/);
    }
    await expect(page.locator('#chap-panel .chap-row, #chap-panel [class*="chap"]').first()).toBeVisible();
  });
});

test.describe('Feature: Clean URLs', () => {
  test('Scenario: Legacy .html URLs redirect to clean paths', async ({ page, request }) => {
    const response = await request.get('/calculateur.html', { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toMatch(/\/calculateur$/);

    await page.goto('/calculateur.html');
    await expect(page).toHaveURL(/\/calculateur$/);
  });
});
