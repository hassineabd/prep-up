// Bouton de retour, présent sur toutes les pages, et micro-sondage de bas de
// page. Les deux envoient vers la même adresse que les propositions de
// ressources, via FormSubmit.
//
// Tout est construit en JS plutôt qu'écrit dans les cinq pages : c'est un
// contrôle client, inutile à un robot d'indexation, et une seule définition
// évite que les pages divergent. Le prerender ne l'émet pas, pour la même
// raison que les étoiles de favori des ressources.
//
// La croix de la pastille la masque pour la vue en cours seulement : elle
// revient au rechargement. Le micro-sondage, lui, ne se pose ni sur
// l'accueil ni sur les pages légales. Le pied de page est réservé aux outils
// du site : pas de lien « Une idée ? » à côté d'eux.

import { iconEl } from './icons.js';
import { endpointAjax, envoiRefuse } from './lib/contact.js';
import { fermerSurLeFond } from './lib/dialog.js';
import {
  MAX_MESSAGE,
  TYPES,
  clePage,
  contexte,
  peutEnvoyer,
  sansSondage,
  urlSansPisteurs,
  validerRetour,
} from './lib/feedback-logic.js';
import { appliIntegree } from './lib/navigateur-integre.js';

const CLE_DERNIER = 'pu-feedback-dernier';

