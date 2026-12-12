/* Garde anti-robots des formulaires (Cloudflare Turnstile, mode invisible).
 *
 * Pourquoi : /api/waitlist et /api/subscribe envoient un mail ou un kit à
 * l'adresse saisie. Sans garde, un script pouvait les appeler en boucle et
 * faire partir des mails « La Trousse » vers n'importe qui (audit du 22/11/2026).
 *
 * `ltEnvoyer(url, options)` remplace `fetch` : il obtient un jeton Turnstile,
 * l'ajoute au corps JSON (`turnstile`), puis poste. Rien n'est visible pour le
 * visiteur. Si Turnstile ne répond pas (bloqueur, réseau), on poste quand même
 * sans jeton : le serveur accepte, mais avec un plafond beaucoup plus bas.
 * Un vrai visiteur n'est donc jamais bloqué par la garde elle-même.
 */
(function () {
  var CLE_SITE = '0x4AAAAAAGNS2dL-ASIHuuO1';
  var DELAI_MAX = 8000;

  function chargerScript() {
    if (window.turnstile || document.getElementById('lt-ts-js')) return;
    var s = document.createElement('script');
    s.id = 'lt-ts-js';
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    document.head.appendChild(s);
  }

  function attendreTurnstile(limite) {
    return new Promise(function (ok) {
      var debut = Date.now();
      (function boucle() {
        if (window.turnstile) return ok(true);
        if (Date.now() - debut > limite) return ok(false);
        setTimeout(boucle, 100);
      })();
    });
  }

  function jeton() {
    chargerScript();
    var debut = Date.now();
    return attendreTurnstile(DELAI_MAX).then(function (dispo) {
      if (!dispo) return '';
      return new Promise(function (ok) {
        var fini = false, wid = null;
        var boite = document.createElement('div');
        document.body.appendChild(boite);
        function rendre(t) {
          if (fini) return;
          fini = true;
          try { if (wid !== null) window.turnstile.remove(wid); } catch (e) {}
          if (boite.parentNode) boite.parentNode.removeChild(boite);
          ok(t || '');
        }
        setTimeout(function () { rendre(''); }, Math.max(1000, DELAI_MAX - (Date.now() - debut)));
        try {
          wid = window.turnstile.render(boite, {
            sitekey: CLE_SITE,
            callback: function (t) { rendre(t); },
            'error-callback': function () { rendre(''); },
            'expired-callback': function () { rendre(''); }
          });
        } catch (e) { rendre(''); }
      });
    });
  }

  window.ltEnvoyer = function (url, options) {
    options = options || {};
    return jeton().then(function (t) {
      var corps = {};
      try { corps = JSON.parse(options.body || '{}'); } catch (e) {}
      corps.turnstile = t;
      var o = {};
      for (var k in options) if (Object.prototype.hasOwnProperty.call(options, k)) o[k] = options[k];
      o.body = JSON.stringify(corps);
      return fetch(url, o);
    });
  };

  // Charger tôt : le jeton est prêt avant que le visiteur ait fini de taper.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', chargerScript);
  } else {
    chargerScript();
  }
})();
