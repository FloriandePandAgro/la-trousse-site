// Prévente des agendas 2027-2028 (page /prevente, 14/12/2026).
//
// Idée de Florian : en décembre, les profs ont déjà leur agenda de l'année. On ne
// leur vend rien : on les inscrit pour la prévente de mars, à prix coûtant, et on
// pourra les recontacter dès que les nouveaux agendas sortent.
//
// 14/12/2026 : plus de systeme.io (« c'est fini »). L'inscrit part au CRM
// Pandagro, qui tient un tag par matière (`crm-prevente-trousse-<slug>`), via
// POST crm.pandagro-svt.fr/api/prevente-trousse. Tant que ce point d'entrée
// n'est pas en ligne (404), repli sur /api/lead sans séquence de mails : la
// fiche contact garde la trace « Prévente 2027-2028 », rien n'est perdu.

import { json, emailValide, echapper, garderFormulaire } from '../_garde.js';

const CRM = 'https://crm.pandagro-svt.fr/api/';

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

  const entetes = { 'Content-Type': 'application/json', 'x-internal-warmer-secret': env.CRM_WARMER_SECRET || '' };
  try {
    let r = await fetch(CRM + 'prevente-trousse', {
      method: 'POST', headers: entetes,
      body: JSON.stringify({ email, firstName, matiere: slug })
    });
    let nouveau = true;
    if (r.ok) {
      const d = await r.json().catch(() => ({}));
      nouveau = d.nouvelleMatiere !== false;
    } else {
      console.error('CRM prevente-trousse:', r.status, '→ repli /api/lead');
      r = await fetch(CRM + 'lead', {
        method: 'POST', headers: entetes,
        body: JSON.stringify({
          email, firstName, matiere: MATIERES[slug], slug,
          agenda: 'Prévente 2027-2028', source: 'la-trousse.fr/prevente', envoyerMail: '0'
        })
      });
      if (!r.ok) { console.error('CRM lead:', r.status, await r.text()); return json(502, { error: 'Erreur interne' }); }
    }
    // L'accusé, seulement pour une inscription nouvelle à cette matière.
    if (nouveau) await envoyerConfirmation(env, email, firstName, slug);
    return json(200, { success: true });
  } catch (e) {
    console.error('Erreur:', e.message);
    return json(500, { error: 'Erreur interne' });
  }
}