// localStorage jette en navigation privée et quand les cookies sont bloqués :
// le bouton doit marcher quand même, il perd juste sa mémoire.
function lire(cle) {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    /* rien à faire : la préférence ne sera pas retenue */
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// Ces blocs sont en français même sur la page arabe : sans ça ils héritent du
// sens droite-à-gauche et la ponctuation passe en tête de phrase.
function enFrancais(node) {
  node.dir = 'ltr';
  node.lang = 'fr';
  return node;
}

// La filière et l'épreuve affichées sur la page des chapitres. Ailleurs, rien.
function selectionCourante() {
  return {
    filiere: document.querySelector('#chap-filieres button.active')?.textContent?.trim() || '',
    epreuve: document.querySelector('#chap-tabs button.active .chap-tab-name')?.textContent?.trim() || '',
  };
}

function contexteCourant() {
  const { filiere, epreuve } = selectionCourante();
  return contexte({
    url: urlSansPisteurs(location.pathname, location.search),
    filiere,
    epreuve,
    largeur: window.innerWidth,
    appli: appliIntegree(navigator.userAgent),
  });
}

async function envoyer(champs) {
  const body = new FormData();
  for (const [cle, valeur] of Object.entries(champs)) body.append(cle, valeur);
  body.append('_captcha', 'false');
  body.append('_template', 'table');
  const res = await fetch(endpointAjax(), {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body,
  });
  if (!res.ok) throw new Error('envoi refusé');
  if (envoiRefuse(await res.json().catch(() => null))) throw new Error('envoi refusé');
}

// ---------------------------------------------------------------------------
// Le modal
// ---------------------------------------------------------------------------

let modal = null;
let champType = TYPES[0][0];

function construireModal() {
  const dlg = enFrancais(el('dialog', 'submit-modal fb-modal'));
  dlg.id = 'fb-modal';

  const titre = el('h3');
  titre.appendChild(iconEl('i-bulb', 'icon'));
  titre.append(' Ton avis sur Prep’Up');
  dlg.appendChild(titre);

  dlg.appendChild(el('p', 'fb-intro',
    'Une idée, un truc à changer ou à enlever, un chiffre qui te paraît faux, un bug : dis-le. C’est anonyme et ça prend dix secondes.'));

  const form = el('form', 'submit-form fb-form');
  form.noValidate = true;

  // Champ piège : un robot le remplit, un humain ne le voit pas.
  const honey = el('input', 'submit-honey');
  honey.type = 'text';
  honey.name = '_honey';
  honey.tabIndex = -1;
  honey.autocomplete = 'off';
  honey.setAttribute('aria-hidden', 'true');
  form.appendChild(honey);

  const groupe = el('div', 'fb-types');
  groupe.setAttribute('role', 'radiogroup');
  groupe.setAttribute('aria-label', 'Type de retour');
  for (const [cle, libelle] of TYPES) {
    const btn = el('button', 'fb-type' + (cle === champType ? ' active' : ''), libelle);
    btn.type = 'button';
    btn.dataset.type = cle;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(cle === champType));
    btn.addEventListener('click', () => {
      champType = cle;
      for (const autre of groupe.querySelectorAll('.fb-type')) {
        const actif = autre.dataset.type === cle;
        autre.classList.toggle('active', actif);
        autre.setAttribute('aria-checked', String(actif));
      }
      erreur.hidden = true;
    });
    groupe.appendChild(btn);
  }
  form.appendChild(groupe);

  const champMessage = el('label', 'submit-field');
  champMessage.appendChild(el('span', null, 'Ton message'));
  const zone = el('textarea');
  zone.id = 'fb-message';
  zone.rows = 5;
  zone.maxLength = MAX_MESSAGE;
  zone.placeholder = 'Ce que tu voudrais voir, ce qui te gêne, ce qui manque...';
  champMessage.appendChild(zone);
  form.appendChild(champMessage);

  // Mis en avant : sans contact, impossible de répondre. N'importe quel moyen
  // convient, celui que la personne utilise vraiment.
  const champContact = el('label', 'submit-field fb-contact');
  champContact.appendChild(el('span', null, 'Tu veux une réponse ? Laisse un contact'));
  champContact.appendChild(el('span', 'fb-contact-aide',
    'Instagram, mail, WhatsApp, Facebook : celui que tu préfères, je te réponds dessus. Facultatif.'));
  const contact = el('input');
  contact.id = 'fb-contact';
  contact.type = 'text';
  contact.maxLength = 120;
  contact.placeholder = '@insta, mail, numéro WhatsApp...';
  contact.setAttribute('autocomplete', 'off');
  champContact.appendChild(contact);
  form.appendChild(champContact);

  const erreur = el('p', 'submit-error');
  erreur.id = 'fb-error';
  erreur.hidden = true;
  erreur.setAttribute('role', 'alert');
  form.appendChild(erreur);

  const actions = el('div', 'modal-actions');
  const annuler = el('button', 'btn-ghost', 'Annuler');
  annuler.type = 'button';
  annuler.addEventListener('click', () => dlg.close());
  const envoi = el('button', 'submit-btn', 'Envoyer');
  envoi.type = 'submit';
  actions.append(annuler, envoi);
  form.appendChild(actions);

  zone.addEventListener('input', () => { erreur.hidden = true; });

  const MESSAGES = {
    type: 'Choisis de quoi tu veux parler.',
    court: 'Écris quelques mots de plus pour que ce soit exploitable.',
    long: 'Message trop long : va à l’essentiel.',
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (honey.value) return; // robot

    const verdict = validerRetour({ type: champType, message: zone.value });
    if (!verdict.ok) {
      erreur.textContent = MESSAGES[verdict.raison];
      erreur.hidden = false;
      zone.focus();
      return;
    }
    if (!peutEnvoyer(Date.now(), Number(lire(CLE_DERNIER)))) {
      erreur.textContent = 'Tu viens d’envoyer un message. Réessaie dans deux minutes.';
      erreur.hidden = false;
      return;
    }

    envoi.disabled = true;
    envoi.textContent = 'Envoi...';
    erreur.hidden = true;
    try {
      await envoyer({
        _subject: 'Prep’Up : retour visiteur',
        type: TYPES.find(([c]) => c === champType)[1],
        message: verdict.message,
        contact: contact.value.trim() || '(non renseigné)',
        contexte: contexteCourant(),
      });
      // Le délai de deux minutes ne compte que les messages écrits ici : un
      // vote du micro-sondage ne doit pas empêcher d'expliquer pourquoi.
      ecrire(CLE_DERNIER, String(Date.now()));
      form.replaceChildren(el('p', 'submit-thanks',
        'Merci. Ton message est arrivé, il sera lu.'));
      // Le formulaire vient d'être remplacé par le remerciement : il faudra le
      // reconstruire à la prochaine ouverture, sinon le modal revient vide et
      // on ne peut plus rien envoyer.
      dlg.dataset.envoye = '1';
      setTimeout(() => dlg.close(), 1800);
    } catch {
      erreur.textContent = 'L’envoi a échoué. Réessaie, ou écris à ' + 'contact.prep.upp@gmail.com' + '.';
      erreur.hidden = false;
      envoi.disabled = false;
      envoi.textContent = 'Envoyer';
    }
  });

  dlg.appendChild(form);
  fermerSurLeFond(dlg);
  document.body.appendChild(dlg);
  return dlg;
}

export function ouvrirRetour() {
  // On garde le modal d'une ouverture à l'autre, pour ne pas perdre un message
  // à moitié écrit si on le ferme par erreur. Après un envoi, en revanche, il
  // n'y a plus de formulaire dedans : on repart d'un neuf.
  if (modal?.dataset.envoye) {
    modal.remove();
    modal = null;
    champType = TYPES[0][0];
  }
  if (!modal) modal = construireModal();
  modal.showModal();
  modal.querySelector('#fb-message')?.focus();
}

// ---------------------------------------------------------------------------
// La pastille flottante
// ---------------------------------------------------------------------------

