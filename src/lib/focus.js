// Les filtres se redessinent en entier : le bouton qu'on vient d'activer au
// clavier est détruit et le focus retombe sur la page. On le rend à son double,
// reconnu à sa place parmi les éléments du même conteneur.

const FOCUSABLES = 'button, input, select, textarea, a[href], summary';

export function garderLeFocus(conteneurs, rendre) {
  let actif = document.activeElement;
  // une option de menu déroulant : le menu se referme, on vise son bouton
  actif = actif?.closest('.sim-dropdown')?.querySelector('.sim-dd-btn') ?? actif;
  const conteneur = conteneurs.find((c) => c && actif && c.contains(actif));
  const place = conteneur ? [...conteneur.querySelectorAll(FOCUSABLES)].indexOf(actif) : -1;
  rendre();
  if (place >= 0) conteneur.querySelectorAll(FOCUSABLES)[place]?.focus({ preventScroll: true });
}
