// functions/api/subscribe.js — Cloudflare Pages Function
//
// Inscription depuis /ressources (QR code de l'agenda). Crée le contact dans
// systeme.io PUIS lui pose le tag « La Trousse - Ressources » : c'est le TAG
// qui déclenche l'envoi du kit. Un contact créé sans tag ne reçoit rien.
//
// 🔴 Historique à ne pas rejouer : le formulaire postait vers Netlify Forms
// (attribut `netlify` + `form-name`), qui se contentait de STOCKER l'adresse.
// Le site ayant migré sur Cloudflare Pages, ce POST renvoyait un 405 sec et
// TOUTES les inscriptions étaient perdues en silence. La fonction qui existait
// (`functions/subscribe.js`) était au format Netlify (`exports.handler`) et au
// chemin `/subscribe` : Cloudflare ne l'a jamais servie.
//
// Le format Pages est `onRequestPost({ request, env })`, et le chemin du
// fichier EST la route : ce fichier répond sur /api/subscribe.

import { json as reponse, emailValide, garderFormulaire } from '../_garde.js';

const TAG_ID = 2089814;     // « 🎒 La Trousse - Ressources » — déclenche l'envoi du kit
const TAG_AGENDA = 1566903; // « 📖 Agenda » — testé par le workflow sio 424621
const SIO = 'https://api.systeme.io/api';

const json = (obj, status = 200) => reponse(status, obj);

// Liste blanche (audit du 22/11/2026) : ces valeurs partent dans systeme.io et
// dans le CRM Pandagro. Le libellé est déduit du slug, jamais repris du client.
const MATIERES = {
  svt: 'SVT', maths: 'Maths', pc: 'Physique-Chimie', francais: 'Français',
  hg: 'Histoire-Géo', eps: 'EPS', espagnol: 'Espagnol', anglais: 'Anglais',
  enseignant: 'Enseignant'
};