function construireBouton() {
  const wrap = enFrancais(el('div', 'fb-fab'));
  const ouvrir = el('button', 'fb-fab-main');
  ouvrir.type = 'button';
  ouvrir.appendChild(iconEl('i-bulb', 'icon'));
  ouvrir.append(el('span', 'fb-fab-label', 'Une idée ?'));
  // Sur téléphone le libellé est masqué : sans nom, le bouton serait muet
  // pour un lecteur d'écran.
  ouvrir.setAttribute('aria-label', 'Une idée ? Donner ton avis');
  ouvrir.addEventListener('click', ouvrirRetour);

  // Le masquage ne dure que la visite en cours : la pastille revient au
  // rechargement. Elle sert à dégager la lecture sur le moment, pas à être
  // désactivée une fois pour toutes.
  const fermer = el('button', 'fb-fab-close', '×');
  fermer.type = 'button';
  fermer.setAttribute('aria-label', 'Masquer ce bouton');
  fermer.title = 'Masquer ce bouton (il revient au prochain chargement)';
  fermer.addEventListener('click', () => wrap.remove());

  wrap.append(ouvrir, fermer);
  document.body.appendChild(wrap);
}

// ---------------------------------------------------------------------------
// Le micro-sondage
// ---------------------------------------------------------------------------

function construireSondage() {
  const footer = document.querySelector('.site-footer');
  if (!footer) return;
  if (sansSondage(location.pathname)) return;
  const cle = clePage(location.pathname);
  if (lire(cle)) return; // déjà répondu sur cette page

  const bloc = enFrancais(el('section', 'fb-poll'));
  bloc.setAttribute('aria-label', 'Cette page t’a servi ?');
  const question = el('p', 'fb-poll-q', 'Cette page t’a servi ?');
  const boutons = el('div', 'fb-poll-actions');

  const remercier = (texte) => {
    ecrire(cle, '1');
    bloc.replaceChildren(el('p', 'fb-poll-q', texte));
  };

  const voter = async (vote) => {
    // Le vote part tout de suite : un pouce ne doit jamais attendre.
    try {
      await envoyer({
        _subject: 'Prep’Up : micro-sondage',
        vote,
        contexte: contexteCourant(),
      });
    } catch {
      /* un vote perdu ne vaut pas un message d'erreur */
    }
  };

  const oui = el('button', 'fb-poll-btn');
  oui.type = 'button';
  oui.appendChild(iconEl('i-thumb-up', 'icon'));
  oui.append(el('span', null, 'Oui'));
  oui.addEventListener('click', () => {
    voter('oui');
    remercier('Merci, content que ça serve.');
  });

  const non = el('button', 'fb-poll-btn');
  non.type = 'button';
  non.appendChild(iconEl('i-thumb-down', 'icon'));
  non.append(el('span', null, 'Non'));
  non.addEventListener('click', () => {
    voter('non');
    // Un pouce bas sans explication n'apprend rien : on demande pourquoi, avec
    // de quoi passer sans répondre.
    bloc.replaceChildren();
    bloc.classList.add('fb-poll-pourquoi');
    const intitule = el('label', 'fb-poll-q', 'Pourquoi non ? Dis-nous ce qui t’a manqué.');
    intitule.htmlFor = 'fb-poll-raison';
    bloc.appendChild(intitule);
    const ligne = el('form', 'fb-poll-more');
    const zone = el('textarea');
    zone.id = 'fb-poll-raison';
    zone.rows = 3;
    zone.maxLength = MAX_MESSAGE;
    zone.placeholder = 'Ce qui manquait, ce qui était faux ou pas clair...';
    const actions = el('div', 'fb-poll-more-actions');
    const passer = el('button', 'fb-poll-skip', 'Passer');
    passer.type = 'button';
    passer.addEventListener('click', () => remercier('Merci, c’est noté.'));
    const envoi = el('button', 'fb-poll-send', 'Envoyer');
    envoi.type = 'submit';
    envoi.disabled = true;
    zone.addEventListener('input', () => { envoi.disabled = !zone.value.trim(); });
    actions.append(passer, envoi);
    const erreur = el('p', 'submit-error', 'L’envoi a échoué. Réessaie, ton texte est gardé.');
    erreur.hidden = true;
    erreur.setAttribute('role', 'alert');
    ligne.append(zone, erreur, actions);
    ligne.addEventListener('submit', async (e) => {
      e.preventDefault();
      const texte = zone.value.trim();
      if (!texte) return;
      envoi.disabled = true;
      try {
        await envoyer({
          _subject: 'Prep’Up : micro-sondage',
          vote: 'non',
          message: texte,
          contexte: contexteCourant(),
        });
      } catch {
        // le texte reste là : réessayer, ou « Passer »
        erreur.hidden = false;
        envoi.disabled = false;
        return;
      }
      remercier('Merci, ta réponse va nous aider.');
    });
    bloc.appendChild(ligne);
    zone.focus();
  });

  boutons.append(oui, non);
  bloc.append(question, boutons);
  footer.parentNode.insertBefore(bloc, footer);
}

construireBouton();
construireSondage();
