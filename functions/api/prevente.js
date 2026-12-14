// Prévente des agendas 2027-2028 (page /prevente, 14/12/2026).
//
// Idée de Florian : en décembre, les profs ont déjà leur agenda de l'année. On ne
// leur vend rien : on les inscrit pour la prévente de mars, à prix coûtant, et on
// pourra les recontacter dès que les nouveaux agendas sortent.
//
// Repère fiable : le champ `couverture_attendue` reçoit « Prévente <Matière> » (voir étape 2).
// En plus, si le plan systeme.io le permet, DEUX tags :
//   « 🎒 La Trousse - Prévente »             → toute la liste, pour l'annonce générale
//   « 🎒 La Trousse - Prévente <Matière> »   → pour n'écrire qu'aux profs d'UNE matière
// Les tags par matière sont créés à la première inscription s'ils n'existent pas :
// aucun identifiant à recopier ici, aucune manipulation dans systeme.io.

import { json, emailValide, echapper, garderFormulaire } from '../_garde.js';

const SIO = 'https://api.systeme.io/api';
const TAG_GENERAL = '🎒 La Trousse - Prévente';

// Liste blanche : le libellé vient d'ici, jamais du client.
const MATIERES = {
  svt: 'SVT', maths: 'Maths', pc: 'Physique-Chimie', francais: 'Français',
  hg: 'Histoire-Géo', eps: 'EPS', espagnol: 'Espagnol', anglais: 'Anglais',
  enseignant: 'Enseignant'
};

function quoi(slug) {
  return slug === 'enseignant'
    ? "l'agenda enseignant collège-lycée"
    : (/^[AEIOUH]/.test(MATIERES[slug]) ? "l'agenda d'" : "l'agenda de ") + MATIERES[slug];
}

/** Renvoie l'id du tag `nom`, en le créant s'il n'existe pas encore. */
async function idTag(entetes, nom) {
  const r = await fetch(SIO + '/tags?query=' + encodeURIComponent(nom), { headers: entetes });
  const d = await r.json().catch(() => null);
  const items = (d && (d.items || d)) || [];
  const trouve = Array.isArray(items) && items.find(t => t && t.name === nom);
  if (trouve) return trouve.id;
  const c = await fetch(SIO + '/tags', { method: 'POST', headers: entetes, body: JSON.stringify({ name: nom }) });
  const cd = await c.json().catch(() => null);
  if (!c.ok || !cd || !cd.id) { console.error('SIO création tag:', c.status, JSON.stringify(cd)); return null; }
  return cd.id;
}

/** Accusé de réception (Resend). Ne lève jamais : l'inscription est déjà enregistrée. */
async function envoyerConfirmation(env, email, prenom, slug) {
  try {
    const cle = env.RESEND_API_KEY;
    if (!cle) return;
    const bonjour = prenom ? `Bonjour ${prenom},` : 'Bonjour,';
    const bonjourHtml = prenom ? `Bonjour ${echapper(prenom)},` : 'Bonjour,';
    const agenda = quoi(slug);
    const texte =
      `${bonjour}\n\n` +
      `Ton inscription à la prévente est bien enregistrée : on t'écrit en mars, dès l'ouverture de la prévente de ${agenda} 2027-2028, à prix coûtant.\n\n` +
      `Tu n'as rien d'autre à faire d'ici là, et rien n'est engagé.\n\n` +
      `À bientôt,\nFlorian\nLa Trousse, https://la-trousse.fr\n\n` +
      `Tu reçois ce message parce que tu t'es inscrit à la prévente sur la-trousse.fr. ` +
      `Une réponse à ce mail suffit pour ne plus rien recevoir.`;
    const html =
      `<p>${bonjourHtml}</p>` +
      `<p>Ton inscription à la prévente est bien enregistrée : on t'écrit en mars, dès l'ouverture de la prévente de <strong>${agenda} 2027-2028</strong>, à prix coûtant.</p>` +
      `<p>Tu n'as rien d'autre à faire d'ici là, et rien n'est engagé.</p>` +
      `<p>À bientôt,<br>Florian<br><a href="https://la-trousse.fr">La Trousse</a></p>` +
      `<p style="color:#888;font-size:12px">Tu reçois ce message parce que tu t'es inscrit à la prévente ` +
      `sur la-trousse.fr. Une réponse à ce mail suffit pour ne plus rien recevoir.</p>`;
    const rep = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'La Trousse <contact@la-trousse.fr>',
        to: [email],
        subject: `C'est noté : prévente de ${agenda} 2027-2028`,
        text: texte,
        html
      })
    });
    if (!rep.ok) console.error('Resend:', rep.status, await rep.text());
  } catch (e) {
    console.error('Resend exception:', e.message);
  }
}

