// js/stats.js — mesure d'audience « maison », envoyée au CRM Pandagro.
//
// 🔴 Pourquoi ce fichier existe : le feuilletage des agendas était une iframe
//    Heyzine, qui fournissait ses propres statistiques (vues, visiteurs, durée
//    de visite). En reprenant le feuilletage à la main, on les a perdues. Elles
//    sont maintenant recueillies ici et affichées dans le CRM, onglet
//    « Statistiques des pages ».
//
// Ce qu'on N'utilise PAS, volontairement :
//   • aucun cookie, aucun localStorage — la règle du site l'interdit, et le
//     visiteur est de toute façon reconnu côté serveur par une empreinte
//     quotidienne qui ne permet pas de le suivre d'un jour à l'autre ;
//   • aucun script tiers : rien ne part ailleurs que vers crm.pandagro-svt.fr.
//
// 🔴 Un seul envoi par visite, à la fin. Cloudflare KV plafonne les écritures
//    (1 000 par jour, partagées avec tout le CRM) : un envoi au chargement PUIS
//    un à la sortie doublerait la note pour rien. La contrepartie est qu'une
//    visite interrompue brutalement (navigateur tué) n'est pas comptée.

(function () {
  var CIBLE = 'https://crm.pandagro-svt.fr/api/audience';

  var visible = document.visibilityState !== 'hidden';
  var depuis = Date.now();       // début de la tranche visible en cours
  var cumul = 0;                 // secondes visibles déjà comptées
  var envoye = 0;                // secondes déjà transmises
  var premier = true;
  // Feuilletage : `o` vaut 1 tant que l'ouverture n'a pas été transmise, `t`
  // compte les pages tournées depuis le dernier envoi. Les deux sont remis à
  // zéro une fois partis, pour ne jamais compter deux fois la même chose.
  var flip = { o: 0, t: 0 };

  function secondes() {
    var s = cumul;
    if (visible) s += (Date.now() - depuis) / 1000;
    return Math.round(s);
  }

  function envoyer() {
    var s = secondes();
    var delta = s - envoye;
    // Rien de neuf à dire : ni première visite, ni temps, ni feuilletage.
    if (!premier && delta < 1 && !flip.t && !flip.o) return;
    envoye = s;

    var charge = JSON.stringify({
      s: 'la-trousse',
      p: location.pathname,
      d: delta,
      n: premier ? 1 : 0,
      f: { o: flip.o, t: flip.t }
    });
    premier = false;
    flip.o = 0;
    flip.t = 0;

    try {
      // sendBeacon survit à la fermeture de l'onglet ; le type doit rester
      // « simple » (text/plain) pour éviter une requête préalable CORS.
      if (navigator.sendBeacon &&
          navigator.sendBeacon(CIBLE, new Blob([charge], { type: 'text/plain;charset=UTF-8' }))) return;
      fetch(CIBLE, { method: 'POST', body: charge, keepalive: true, mode: 'cors' });
    } catch (e) { /* une statistique perdue n'est pas un incident */ }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      if (visible) { cumul += (Date.now() - depuis) / 1000; visible = false; }
      envoyer();
    } else if (!visible) {
      visible = true; depuis = Date.now();
    }
  });

  // Safari sur iPhone ne déclenche pas toujours `visibilitychange` en sortie.
  window.addEventListener('pagehide', envoyer);

  // Visite très longue : on assure le coup toutes les 5 minutes, sans quoi une
  // page laissée ouverte puis tuée ne compterait jamais.
  setInterval(function () { if (visible) envoyer(); }, 300000);

  // Le feuilletage se signale lui-même (voir js/flipbook.js).
  document.addEventListener('lt-fb-ouvert', function () { flip.o = 1; });
  document.addEventListener('lt-fb-page', function () { flip.t++; });
})();
