// js/video.js — vidéo YouTube en tête des pages produit.
//
// Deux versions par matière : la vidéo classique (16/9) sur ordinateur, le
// Short (9/16) sur mobile. Le choix se fait à la largeur de l'écran.
//
// 🔴 Le son ne PEUT PAS être actif au démarrage. Tous les navigateurs bloquent
//    la lecture automatique sonore tant que l'internaute n'a pas interagi avec
//    la page : demander `mute=0` ne donne pas du son, ça empêche la vidéo de
//    démarrer du tout. On fait donc comme Instagram et TikTok : lecture
//    automatique en silencieux, en boucle, avec un bouton son bien visible qui
//    l'active en un clic.
//
// La vidéo ne démarre qu'une fois VISIBLE à l'écran (IntersectionObserver) :
// sans ça, chaque page tirerait le lecteur YouTube (~1 Mo) au chargement.

(function () {
  var MOBILE = window.matchMedia('(max-width: 760px)');

  function idPour(bloc) {
    var court = bloc.getAttribute('data-short');
    var longue = bloc.getAttribute('data-long');
    // Toutes les matières n'ont pas de Short : on retombe sur la vidéo longue.
    return (MOBILE.matches && court) ? court : longue;
  }

  function ratio(bloc) {
    bloc.classList.toggle('lt-yt--court', MOBILE.matches && !!bloc.getAttribute('data-short'));
  }

  function lancer(bloc) {
    var id = idPour(bloc);
    if (!id || bloc.dataset.lance === '1') return;
    bloc.dataset.lance = '1';
    ratio(bloc);

    var f = document.createElement('iframe');
    // `playlist=<id>` est indispensable : sans lui, `loop=1` est ignoré sur
    // une vidéo seule. C'est une bizarrerie de l'API YouTube, pas une option.
    f.src = 'https://www.youtube-nocookie.com/embed/' + id
          + '?autoplay=1&mute=1&loop=1&playlist=' + id
          + '&controls=0&rel=0&playsinline=1&modestbranding=1&enablejsapi=1';
    f.title = bloc.getAttribute('data-titre') || 'Présentation de l’agenda';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; web-share';
    f.setAttribute('allowfullscreen', '');
    bloc.insertBefore(f, bloc.firstChild);
    bloc.classList.add('lt-yt--joue');
  }

  function brancherSon(bloc) {
    var btn = bloc.querySelector('.lt-yt-son');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var f = bloc.querySelector('iframe');
      if (!f) return;
      var actif = bloc.classList.toggle('lt-yt--sonne');
      // Commandes de l'API iframe YouTube, sans charger sa bibliothèque.
      f.contentWindow.postMessage(JSON.stringify({
        event: 'command',
        func: actif ? 'unMute' : 'mute',
        args: []
      }), '*');
      btn.setAttribute('aria-label', actif ? 'Couper le son' : 'Activer le son');
      btn.setAttribute('aria-pressed', actif ? 'true' : 'false');
    });
  }

  document.querySelectorAll('.lt-yt').forEach(function (bloc) {
    ratio(bloc);
    brancherSon(bloc);

    if ('IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) {
          if (e.isIntersecting) { lancer(bloc); obs.disconnect(); }
        });
      }, { rootMargin: '150px' });
      obs.observe(bloc);
    } else {
      lancer(bloc);
    }
  });

  // Rotation du téléphone : on rebascule le format tant que rien n'est lancé.
  MOBILE.addEventListener('change', function () {
    document.querySelectorAll('.lt-yt').forEach(function (bloc) {
      if (bloc.dataset.lance !== '1') ratio(bloc);
    });
  });
})();
