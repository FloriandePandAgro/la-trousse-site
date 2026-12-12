// Plafond de débit général sur /api/* (audit sécurité du 22/11/2026).
//
// 30 requêtes par minute et par IP, toutes routes /api confondues. Un vrai
// visiteur en fait une ou deux. Les plafonds propres à chaque formulaire
// (par adresse, sans jeton Turnstile…) sont dans functions/_garde.js.
//
// /api/ig-webhook est exclu : c'est Meta qui l'appelle, par rafales, depuis
// quelques IP partagées. Sa protection est la signature HMAC.

import { depasse, ipDe, json } from '../_garde.js';

export async function onRequest(context) {
  const { request, next } = context;
  const chemin = new URL(request.url).pathname;
  if (chemin !== '/api/ig-webhook') {
    if (await depasse(request, [['api:' + ipDe(request), 30, 60]])) {
      return json(429, { error: 'Trop de demandes, réessayez plus tard' });
    }
  }
  return next();
}