export async function onRequestPost({ request, env }) {
  let email = '', firstName = '', slug = '', jeton = '';
  try {
    const b = await request.json();
    email = String(b.email || '').trim().toLowerCase();
    firstName = String(b.firstName || '').trim().slice(0, 40)
      .replace(/[^\p{L}\p{M} '’-]/gu, '').trim();
    slug = String(b.matiere || '').trim().toLowerCase();
    jeton = String(b.turnstile || '');
  } catch (e) {
    return json(400, { error: 'Corps invalide' });
  }

  if (!emailValide(email)) return json(400, { error: 'Email invalide' });
  if (!Object.prototype.hasOwnProperty.call(MATIERES, slug)) return json(400, { error: 'Matière inconnue' });

  const refus = await garderFormulaire(env, request, 'prevente', email, jeton);
  if (refus) return refus;

  const apiKey = env.SIO_API_KEY;
  if (!apiKey) { console.error('SIO_API_KEY manquante'); return json(500, { error: 'Config manquante' }); }
  const entetes = { 'Content-Type': 'application/json', 'X-API-Key': apiKey };

  try {
    // 1. Le contact (422 = déjà connu : on récupère son id).
    const cr = await fetch(SIO + '/contacts', {
      method: 'POST', headers: entetes,
      body: JSON.stringify({ email, fields: firstName ? [{ slug: 'first_name', value: firstName }] : [] })
    });
    const cb = await cr.text();
    let contactId = null;
    try { contactId = JSON.parse(cb).id; } catch (e) {}
    if (!contactId && (cr.status === 409 || cr.status === 422)) {
      const q = await fetch(SIO + '/contacts?email=' + encodeURIComponent(email), { headers: entetes });
      const f = await q.json().catch(() => null);
      const items = f && (f.items || f);
      contactId = Array.isArray(items) && items.length ? items[0].id : null;
    } else if (!contactId) {
      console.error('SIO create:', cr.status, cb);
      return json(502, { error: 'Erreur SIO', code: cr.status });
    }
    if (!contactId) return json(502, { error: 'Contact introuvable' });

    // 2. Le repère « Prévente <Matière> » dans le champ `couverture_attendue`
    //    (cumulatif, comme /api/waitlist). 🔴 14/12/2026 : systeme.io refuse de
    //    créer les tags (« Please upgrade your plan to create more tags ») : le
    //    champ est la trace fiable, filtrable dans systeme.io. Aucune campagne ne
    //    part sur ce champ seul (la campagne « attente couvertures » part sur son TAG).
    const repere = 'Prévente ' + MATIERES[slug];
    let nouveau = false;
    try {
      const q = await fetch(SIO + '/contacts?email=' + encodeURIComponent(email), { headers: entetes });
      const f = await q.json().catch(() => null);
      const items = f && (f.items || f);
      const contact = Array.isArray(items) && items.length ? items[0] : null;
      const avant = ((contact && contact.fields || []).find(x => x.slug === 'couverture_attendue') || {}).value || '';
      const liste = avant.split(',').map(x => x.trim()).filter(Boolean);
      if (liste.indexOf(repere) === -1) {
        liste.push(repere); nouveau = true;
        const m = await fetch(SIO + '/contacts/' + contactId, {
          method: 'PATCH',
          headers: { ...entetes, 'Content-Type': 'application/merge-patch+json' },
          body: JSON.stringify({ fields: [{ slug: 'couverture_attendue', value: liste.join(', ').slice(0, 250) }] })
        });
        if (!m.ok) console.error('SIO champ prévente:', m.status, await m.text());
      }
    } catch (e) { console.error('SIO champ prévente exception:', e.message); }

    // 2 bis. Les tags, si systeme.io accepte (tag existant ou place libre).
    //    ⚠️ systeme.io attend `tagId`, pas `id`.
    for (const nom of [TAG_GENERAL, TAG_GENERAL + ' ' + MATIERES[slug]]) {
      const id = await idTag(entetes, nom);
      if (!id) continue;
      const t = await fetch(SIO + '/contacts/' + contactId + '/tags', {
        method: 'POST', headers: entetes, body: JSON.stringify({ tagId: id })
      });
      if (!t.ok) console.error('SIO tag', nom, t.status, await t.text());
    }

    // 3. L'accusé, seulement pour une inscription nouvelle à cette matière.
    if (nouveau) await envoyerConfirmation(env, email, firstName, slug);
    return json(200, { success: true });
  } catch (e) {
    console.error('Erreur:', e.message);
    return json(500, { error: 'Erreur interne' });
  }
}
