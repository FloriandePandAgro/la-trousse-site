// functions/agenda-votre-avis-compte/[matiere].js
//
// Sert la page d'avis sur /agenda-votre-avis-compte/{matiere} — par exemple
// /agenda-votre-avis-compte/pc — sans redirection : l'URL reste telle quelle,
// et le script de la page lit le dernier segment pour ouvrir le bon onglet.
//
// 🔴 Pourquoi une fonction et pas une règle dans /_redirects : une réécriture
// « 200 » y était ignorée. Le routeur d'assets de Cloudflare Pages traite
// d'abord le dossier /agenda-votre-avis-compte/ et renvoyait un 308 vers
// l'index, en perdant la matière. Une Function, elle, passe avant les assets.

const MATIERES = new Set([
  'svt', 'maths', 'pc', 'francais', 'hg', 'eps', 'espagnol', 'anglais', 'enseignant'
]);

export async function onRequestGet(context) {
  const { params, env, request, next } = context;
  const matiere = String(params.matiere || '').toLowerCase();

  // Slug inconnu : on laisse Cloudflare répondre normalement (404 propre).
  if (!MATIERES.has(matiere)) return next();

  // ⚠️ Demander `/…/index.html` fait répondre ASSETS par un 308 vers le dossier :
  // on récupérait ce 308 et on le renvoyait tel quel. Il faut demander le dossier,
  // et forcer le statut 200 — sinon la matière est perdue dans la redirection.
  const url = new URL(request.url);
  url.pathname = '/agenda-votre-avis-compte/';
  const page = await env.ASSETS.fetch(new Request(url.toString(), { method: 'GET' }));

  return new Response(page.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=300'
    }
  });
}
