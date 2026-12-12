// js/flipbook.js — le feuilletage « maison » des agendas.
//
// Remplace l'iframe Heyzine, qui imposait trois choses dont on ne voulait pas :
//   1. son logo « Heyzine Flipbooks » en filigrane sur chaque page ;
//   2. une barre d'icônes inutiles (loupe, plein écran, son, partage) ;
//   3. une couverture UNIQUE pour les 9 matières — la page EPS montrait la
//      couverture « Agenda Enseignant ».
//
// Ici la couverture est un paramètre : `data-couverture` sur le bloc. Le reste
// des pages est commun aux 9 matières (c'est le même intérieur), servi depuis
// /img/flip/. Chaque page reste remplaçable une par une (voir `data-pages`).
//
// 🔴 Les images sont générées en .webp DIRECTEMENT (script de génération :
//    outils/flipbook-generer.sh). deploy-cloudflare.sh convertit les PNG/JPG
//    de /img en WebP 600 px — largement trop petit pour une page qu'on lit.
//    Un fichier déjà en .webp n'est pas touché par cette moulinette.
//
// 🔴 Le CSS est injecté par ce fichier, pas recopié dans les 10 pages : la
//    moindre retouche de mise en page devrait sinon être répétée 10 fois.

(function () {
  var CSS = [
    '.lt-fb{--fb-papier:#fff;position:relative;margin:0 auto;max-width:1000px;user-select:none;-webkit-user-select:none;touch-action:pan-y}',
    // La page relevée grossit (perspective) et déborde du livre : le cadre la
    // recoupe, sinon elle passe par-dessus le titre de la section.
    '.lt-fb-cadre{overflow:hidden;padding:26px 0;margin:-26px 0}',
    '.lt-fb-scene{position:relative;margin:0 auto;perspective:4000px}',
    '.lt-fb-livre{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .42s ease}',
    '.lt-fb-page{position:absolute;top:0;height:100%;width:50%;overflow:hidden;background:var(--fb-papier);box-shadow:0 10px 30px -14px rgba(22,33,63,.45)}',
    '.lt-fb-g{left:0;box-shadow:0 10px 30px -14px rgba(22,33,63,.45),inset -14px 0 24px -18px rgba(22,33,63,.55)}',
    '.lt-fb-d{right:0;box-shadow:0 10px 30px -14px rgba(22,33,63,.45),inset 14px 0 24px -18px rgba(22,33,63,.55)}',
    // Couverture et dernière page : une seule page, recentrée sous le regard.
    '.lt-fb-page.lt-fb--vide{visibility:hidden}',
    // 🔴 `user-drag:none` n'est pas décoratif : sans lui, tirer une page démarre
    //    le glisser-déposer natif de l'image, le navigateur émet `pointercancel`
    //    et le feuilletage revient en arrière au lieu de tourner.
    // Loupe : sur téléphone, la double page d'évaluation s'affiche entière et
    // donc réduite. Ce bouton la rouvre page par page, comme le reste du livre.
    '.lt-fb-loupe{position:absolute;left:10px;top:10px;z-index:4;border:0;cursor:pointer;'
      + 'padding:8px 13px;border-radius:999px;background:#16213F;color:#fff;font:inherit;font-size:.78rem;'
      + 'font-weight:600;box-shadow:0 2px 8px rgba(22,33,63,.3);display:none;white-space:nowrap}',
    '.lt-fb--loupe .lt-fb-loupe{display:block}',
    '.lt-fb-page img,.lt-fb-face img{display:block;width:100%;height:100%;object-fit:contain;background:var(--fb-papier);-webkit-user-drag:none;user-drag:none}',
    '.lt-fb--simple .lt-fb-page{width:100%}',
    '.lt-fb--simple .lt-fb-g{display:none}',
    '.lt-fb--simple .lt-fb-d{box-shadow:none}',
    // La page en train de tourner : deux faces dos à dos.
    '.lt-fb-tourne{position:absolute;top:0;height:100%;width:50%;transform-style:preserve-3d;will-change:transform;pointer-events:none;display:none}',
    '.lt-fb-tourne.lt-fb--vue{display:block}',
    '.lt-fb--avant{right:0;transform-origin:left center}',
    '.lt-fb--arriere{left:0;transform-origin:right center}',
    '.lt-fb--simple .lt-fb-tourne{width:100%}',
    '.lt-fb-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:var(--fb-papier);overflow:hidden}',
    '.lt-fb-verso{transform:rotateY(180deg)}',
    // Ombre portée du pli, d'autant plus marquée que la page est relevée.
    '.lt-fb-pli{position:absolute;inset:0;pointer-events:none;opacity:0}',
    '.lt-fb-recto .lt-fb-pli{background:linear-gradient(to left,rgba(22,33,63,.30),rgba(22,33,63,0) 45%)}',
    '.lt-fb-verso .lt-fb-pli{background:linear-gradient(to right,rgba(22,33,63,.30),rgba(22,33,63,0) 45%)}',
    // Navigation : deux flèches, rien d'autre.
    '.lt-fb-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:5;width:44px;height:44px;border:0;border-radius:50%;background:#1e2d5a;color:#fff;font:700 22px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(30,45,90,.28);transition:opacity .2s,transform .15s}',
    '.lt-fb-nav:hover{transform:translateY(-50%) scale(1.08)}',
    '.lt-fb-nav[disabled]{opacity:.25;cursor:default;transform:translateY(-50%)}',
    '.lt-fb-prec{left:-8px}.lt-fb-suiv{right:-8px}',
    '@media(min-width:1100px){.lt-fb-prec{left:-26px}.lt-fb-suiv{right:-26px}}',
    '.lt-fb-pied{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:16px}',
    '.lt-fb-jauge{-webkit-appearance:none;appearance:none;width:min(360px,60%);height:6px;border-radius:6px;background:#e3e8f2;cursor:pointer}',
    '.lt-fb-jauge::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#1e2d5a;cursor:pointer;border:0}',
    '.lt-fb-jauge::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#1e2d5a;cursor:pointer;border:0}',
    '.lt-fb-num{font:700 13px/1 inherit;color:#5f6c8a;min-width:86px;text-align:center;font-variant-numeric:tabular-nums}',
    '.lt-fb-attente{position:absolute;inset:0;display:grid;place-items:center;color:#94a0bd;font:600 14px/1 inherit}',
    // Coupe-son : discret, dans la barre du bas. Pas une pastille posée sur la
    // page comme le faisait Heyzine — mais laisser un bruit sans moyen de le
    // couper serait pire.
    '.lt-fb-son{width:30px;height:30px;flex:none;border:0;border-radius:50%;background:transparent;color:#94a0bd;cursor:pointer;display:grid;place-items:center;padding:0}',
    '.lt-fb-son:hover{color:#1e2d5a;background:#eff2f9}',
    '.lt-fb-son svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.lt-fb-son .lt-fb-barre-son{display:none}',
    '.lt-fb-son[aria-pressed="false"] .lt-fb-onde{display:none}',
    '.lt-fb-son[aria-pressed="false"] .lt-fb-barre-son{display:inline}',
    // Sur téléphone la page occupe toute la largeur : des flèches posées
    // par-dessus masqueraient le contenu qu'on vient regarder. Elles
    // redescendent donc dans la barre du bas, avec le curseur.
    '@media(max-width:760px){',
    '  .lt-fb-nav,.lt-fb-nav[disabled],.lt-fb-nav:hover{position:static;transform:none;width:42px;height:42px;flex:none}',
    // Les flèches restent au CENTRE : à droite, elles passeraient sous les
    // pastilles flottantes du site (Amazon, aide), qui sont fixées en bas.
    '  .lt-fb-pied{flex-wrap:wrap;gap:10px 18px;margin-top:12px;justify-content:center}',
    '  .lt-fb-prec{order:1}.lt-fb-num{order:2;min-width:96px}.lt-fb-suiv{order:3}',
    '  .lt-fb-son{order:4}',
    '  .lt-fb-jauge{order:5;width:100%;flex:0 0 100%;height:8px}',
    '}'
  ].join('');

  // ── Le bruit de la page qui tourne ─────────────────────────────────────────
  //
  // Un sprite de trois vrais feuilletages (voir `son/SOURCE.md` — 🔴 lire la
  // note sur leur provenance avant d'y toucher).
  //
  // 🔴 Deux versions ont été refusées à l'oreille avant celle-ci :
  //    1. un froissement SYNTHÉTISÉ au filtre — un « pschhh » de vent, pas du
  //       papier : le bruit d'une page, c'est une grêle de micro-craquements ;
  //    2. de vrais extraits, mais trop forts et trop denses — « horrible ».
  //       Ce qui fait la douceur se mesure : niveau moyen bas ET rapport
  //       crête/moyenne ÉLEVÉ (22-25 dB), c'est-à-dire clairsemé.
  //
  // La synthèse reste comme filet de secours si le fichier ne se charge pas.
  var Son = {
    ctx: null,
    bruit: null,
    tampon: null,
    actif: true,
    // Sprite : une variante par créneau de 0,7 s (voir son/SOURCE.md).
    FICHIER: '/son/pages.mp3',
    CRENEAU: 0.7,
    VARIANTES: 3,
    precedente: -1,

    // Le contexte audio ne peut naître que d'un geste de l'internaute : tous les
    // navigateurs refusent de le démarrer autrement. Le premier tour de page EST
    // ce geste, donc on le crée au dernier moment.
    demarrer: function () {
      if (this.ctx) return this.ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { this.ctx = new AC(); } catch (e) { return null; }
      // Une seconde de bruit blanc, réutilisée à chaque page en piochant un
      // départ au hasard — inutile de la régénérer à chaque fois.
      var n = Math.floor(this.ctx.sampleRate);
      this.bruit = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      var d = this.bruit.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.charger();
      return this.ctx;
    },

    // Changer de bruitage en cours de route — sert à comparer plusieurs sons
    // sur la page de démonstration, sans recharger.
    utiliser: function (url, variantes) {
      this.FICHIER = url;
      this.VARIANTES = variantes || 4;
      this.tampon = null; this.enCours = false; this.echec = false; this.precedente = -1;
      if (this.ctx) this.charger();
    },

    // Va chercher les vraies pages. Une seule fois, et seulement quand le
    // contexte existe — donc jamais au chargement de la page : 20 Ko qu'on ne
    // télécharge que si l'internaute touche vraiment au feuilletage.
    charger: function () {
      if (this.tampon || this.enCours) return;
      this.enCours = true;
      var h = this;
      fetch(this.FICHIER)
        .then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(function (b) {
          return new Promise(function (ok, ko) { h.ctx.decodeAudioData(b, ok, ko); });
        })
        .then(function (t) {
          h.tampon = t;
          // Le tout premier tour de page arrive souvent avant la fin du
          // téléchargement : on le rattrape, s'il vient juste de se produire.
          if (h.attend && Date.now() - h.attend < 600) h.jouer(h.attendArriere);
          h.attend = 0;
        })
        .catch(function () { h.enCours = false; h.tampon = null; h.echec = true; });
    },

    jouer: function (arriere) {
      if (!this.actif) return;
      // Le curseur envoie un évènement par cran : sans ce filet, tirer dessus
      // déclencherait une mitraillette de froissements.
      var maintenant = Date.now();
      if (maintenant - (this.dernier || 0) < 140) return;
      this.dernier = maintenant;
      var c = this.demarrer();
      if (!c) return;
      if (c.state === 'suspended') c.resume();

      if (this.tampon) return this.jouerExtrait(c, arriere);
      // Pas encore chargé : on note l'envie, le chargement la rejouera.
      if (!this.echec) { this.attend = maintenant; this.attendArriere = arriere; return; }
      // Le fichier n'est pas venu : on retombe sur le froissement de synthèse.
      this.tisser(c, c.currentTime, arriere, this.bruit);
    },

    // Une variante au hasard, jamais deux fois la même d'affilée, avec une
    // petite variation de hauteur : c'est ce qui empêche l'oreille d'entendre
    // « un son de site web » à la place d'une page de papier.
    jouerExtrait: function (c, arriere) {
      var i = Math.floor(Math.random() * this.VARIANTES);
      if (i === this.precedente) i = (i + 1) % this.VARIANTES;
      this.precedente = i;

      var src = c.createBufferSource();
      src.buffer = this.tampon;
      src.playbackRate.value = 0.93 + Math.random() * 0.17;
      var vol = c.createGain();
      // Revenir en arrière fait moins de bruit qu'avancer : on effleure la page.
      vol.gain.value = (arriere ? 0.55 : 0.75) * (0.85 + Math.random() * 0.3);
      src.connect(vol); vol.connect(c.destination);
      var t = c.currentTime;
      src.start(t, i * this.CRENEAU, this.CRENEAU);
    },

    // Le graphe audio proprement dit, isolé pour pouvoir être rendu hors ligne
    // (OfflineAudioContext) quand on veut réécouter ou régler le froissement
    // sans cliquer dans la page.
    tisser: function (c, t, arriere, bruit) {
      var duree = 0.24 + Math.random() * 0.09;
      var aigu = 1800 + Math.random() * 700;

      var src = c.createBufferSource();
      src.buffer = bruit;
      src.loop = true;
      var filtre = c.createBiquadFilter();
      filtre.type = 'bandpass';
      filtre.Q.value = 0.9;
      filtre.frequency.setValueAtTime(aigu, t);
      filtre.frequency.exponentialRampToValueAtTime(650, t + duree);

      var vol = c.createGain();
      vol.gain.setValueAtTime(0.0001, t);
      vol.gain.exponentialRampToValueAtTime(arriere ? 0.26 : 0.32, t + 0.055);
      vol.gain.exponentialRampToValueAtTime(0.0001, t + duree);

      src.connect(filtre); filtre.connect(vol); vol.connect(c.destination);
      src.start(t, Math.random() * 0.7);
      src.stop(t + duree + 0.02);

      // Le petit claquement de fin, quand la page retombe sur la pile.
      var clac = c.createBufferSource();
      clac.buffer = bruit;
      var hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2600;
      var vc = c.createGain();
      var tc = t + duree * 0.82;
      vc.gain.setValueAtTime(0.0001, tc);
      vc.gain.exponentialRampToValueAtTime(0.13, tc + 0.012);
      vc.gain.exponentialRampToValueAtTime(0.0001, tc + 0.07);
      clac.connect(hp); hp.connect(vc); vc.connect(c.destination);
      clac.start(tc, Math.random() * 0.7);
      clac.stop(tc + 0.09);
    },
  };

  function style() {
    if (document.getElementById('lt-fb-css')) return;
    var s = document.createElement('style');
    s.id = 'lt-fb-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // --- un feuilletage ---------------------------------------------------
  function Feuilletage(bloc) {
    this.bloc = bloc;
    // Pages retirées du feuilletage. Le fichier reste sur le serveur, il n'est
    // simplement plus dans la séquence : les six pages « Suivi des élèves »
    // (p20 à p25) sont identiques, et les faire tourner six fois donne
    // l'impression d'un agenda qui se répète. On n'en montre qu'une, avec un
    // badge qui dit combien il y en a.
    //     data-sauter="21-25"   (intervalles et numéros, séparés par des virgules)
    var brut = parseInt(bloc.getAttribute('data-total'), 10) || 0;
    var sautees = {};
    (bloc.getAttribute('data-sauter') || '').split(',').forEach(function (bout) {
      bout = bout.trim();
      if (!bout) return;
      var bornes = bout.split('-');
      var a = parseInt(bornes[0], 10);
      var b = bornes.length > 1 ? parseInt(bornes[1], 10) : a;
      for (var k = a; k <= b; k++) sautees[k] = true;
    });
    // `sequence[i]` = la page RÉELLE affichée en position i+1. Toute la logique
    // de doubles pages continue de raisonner sur 1..total ; seule l'URL change.
    // Pages à montrer d'un seul tenant sur téléphone : une double page
    // d'évaluation coupée en deux n'a plus de sens, on l'affiche entière (plus
    // petite) plutôt qu'en deux moitiés incompréhensibles.
    //     data-fusionne="52-53:/img/flip/p52-53-eval.webp"
    this.fusion = null;
    var fus = (bloc.getAttribute('data-fusionne') || '').trim();
    if (fus) {
      var bits = fus.split(':');
      var bornes = bits[0].split('-');
      this.fusion = { a: parseInt(bornes[0], 10), b: parseInt(bornes[1], 10), src: bits.slice(1).join(':') };
    }
    this.brut = brut;
    this.sautees = sautees;
    this.sequence = [];
    for (var k2 = 1; k2 <= brut; k2++) if (!sautees[k2]) this.sequence.push(k2);

    // Pages qui DOIVENT rester à gauche d'une double, parce qu'elles forment un
    // ensemble avec la suivante : les deux moitiés du tableau d'évaluations, par
    // exemple. Retirer des pages ailleurs décale la parité et coupe la double en
    // deux sans prévenir. On rétablit en glissant une page blanche devant.
    //     data-double="52"
    var self = this;
    (bloc.getAttribute('data-double') || '').split(',').forEach(function (n) {
      n = parseInt(n, 10);
      if (!n) return;
      var i = self.sequence.indexOf(n);
      // La couverture est seule : une page est à gauche quand son rang est pair.
      if (i >= 0 && (i + 1) % 2 !== 0) self.sequence.splice(i, 0, 0);
    });
    this.total = this.sequence.length;
    this.sequenceLarge = this.sequence.slice();
    // Par défaut, le téléphone garde UNE page à la fois, comme le reste du
    // livre : c'est ce qui se lit. La double page entière est proposée en un
    // clic, pour ceux qui veulent voir la structure du tableau.
    this.deplie = true;
    this.prefixe = bloc.getAttribute('data-pages') || '/img/flip/p';
    this.couverture = bloc.getAttribute('data-couverture') || '';
    this.remplacees = {};
    (bloc.getAttribute('data-remplace') || '').split(',').forEach(function (paire) {
      var m = paire.split(':');
      if (m.length === 2 && m[0].trim() && m[1].trim()) this.remplacees[parseInt(m[0], 10)] = m[1].trim();
    }, this);
    this.ratio = parseFloat(bloc.getAttribute('data-ratio')) || 0.7071; // A4
    this.pos = 0;          // index de double page (0 = couverture seule)
    this.anime = false;
    this.cache = {};
    if (this.total > 0) this.monter();
  }

  // Pages remplacées, matière par matière. L'intérieur du flipbook est commun aux
  // 9 agendas, mais quelques pages ne le sont pas : la page d'anecdotes, par
  // exemple, montrait celles d'histoire-géo à tout le monde, y compris sur la
  // page maths ou EPS. `data-remplace` liste les exceptions :
  //     data-remplace="28:/img/flip/p28-maths.webp"
  // Plusieurs pages se séparent par une virgule.
  // Sur téléphone, les deux moitiés fusionnées ne comptent que pour une page.
  Feuilletage.prototype.refaireSequence = function () {
    var seq = this.sequenceLarge.slice();
    if (this.simple && this.fusion && !this.deplie) {
      var ia = seq.indexOf(this.fusion.a);
      var ib = seq.indexOf(this.fusion.b);
      if (ia >= 0 && ib === ia + 1) seq.splice(ia, 2, -this.fusion.a);
    }
    // La page blanche de calage ne sert qu'à l'affichage en double.
    if (this.simple) seq = seq.filter(function (n) { return n !== 0; });
    this.sequence = seq;
    this.total = seq.length;
  };

  Feuilletage.prototype.url = function (n) {
    if (n === 1 && this.couverture) return this.couverture;
    var reelle = (this.sequence && this.sequence[n - 1] !== undefined) ? this.sequence[n - 1] : n;
    if (reelle === 0) return this.prefixe.replace(/[^/]*$/, '') + 'blanc.webp';
    if (reelle < 0 && this.fusion) return this.fusion.src;
    if (this.remplacees && this.remplacees[reelle]) return this.remplacees[reelle];
    return this.prefixe + (reelle < 10 ? '0' + reelle : reelle) + '.webp';
  };

  // Double page `i` : 0 => [rien, 1] ; i => [2i, 2i+1] ; la dernière peut être
  // seule si le nombre de pages est pair.
  Feuilletage.prototype.gauche = function (i) { return i === 0 ? 0 : 2 * i; };
  Feuilletage.prototype.droite = function (i) {
    if (i === 0) return 1;
    var d = 2 * i + 1;
    return d <= this.total ? d : 0;
  };
  Feuilletage.prototype.dernier = function () {
    return this.simple ? this.total - 1 : Math.floor(this.total / 2);
  };

  Feuilletage.prototype.monter = function () {
    style();
    var h = this;
    this.bloc.innerHTML =
      '<div class="lt-fb-cadre"><div class="lt-fb-scene">' +
        '<div class="lt-fb-livre">' +
          '<div class="lt-fb-page lt-fb-g"><img alt=""></div>' +
          '<div class="lt-fb-page lt-fb-d"><img alt=""></div>' +
          '<div class="lt-fb-tourne">' +
            '<div class="lt-fb-face lt-fb-recto"><img alt=""><span class="lt-fb-pli"></span></div>' +
            '<div class="lt-fb-face lt-fb-verso"><img alt=""><span class="lt-fb-pli"></span></div>' +
          '</div>' +
        '</div>' +
      '</div></div>' +
      '<button class="lt-fb-nav lt-fb-prec" type="button" aria-label="Page précédente">‹</button>' +
      '<button class="lt-fb-nav lt-fb-suiv" type="button" aria-label="Page suivante">›</button>' +
      '<div class="lt-fb-pied">' +
        '<input class="lt-fb-jauge" type="range" min="0" step="1" aria-label="Aller à une page">' +
        '<span class="lt-fb-num" aria-live="polite"></span>' +
        '<button class="lt-fb-son" type="button" aria-pressed="true" title="Couper le bruit des pages" aria-label="Couper le bruit des pages">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true">' +
            '<path d="M11 5L6 9H3v6h3l5 4V5z"/>' +
            '<path class="lt-fb-onde" d="M15.5 8.5a5 5 0 010 7"/>' +
            '<path class="lt-fb-barre-son" d="M16 9.5l5 5M21 9.5l-5 5"/>' +
          '</svg>' +
        '</button>' +
      '</div>';

    var q = function (s) { return h.bloc.querySelector(s); };
    this.scene  = q('.lt-fb-scene');
    this.loupe = document.createElement('button');
    this.loupe.type = 'button';
    this.loupe.className = 'lt-fb-loupe';
    this.loupe.setAttribute('aria-label', 'Voir la double page entière');
    this.loupe.innerHTML = '<span aria-hidden="true">⤢</span> Double page';
    if (this.scene && this.scene.parentNode) this.scene.parentNode.appendChild(this.loupe);
    var moi = this;
    this.loupe.addEventListener('click', function () {
      // On mémorise la page réelle pour revenir exactement au même endroit.
      var reelle = moi.sequence[moi.pageD(moi.pos) - 1];
      moi.deplie = !moi.deplie;
      moi.loupe.innerHTML = moi.deplie
        ? '<span aria-hidden="true">⤢</span> Double page'
        : '<span aria-hidden="true">⤡</span> Page par page';
      moi.loupe.setAttribute('aria-label', moi.deplie ? 'Voir la double page entière' : 'Revenir page par page');
      moi.refaireSequence();
      var cible = reelle < 0 ? moi.fusion.a : (moi.deplie ? reelle : reelle);
      var i = moi.sequence.indexOf(cible);
      if (i < 0) i = moi.sequence.indexOf(-moi.fusion.a);
      moi.pos = Math.max(0, i);
      moi.peindre();
    });
    this.livre  = q('.lt-fb-livre');
    this.imgG   = q('.lt-fb-g img');
    this.imgD   = q('.lt-fb-d img');
    this.tourne = q('.lt-fb-tourne');
    this.recto  = q('.lt-fb-recto img');
    this.verso  = q('.lt-fb-verso img');
    this.pliR   = q('.lt-fb-recto .lt-fb-pli');
    this.pliV   = q('.lt-fb-verso .lt-fb-pli');
    this.btnP   = q('.lt-fb-prec');
    this.btnS   = q('.lt-fb-suiv');
    this.jauge  = q('.lt-fb-jauge');
    this.num    = q('.lt-fb-num');
    this.pied   = q('.lt-fb-pied');
    this.btnSon = q('.lt-fb-son');

    this.btnP.addEventListener('click', function () { h.aller(h.pos - 1); });
    this.btnS.addEventListener('click', function () { h.aller(h.pos + 1); });
    this.jauge.addEventListener('input', function () { h.aller(parseInt(this.value, 10), true); });

    // 🔴 La préférence n'est pas mémorisée : la règle du site interdit
    //    localStorage. Elle revient donc à « son actif » à chaque page.
    this.btnSon.addEventListener('click', function () {
      Son.actif = !Son.actif;
      this.setAttribute('aria-pressed', Son.actif ? 'true' : 'false');
      var libelle = Son.actif ? 'Couper le bruit des pages' : 'Remettre le bruit des pages';
      this.setAttribute('aria-label', libelle);
      this.title = libelle;
      if (Son.actif) Son.jouer(false);   // on fait entendre ce qu'on rallume
    });

    this.bloc.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft')  { h.aller(h.pos - 1); e.preventDefault(); }
      if (e.key === 'ArrowRight') { h.aller(h.pos + 1); e.preventDefault(); }
    });
    this.bloc.tabIndex = 0;

    this.glisser();

    var redim = function () { h.mesurer(); };
    window.addEventListener('resize', redim);
    if (window.ResizeObserver) new ResizeObserver(redim).observe(this.bloc);

    this.mesurer();
    this.peindre();
    this.precharger();

    // Le son est préparé dès que le feuilletage arrive à l'écran : sinon le
    // fichier arrive APRÈS la première page tournée, et la première reste
    // muette. Le contexte naît en sommeil — c'est permis — et ne se réveille
    // qu'au premier geste.
    if ('IntersectionObserver' in window) {
      var oeil = new IntersectionObserver(function (e) {
        if (e.some(function (x) { return x.isIntersecting; })) { Son.demarrer(); oeil.disconnect(); }
      }, { rootMargin: '250px' });
      oeil.observe(this.bloc);
    }
  };

  // Largeur disponible => hauteur du livre. Sous 760 px on passe à une seule
  // page : deux pages A4 côte à côte sur un téléphone sont illisibles.
  Feuilletage.prototype.mesurer = function () {
    var l = this.bloc.clientWidth || 1;
    var simple = window.matchMedia('(max-width:760px)').matches;
    if (simple !== this.simple) {
      var page = this.simple === undefined ? 1 : this.pagePrincipale();
      this.simple = simple;
      this.refaireSequence();
      this.bloc.classList.toggle('lt-fb--simple', simple);
      this.pos = simple ? Math.max(0, page - 1) : Math.floor(page / 2);
      this.placerFleches();
      this.peindre();
    }
    var largeurPage = simple ? l : l / 2;
    this.scene.style.height = Math.round(largeurPage / this.ratio) + 'px';
    this.scene.style.width = '100%';
  };

  // Ordinateur : les flèches flottent de part et d'autre du livre.
  // Téléphone : elles rejoignent la barre du bas, de chaque côté du curseur.
  Feuilletage.prototype.placerFleches = function () {
    if (this.simple) {
      this.pied.insertBefore(this.btnP, this.pied.firstChild);
      this.pied.appendChild(this.btnS);
    } else if (this.btnP.parentNode !== this.bloc) {
      this.bloc.insertBefore(this.btnP, this.pied);
      this.bloc.insertBefore(this.btnS, this.pied);
    }
  };

  Feuilletage.prototype.pagePrincipale = function () {
    return this.simple ? this.pos + 1 : (this.pos === 0 ? 1 : 2 * this.pos);
  };

  Feuilletage.prototype.pageG = function (i) { return this.simple ? 0 : this.gauche(i); };
  Feuilletage.prototype.pageD = function (i) { return this.simple ? i + 1 : this.droite(i); };

  Feuilletage.prototype.poser = function (img, n) {
    var page = img.parentNode;
    if (!n) {
      img.removeAttribute('src');
      if (page.classList.contains('lt-fb-page')) page.classList.add('lt-fb--vide');
      else img.style.visibility = 'hidden';
      return;
    }
    page.classList.remove('lt-fb--vide');
    img.style.visibility = '';
    var u = this.url(n);
    if (img.getAttribute('src') !== u) img.setAttribute('src', u);
  };

  // Une double page incomplète (couverture, dos) est ramenée au centre : sinon
  // la couverture s'affiche décalée à droite, avec un grand vide à sa gauche.
  Feuilletage.prototype.centrer = function (i) {
    if (this.simple) { this.livre.style.transform = ''; return; }
    var d = this.pageG(i) ? (this.pageD(i) ? 0 : 25) : -25;
    this.livre.style.transform = d ? 'translateX(' + d + '%)' : '';
  };

  Feuilletage.prototype.peindre = function () {
    this.poser(this.imgG, this.pageG(this.pos));
    this.poser(this.imgD, this.pageD(this.pos));
    this.centrer(this.pos);
    var max = this.dernier();
    this.btnP.disabled = this.pos <= 0;
    this.btnS.disabled = this.pos >= max;
    this.jauge.max = max;
    this.jauge.value = this.pos;
    var g = this.pageG(this.pos), d = this.pageD(this.pos);
    this.num.textContent = (g && d ? g + '–' + d : String(g || d)) + ' / ' + this.total;
    // La loupe n'apparaît que sur la double page concernée, jamais ailleurs.
    var n = this.sequence[this.pageD(this.pos) - 1];
    var concerne = this.simple && this.fusion
      && (n === -this.fusion.a || n === this.fusion.a || n === this.fusion.b);
    this.bloc.classList.toggle('lt-fb--loupe', !!concerne);
  };

  // js/stats.js écoute ces deux évènements pour remonter au CRM combien de
  // visiteurs ouvrent réellement le feuilletage, et jusqu'où ils vont.
  Feuilletage.prototype.signaler = function (nom) {
    if (nom === 'lt-fb-page' && !this.ouvert) {
      this.ouvert = true;
      document.dispatchEvent(new CustomEvent('lt-fb-ouvert'));
    }
    document.dispatchEvent(new CustomEvent(nom));
  };

  Feuilletage.prototype.precharger = function () {
    var pages = [], p = this.pagePrincipale();
    for (var n = p - 2; n <= p + 5; n++) if (n >= 1 && n <= this.total) pages.push(n);
    var h = this;
    pages.forEach(function (n) {
      var u = h.url(n);
      if (h.cache[u]) return;
      var im = new Image();
      im.src = u;
      h.cache[u] = im;
    });
  };

  // --- l'animation ------------------------------------------------------

  // Prépare la page qui tourne. `sens` : 1 en avant, -1 en arrière.
  Feuilletage.prototype.preparer = function (sens) {
    var vise = this.pos + sens;
    if (vise < 0 || vise > this.dernier()) return false;
    this.vise = vise;
    this.sens = sens;
    this.tourne.classList.remove('lt-fb--avant', 'lt-fb--arriere');
    this.tourne.classList.add(sens > 0 ? 'lt-fb--avant' : 'lt-fb--arriere');
    if (sens > 0) {
      // La face visible au départ est la page de droite actuelle ; son dos est
      // la page de gauche de la double page suivante.
      this.poser(this.recto, this.pageD(this.pos));
      this.poser(this.verso, this.simple ? 0 : this.pageG(vise));
      this.poser(this.imgD, this.pageD(vise));            // révélée par-dessous
    } else {
      this.poser(this.recto, this.simple ? this.pageD(this.pos) : this.pageG(this.pos));
      this.poser(this.verso, this.pageD(vise));
      this.poser(this.imgG, this.pageG(vise));
    }
    this.tourne.classList.add('lt-fb--vue');
    this.centrer(vise);          // le livre glisse pendant que la page tourne
    this.progres(0);
    return true;
  };

  Feuilletage.prototype.progres = function (p) {
    var a = (this.sens > 0 ? -180 : 180) * p;
    this.tourne.style.transform = 'rotateY(' + a + 'deg)';
    this.pliR.style.opacity = Math.min(1, p * 1.6);
    this.pliV.style.opacity = Math.min(1, (1 - p) * 1.6);
  };

  Feuilletage.prototype.finir = function (valide) {
    var h = this;
    var depart = this.p || 0;
    var cible = valide ? 1 : 0;
    var duree = 420 * Math.abs(cible - depart) + 60;
    if (!valide) this.centrer(this.pos);   // annulation : le livre revient
    var t0 = null;
    this.anime = true;
    // Le froissement accompagne le mouvement : il démarre avec l'animation,
    // pas à son terme.
    if (valide) Son.jouer(this.sens < 0);
    function pas(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / duree);
      var e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;  // easeInOutQuad
      h.progres(depart + (cible - depart) * e);
      if (k < 1) { requestAnimationFrame(pas); return; }
      h.tourne.classList.remove('lt-fb--vue');
      h.tourne.style.transform = '';
      h.anime = false;
      if (valide) { h.pos = h.vise; h.signaler('lt-fb-page'); }
      h.peindre();
      h.precharger();
    }
    requestAnimationFrame(pas);
  };

  Feuilletage.prototype.aller = function (i, direct) {
    if (this.anime) return;
    i = Math.max(0, Math.min(this.dernier(), i));
    if (i === this.pos) return;
    // Saut de plus d'une double page (la jauge) : pas d'animation de pli.
    if (direct || Math.abs(i - this.pos) > 1) {
      Son.jouer(i < this.pos);
      this.pos = i;
      this.peindre();
      this.precharger();
      this.signaler('lt-fb-page');
      return;
    }
    if (!this.preparer(i > this.pos ? 1 : -1)) return;
    this.p = 0;
    this.finir(true);
  };

  // Glisser-déposer : la page suit le doigt, et ne bascule que si on a passé
  // le tiers du chemin. Un simple clic sur une moitié tourne la page.
  Feuilletage.prototype.glisser = function () {
    var h = this, x0 = null, y0 = null, actif = false, bouge = false;

    // Ceinture et bretelles avec le CSS ci-dessus : Firefox ignore user-drag.
    this.scene.addEventListener('dragstart', function (e) { e.preventDefault(); });

    this.scene.addEventListener('pointerdown', function (e) {
      if (h.anime) return;
      x0 = e.clientX; y0 = e.clientY; actif = false; bouge = false;
      h.scene.setPointerCapture(e.pointerId);
    });

    this.scene.addEventListener('pointermove', function (e) {
      if (x0 === null || h.anime) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      if (!actif) {
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)) return;  // défilement vertical
        if (!h.preparer(dx < 0 ? 1 : -1)) { x0 = null; return; }
        actif = true; bouge = true;
      }
      var l = h.scene.clientWidth / (h.simple ? 1 : 2);
      h.p = Math.max(0, Math.min(1, (h.sens > 0 ? -dx : dx) / l));
      h.progres(h.p);
      e.preventDefault();
    });

    function relacher(e) {
      if (x0 === null) return;
      var dx = e.clientX - x0;
      x0 = null;
      if (actif) { h.finir(h.p > 0.33); actif = false; return; }
      if (bouge || Math.abs(dx) > 8) return;
      // Clic simple : moitié droite => page suivante, moitié gauche => avant.
      // Sur la couverture, il n'y a rien avant : un appui à gauche avance quand
      // même, plutôt que de ne rien faire.
      var r = h.scene.getBoundingClientRect();
      var cible = h.pos + ((e.clientX - r.left) > r.width / 2 ? 1 : -1);
      h.aller(cible < 0 ? h.pos + 1 : cible);
    }
    this.scene.addEventListener('pointerup', relacher);
    this.scene.addEventListener('pointercancel', function () { if (actif) { h.finir(false); actif = false; } x0 = null; });
  };

  function demarrer() {
    document.querySelectorAll('.lt-fb[data-total]').forEach(function (b) {
      if (b.dataset.monte === '1') return;
      b.dataset.monte = '1';
      b.feuilletage = new Feuilletage(b);
    });
  }

  // Exposé pour la page de démonstration, qui remonte le bloc quand on change
  // de matière.
  window.LTFeuilletage = { demarrer: demarrer, son: Son };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', demarrer);
  } else {
    demarrer();
  }
})();
