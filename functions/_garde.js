// Outils de protection partagés par les Functions (audit sécurité du 22/11/2026).
//
// Ce fichier n'exporte aucun `onRequest` : Pages ne le sert pas comme route.
//
// Plafonds de débit : compteurs dans le Cache API de Cloudflare, par centre de
// données. C'est approximatif (deux requêtes simultanées peuvent lire la même
// valeur, un robot réparti sur plusieurs pays a plusieurs compteurs), mais ça
// suffit à casser une boucle lancée depuis une machine, sans KV ni quota.

export const json = (statut, corps) => new Response(JSON.stringify(corps), {
  status: statut,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
});

export const EMAIL_RE = /^[^\s@<>"',;:()\[\]\\]+@[^\s@<>"',;:()\[\]\\]+\.[^\s@<>"',;:()\[\]\\]{2,}$/;

export function emailValide(email) {
  return typeof email === 'string' && email.length <= 254 && EMAIL_RE.test(email);
}

export function echapper(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function ipDe(request) {
  return request.headers.get('CF-Connecting-IP') || 'inconnue';
}

/** Ajoute 1 au compteur `cle` sur la fenêtre et renvoie la nouvelle valeur. */
export async function compter(request, cle, fenetreSec) {
  try {
    const cache = caches.default;
    const fen = Math.floor(Date.now() / 1000 / fenetreSec);
    const url = new URL('/__garde/' + encodeURIComponent(cle) + '/' + fenetreSec + '/' + fen, request.url);
    const req = new Request(url.toString());
    const avant = await cache.match(req);
    const n = (avant ? parseInt(await avant.text(), 10) || 0 : 0) + 1;
    await cache.put(req, new Response(String(n), {
      headers: { 'Cache-Control': 'max-age=' + fenetreSec, 'Content-Type': 'text/plain' }
    }));
    return n;
  } catch (e) {
    // Cache indisponible (aperçu *.pages.dev) : on ne bloque personne.
    return 0;
  }
}

/** true si l'une des limites [cle, max, fenetreSec] est dépassée. */
export async function depasse(request, limites) {
  let trop = false;
  for (const [cle, max, fen] of limites) {
    const n = await compter(request, cle, fen);
    if (n > max) trop = true;
  }
  return trop;
}

/**
 * Turnstile. Renvoie 'ok', 'absent' (pas de jeton envoyé : vieille page,
 * bloqueur) ou 'refuse' (jeton faux ou rejoué). Sans TURNSTILE_SECRET sur le
 * projet, tout est 'absent' et seuls les plafonds bas s'appliquent.
 */
export async function turnstile(env, request, jeton) {
  if (!env.TURNSTILE_SECRET || !jeton) return 'absent';
  try {
    const corps = new FormData();
    corps.append('secret', env.TURNSTILE_SECRET);
    corps.append('response', String(jeton).slice(0, 2048));
    corps.append('remoteip', ipDe(request));
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: corps });
    const d = await r.json();
    return d && d.success ? 'ok' : 'refuse';
  } catch (e) {
    console.error('Turnstile injoignable:', e.message);
    return 'absent';
  }
}

/**
 * Garde commune des formulaires qui écrivent à une adresse.
 * Renvoie une Response d'erreur, ou null si on peut continuer.
 */
export async function garderFormulaire(env, request, nom, email, jeton) {
  const verdict = await turnstile(env, request, jeton);
  if (verdict === 'refuse') return json(403, { error: 'Vérification refusée' });
  const ip = ipDe(request);
  const limites = [
    [nom + ':ip:' + ip, 5, 600],              // 5 envois / 10 min / IP
    [nom + ':ip-jour:' + ip, 30, 86400],      // 30 / jour / IP (établissement, wifi partagé)
    [nom + ':mail:' + email, 3, 86400]        // 3 / jour / adresse
  ];
  // Sans jeton Turnstile valide : plafond bien plus bas.
  if (verdict !== 'ok') limites.push([nom + ':sans-jeton:' + ip, 3, 3600]);
  if (await depasse(request, limites)) return json(429, { error: 'Trop de demandes, réessayez plus tard' });
  return null;
}
