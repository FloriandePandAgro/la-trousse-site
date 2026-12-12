// Relais du webhook Instagram de @agendas_la_trousse (audit sécurité du 22/11/2026).
//
// Pourquoi ce relais : Apps Script ne voit pas les en-têtes HTTP, il ne peut donc
// pas vérifier la signature `X-Hub-Signature-256` que Meta pose sur chaque
// événement. Sans elle, qui connaît l'URL de rappel peut forger des « messages
// reçus » et déclencher des réponses Claude. Ici on vérifie la signature (HMAC
// SHA-256 du corps brut avec le secret de l'app Meta), puis on transmet le corps
// tel quel à Apps Script avec un secret de relais que Meta ne connaît pas.
//
// Variables du projet Pages (secrets) :
//   META_APP_SECRETS  secret(s) de l'app Meta, séparés par des virgules
//                     (secret de l'app Instagram ET/OU de l'app Facebook :
//                     on accepte l'un ou l'autre, Meta signe avec celui de
//                     l'app qui porte le webhook)
//   IG_WEBHOOK_CIBLE  URL /exec du déploiement Apps Script, SANS paramètre
//   IG_RELAIS_SECRET  secret partagé avec Apps Script (propriété RELAIS_SECRET)
//
// Sans ces trois valeurs, le relais refuse tout (503) : il ne laisse jamais
// passer un événement non vérifié.
//
// Vérification Meta (GET hub.mode=subscribe) : relayée telle quelle, c'est
// Apps Script qui compare `hub.verify_token`.

const enc = new TextEncoder();

function hex(buf) {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function egal(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function signatureValide(secrets, corps, entete) {
  const recu = String(entete || '').replace(/^sha256=/, '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(recu)) return false;
  for (const s of secrets) {
    const cle = await crypto.subtle.importKey('raw', enc.encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const calc = hex(await crypto.subtle.sign('HMAC', cle, corps));
    if (egal(calc, recu)) return true;
  }
  return false;
}

export async function onRequest({ request, env }) {
  const cible = env.IG_WEBHOOK_CIBLE;
  const secrets = String(env.META_APP_SECRETS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!cible || !env.IG_RELAIS_SECRET || !secrets.length) {
    return new Response('relais non configuré', { status: 503 });
  }
  const url = new URL(request.url);

  if (request.method === 'GET') {
    if (url.searchParams.get('hub.mode') !== 'subscribe') return new Response('not found', { status: 404 });
    const r = await fetch(cible + url.search, { redirect: 'follow' });
    return new Response(await r.text(), { status: r.status, headers: { 'Content-Type': 'text/plain' } });
  }

  if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });

  const corps = await request.arrayBuffer();
  if (!(await signatureValide(secrets, corps, request.headers.get('X-Hub-Signature-256')))) {
    console.warn('ig-webhook : signature absente ou fausse, événement écarté');
    return new Response('forbidden', { status: 403 });
  }

  // Apps Script exécute doPost dès ce premier appel puis redirige vers sa
  // réponse : inutile de suivre la redirection, l'événement est déjà traité.
  const r = await fetch(cible + '?r=' + encodeURIComponent(env.IG_RELAIS_SECRET), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: corps,
    redirect: 'manual'
  });
  if (r.status >= 400) {
    console.error('ig-webhook : Apps Script a répondu', r.status);
    return new Response('relay error', { status: 502 });   // Meta réessaiera
  }
  return new Response('ok', { status: 200 });
}
