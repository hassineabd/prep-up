// Fermer un <dialog> d'un clic sur son fond, et seulement là. Le `click` seul ne
// suffit pas : il part aussi de la marge intérieure de la fenêtre (cible = le
// dialog lui-même), et d'une sélection commencée dans un champ et relâchée
// dehors. Dans les deux cas la fenêtre disparaissait en pleine saisie.

export function horsCadre(cadre, x, y) {
  return x < cadre.left || x > cadre.right || y < cadre.top || y > cadre.bottom;
}

export function fermerSurLeFond(dlg) {
  let appuiSurLeFond = false;
  const surLeFond = (e) =>
    e.target === dlg && horsCadre(dlg.getBoundingClientRect(), e.clientX, e.clientY);

  dlg.addEventListener('pointerdown', (e) => {
    appuiSurLeFond = surLeFond(e);
  });
  dlg.addEventListener('click', (e) => {
    if (appuiSurLeFond && surLeFond(e)) dlg.close();
    appuiSurLeFond = false;
  });
}