export async function onRequestPost({ request, env }) {
  let email = '', firstName = '';
  let nomMatiere = '', slug = '', jeton = '';
  try {
    const body = await request.json();
    email = String(body.email || '').trim();
    firstName = String(body.firstName || '').trim().slice(0, 40)
      .replace(/[^\p{L}\p{M} '’-]/gu, '').trim();
    jeton = String(body.turnstile || '');
    // 🔴 Depuis le 23/08/2026 on ne demande plus QUEL agenda a été commandé,
    // seulement la MATIÈRE. La couverture ne changeait rien : les ressources
    // et les mails se personnalisent sur la matière (ce sont les anecdotes qui
    // diffèrent), et l'avis passe maintenant par les achats Amazon à évaluer,
    // qui n'ont besoin d'aucun ASIN.
    nomMatiere = String(body.nomMatiere || '').trim();   // « Physique-Chimie »
    slug       = String(body.matiere || '').trim().toLowerCase(); // « pc »
  } catch (e) {
    return json({ error: 'Corps invalide' }, 400);
  }

  email = email.toLowerCase();
  if (!emailValide(email)) return json({ error: 'Email invalide' }, 400);
  if (slug) {
    if (!Object.prototype.hasOwnProperty.call(MATIERES, slug)) return json({ error: 'Matière inconnue' }, 400);
    nomMatiere = MATIERES[slug];
  } else if (nomMatiere) {
    return json({ error: 'Matière inconnue' }, 400);
  }

  const refus = await garderFormulaire(env, request, 'subscribe', email, jeton);
  if (refus) return refus;

  const apiKey = env.SIO_API_KEY;
  if (!apiKey) {
    console.error('SIO_API_KEY manquante sur le projet Pages');
    return json({ error: 'Config manquante' }, 500);
  }

  const entetes = { 'Content-Type': 'application/json', 'X-API-Key': apiKey };

  try {
    // 1. Chercher d'abord — un e-mail déjà connu fait échouer la création en 422.
    //    C'est l'ordre qu'utilise fulfillment.js côté Pandagro, qui tourne en prod.
    let contactId = null;
    const recherche = await fetch(`${SIO}/contacts?email=${encodeURIComponent(email)}&limit=10`, { headers: entetes });
    const trouve = await recherche.json().catch(() => null);
    contactId = trouve?.items?.[0]?.id ?? null;
    console.log('SIO lookup:', recherche.status, 'id=', contactId);

    // 2. Sinon le créer
    if (!contactId) {
      const creation = await fetch(`${SIO}/contacts`, {
        method: 'POST',
        headers: entetes,
        body: JSON.stringify({
          email,
          fields: [{ slug: 'first_name', value: firstName || null }],
          locale: 'fr'
        })
      });
      const texteCreation = await creation.text();
      console.log('SIO create:', creation.status, texteCreation.slice(0, 300));
      try { contactId = JSON.parse(texteCreation).id; } catch (e) {}
      if (!contactId) {
        console.error('Contact créé sans id', creation.status, texteCreation.slice(0, 200));
        // Cas courant : systeme.io refuse en 422 une adresse dont le domaine n'a
        // ni MX ni A. Ce n'est pas une panne, c'est une adresse invalide.
        const invalide = creation.status === 422 && /domaine ne dispose pas/i.test(texteCreation);
        return json(
          invalide ? { error: 'Adresse email invalide' } : { error: 'Erreur SIO', code: creation.status },
          invalide ? 400 : 502
        );
      }
    }

    // 3. Poser le tag — c'est lui qui déclenche l'envoi du kit
    const tag = await fetch(`${SIO}/contacts/${contactId}/tags`, {
      method: 'POST',
      headers: entetes,
      body: JSON.stringify({ tagId: TAG_ID })
    });
    const texteTag = await tag.text();
    console.log('SIO tag:', tag.status, texteTag.slice(0, 200));

    // Le tag est l'étape qui compte : s'il échoue, l'inscrit n'aura rien.
    // On renvoie donc une erreur pour que la page affiche « Réessayer ».
    if (tag.status >= 400 && tag.status !== 409) {
      return json({ error: 'Tag non posé', code: tag.status }, 502);
    }

    // 3 bis. Poser AUSSI « 📖 Agenda » — NON BLOQUANT.
    //    On n'arrive sur /ressources que par le QR code imprimé DANS l'agenda :
    //    qui remplit ce formulaire possède un agenda, point. Or c'est ce tag-là
    //    (et pas « La Trousse - Ressources ») que teste le workflow sio 424621
    //    « Agenda ; Campagne Abo / Désabo » pour décider de désabonner de la
    //    campagne « Agenda (Avant Achat) ». Sans lui, un acheteur continuait à
    //    recevoir les mails qui le poussent à acheter ce qu'il a déjà.
    try {
      const tagAgenda = await fetch(`${SIO}/contacts/${contactId}/tags`, {
        method: 'POST',
        headers: entetes,
        body: JSON.stringify({ tagId: TAG_AGENDA })
      });
      console.log('SIO tag 📖 Agenda:', tagAgenda.status);
    } catch (e) {
      console.log('SIO tag 📖 Agenda non posé (sans conséquence):', e.message);
    }

    // 4. Enregistrer LA MATIÈRE sur la fiche contact — NON BLOQUANT.
    //    🔴 Ce PATCH échouait EN SILENCE depuis le début : les slugs
    //    n'existaient pas dans systeme.io, et l'erreur était avalée. Un contact
    //    test remonté le 22/08/2026 n'avait que `first_name`. On crée donc les
    //    champs manquants avant de rejouer le PATCH.
    //
    //    Deux champs, et rien de plus depuis le 23/08/2026 :
    //      · `agenda_commande` — le libellé lisible dans la fiche : « Français ».
    //      · `agenda_matiere`  — le slug (`francais`), qui construit le lien
    //        https://la-trousse.fr/mes-ressources?a=francais dans les mails.
    //    L'ancien `agenda_asin` n'est plus écrit : on ne demande plus quelle
    //    couverture a été commandée, seulement la matière.
    if (nomMatiere) {
      const champs = [{ slug: 'agenda_commande', value: nomMatiere, nom: 'Matière de l\'agenda' }];
      if (slug) champs.push({ slug: 'agenda_matiere', value: slug, nom: 'Matière (slug)' });
      const patcher = () => fetch(`${SIO}/contacts/${contactId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/merge-patch+json', 'X-API-Key': apiKey },
        body: JSON.stringify({ fields: champs.map(c => ({ slug: c.slug, value: c.value })) })
      });
      try {
        let maj = await patcher();
        if (maj.status >= 400) {
          console.log('SIO agenda PATCH refusé:', maj.status, (await maj.text()).slice(0, 200));
          // Créer les slugs absents, puis rejouer une seule fois. Un slug déjà
          // présent renvoie 422 : c'est bénin, on ne s'arrête pas dessus.
          const liste = await fetch(`${SIO}/contact_fields?limit=100`, { headers: entetes });
          const connus = new Set(
            ((await liste.json().catch(() => null))?.items || []).map(f => f.slug)
          );
          for (const c of champs) {
            if (connus.has(c.slug)) continue;
            const creation = await fetch(`${SIO}/contact_fields`, {
              method: 'POST',
              headers: entetes,
              body: JSON.stringify({ slug: c.slug, fieldName: c.nom, type: 'string' })
            });
            console.log('SIO création champ', c.slug, ':', creation.status);
          }
          maj = await patcher();
        }
        console.log('SIO matière:', maj.status, nomMatiere, '| slug:', slug || '(aucun)');
      } catch (e) {
        console.log('SIO agenda non enregistré (sans conséquence):', e.message);
      }
    }

    // 5. Enregistrer dans le CRM Pandagro — NON BLOQUANT.
    //    Le CRM n'a pas de base de contacts à lui (il lit systeme.io), mais il
    //    tient un journal par contact : c'est là que la matière déclarée doit
    //    vivre, pour survivre à l'abandon de sio. C'est aussi cet appel qui
    //    INSCRIT à la séquence « après achat » La Trousse (`trousse-agenda`).
    if (nomMatiere) {
      try {
        const r = await fetch('https://crm.pandagro-svt.fr/api/lead', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-internal-warmer-secret': env.CRM_WARMER_SECRET || ''
          },
          body: JSON.stringify({
            email, firstName, matiere: nomMatiere, slug,
            source: 'la-trousse.fr/ressources'
          })
        });
        console.log('CRM lead:', r.status);
      } catch (e) {
        console.log('CRM lead non enregistré (sans conséquence):', e.message);
      }
    }

    return json({ success: true });
  } catch (e) {
    console.error('Erreur:', e.message);
    return json({ error: 'Erreur interne' }, 500);
  }
}
