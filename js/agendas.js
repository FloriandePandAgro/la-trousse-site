// js/agendas.js — source UNIQUE des couvertures, de leurs ASIN et de leurs noms.
// Utilisé par /agenda-votre-avis-compte ET par le parcours de /ressources.
//
// 🔴 GÉNÉRÉ depuis les pages produit /agendas/*.html, qui font foi. Le nom du
//    modèle vient de l'attribut alt, après le tiret cadratin :
//        alt="Agenda La Trousse Français couverture 2 — Le Petit Prince"
//    Ne pas éditer ce fichier à la main : corriger l'alt, puis régénérer.
//    Avant, chaque page portait sa propre liste et elles divergeaient : la page
//    d'avis affichait encore 6 agendas d'Histoire-Géo quand le site en vendait 14.

var LT_REVIEW_URL = 'https://www.amazon.fr/review/create-review/ref=cm_cr_othr_d_wr_but_top?ie=UTF8&channel=glance-detail&asin=';

// Page Amazon « Vos commandes à évaluer », pour qui ne trouve pas sa couverture
// (les modèles changent en cours d'année).
var LT_REVIEW_ORDERS = 'https://www.amazon.fr/review/review-your-purchases';

var LT_SUBJECTS = {
  svt: {
    name: 'SVT',
    items: [
      { img: '/img/1-agenda-svt-v2.png', asin: 'B0D7YSBP7H', titre: 'L\'ADN turquoise' },
      { img: '/img/2-agenda-svt-v2.png', asin: 'B0H4QFCN8L', titre: 'L\'Herbier' },
      { img: '/img/3-agenda-svt-v2.png', asin: 'B0H4139XYM', titre: 'Les Fossiles' },
      { img: '/img/4-agenda-svt-v2.png', asin: 'B0H4FVYCR6', titre: 'L\'ADN vert' },
      { img: '/img/5-agenda-svt-v2.png', asin: 'B0H41BZFPS', titre: 'L\'Abeille' },
      { img: '/img/6-agenda-svt-v2.png', asin: 'B0H412B89Z', titre: 'L\'ADN rose' },
      { img: '/img/7-agenda-svt-v2.png', asin: 'B0H4145VD3', titre: 'Marie Curie' },
      { img: '/img/8-agenda-svt-v2.png', asin: 'B0H6KNWYZC', titre: 'Le Colibri' },
      { img: '/img/9-agenda-svt-v2.png', asin: 'B0H6YHGJZ8', titre: 'Le Cabinet de curiosités' },
      { img: '/img/10-agenda-svt-v2.png', asin: 'B0H72CSLZ9', titre: 'Le Papillon' },
      { img: '/img/11-agenda-svt-v2.png', asin: 'B0H741RT7G', titre: 'La Méduse' },
      { img: '/img/12-agenda-svt-v2.png', asin: 'B0H6H8J3J2', titre: 'Le Labo' },
      { img: '/img/13-agenda-svt-v2.png', asin: 'B0H83V1PLX', titre: 'Le Cabinet botanique' },
      { img: '/img/14-agenda-svt-v2.png', asin: 'B0H6KLVBDS', titre: 'Le Panda' },
      { img: '/img/15-agenda-svt-v2.png', asin: 'B0H6KN2X2Q', titre: 'La Coccinelle' },
      { img: '/img/16-agenda-svt-v2.png', asin: 'B0H6QTFQFG', titre: 'Le Carnet naturaliste' },
      { img: '/img/17-agenda-svt-v2.png', asin: 'B0H6YKZTJ3', titre: 'La Grenouille' },
      { img: '/img/18-agenda-svt-v2.png', asin: 'B0H6YMWXBY', titre: 'L\'Océan' }
    ]
  },
  maths: {
    name: 'Maths',
    items: [
      { img: '/img/agenda-maths-1.png', asin: 'B0H7TCRGNF', titre: 'L\'Agenda de bord' },
      { img: '/img/agenda-maths-2.png', asin: 'B0HFHWP3L2', titre: 'Le Rubik\'s cube' }
    ]
  },
  pc: {
    name: 'Physique-Chimie',
    items: [
      { img: '/img/agenda-pc-2.png', asin: 'B0H7Z1PD9Y', titre: 'Schrödinger rouge' },
      { img: '/img/agenda-pc-3.png', asin: 'B0HC7NZP2K', titre: 'Schrödinger vert' },
      { img: '/img/agenda-pc-4.png', asin: 'B0HC87D4XN', titre: 'Schrödinger blanc' },
      { img: '/img/agenda-pc-5.png', asin: 'B0HBP8PSQC', titre: 'Alice au pays des merveilles' },
      { img: '/img/agenda-pc-6.png', asin: 'B0HBNW5HSP', titre: 'Alice et l\'échiquier' },
      { img: '/img/agenda-pc-7.png', asin: 'B0HF9DZ91N', titre: 'Galilée' }
    ]
  },
  francais: {
    name: 'Français',
    items: [
      { img: '/img/agenda-francais-1-v2.png', asin: 'B0H7TDZR69', titre: 'L\'Atelier' },
      { img: '/img/agenda-francais-2-v2.png', asin: 'B0H9NK2L96', titre: 'Le Petit Prince' },
      { img: '/img/agenda-francais-3-v2.png', asin: 'B0HB9RT28K', titre: 'Le Cubiste' },
      { img: '/img/agenda-francais-4-v2.png', asin: 'B0HB9P9H5L', titre: 'Paris cubiste' },
      { img: '/img/agenda-francais-5-v2.png', asin: 'B0HBB5D7HY', titre: 'Paris littéraire' },
      { img: '/img/agenda-francais-6-v2.png', asin: 'B0HBNP66PN', titre: 'Le Corbeau et le Renard' },
      { img: '/img/agenda-francais-7-v2.png', asin: 'B0HBP4BGNT', titre: 'Saint-Exupéry' },
      { img: '/img/agenda-francais-8-v2.png', asin: 'B0HFLLGMWW', titre: 'Marcel Proust' }
    ]
  },
  hg: {
    name: 'Histoire-Géo',
    items: [
      { img: '/img/hg-classique-1.png', asin: 'B0H79T7YZX', titre: 'L\'Atelier' },
      { img: '/img/hg-classique-2.png', asin: 'B0H9NTKP27', titre: 'Olympe de Gouges' },
      { img: '/img/hg-classique-3.png', asin: 'B0H9NV89YS', titre: 'Les Monuments' },
      { img: '/img/hg-classique-4.png', asin: 'B0H9NM7C2D', titre: 'L\'Antique' },
      { img: '/img/hg-classique-5.png', asin: 'B0HB9QZKW7', titre: 'Léonard de Vinci' },
      { img: '/img/hg-classique-6.png', asin: 'B0HBP2MQFL', titre: 'Napoléon' },
      { img: '/img/hg-classique-7.png', asin: 'B0HFKTK8VM', titre: 'Cléopâtre' },
      { img: '/img/hg-mytho-1.png', asin: 'B0HFGR6PY8', titre: 'Ulysse' },
      { img: '/img/hg-mytho-2.png', asin: 'B0HFGJBSZV', titre: 'Vénus' },
      { img: '/img/hg-mytho-3.png', asin: 'B0HFGQ338F', titre: 'Zeus' },
      { img: '/img/hg-mytho-4.png', asin: 'B0HFGFHTF1', titre: 'Poséidon' },
      { img: '/img/hg-mytho-5.png', asin: 'B0HFGRXHYF', titre: 'Hélios' },
      { img: '/img/hg-mytho-6.png', asin: 'B0HFGTSBKY', titre: 'Artémis' },
      { img: '/img/hg-mytho-7.png', asin: 'B0HFGS6QV5', titre: 'Athéna' }
    ]
  },
  eps: {
    name: 'EPS',
    items: [
      { img: '/img/agenda-eps-1.png', asin: 'B0H7TFQRH6', titre: 'L\'Agenda de bord' },
      { img: '/img/agenda-eps-2.png', asin: 'B0HDJK77PY', titre: 'Le Lion et le Rat' },
      { img: '/img/agenda-eps-3.png', asin: 'B0HDJNZ9QJ', titre: 'Héraclès' },
      { img: '/img/agenda-eps-4.png', asin: 'B0HDJSPTWG', titre: 'Atalante' },
      { img: '/img/agenda-eps-5.png', asin: 'B0HCSW8M5R', titre: 'La Flamme olympique' },
      { img: '/img/agenda-eps-6.png', asin: 'B0HDJNMJW8', titre: 'La Route' }
    ]
  },
  espagnol: {
    name: 'Espagnol',
    items: [
      { img: '/img/agenda-espa-1-v2.png', asin: 'B0H7TFJPQM', titre: '¡Hola!' },
      { img: '/img/agenda-espa-2-v2.png', asin: 'B0H9NJNMNZ', titre: 'La Guitare' },
      { img: '/img/agenda-espa-3-v2.png', asin: 'B0HDMVTM1D', titre: 'Les Danseuses' },
      { img: '/img/agenda-espa-5-v2.png', asin: 'B0HDMMYRNL', titre: 'Don Quichotte' },
      { img: '/img/agenda-espa-6-v2.png', asin: 'B0HDMR6K9P', titre: 'Le Flamenco' },
      { img: '/img/agenda-espa-8-v2.png', asin: 'B0HDMP8F5H', titre: 'Día de los Muertos' },
      { img: '/img/agenda-espa-9-v2.png', asin: 'B0HDMRY8BC', titre: 'Paulo Coelho' }
    ]
  },
  anglais: {
    name: 'Anglais',
    items: [
      { img: '/img/agenda-anglais-1.png', asin: 'B0H8757RWS', titre: 'Let\'s learn English!' },
      { img: '/img/agenda-anglais-2.png', asin: 'B0H95QXH5T', titre: 'Sherlock Holmes' },
      { img: '/img/agenda-anglais-3.png', asin: 'B0H95BZ11T', titre: 'Edgar Allan Poe' },
      { img: '/img/agenda-anglais-4.png', asin: 'B0H95GMFNN', titre: 'New York' },
      { img: '/img/agenda-anglais-5.png', asin: 'B0H9H51LC1', titre: 'Shakespeare' },
      { img: '/img/agenda-anglais-6.png', asin: 'B0H9LPTY49', titre: 'Alice bleue' },
      { img: '/img/agenda-anglais-7.png', asin: 'B0HCT7QKTV', titre: 'Alice et le Lapin blanc' },
      { img: '/img/agenda-anglais-8.png', asin: 'B0HCSSWJLN', titre: 'Route 66' }
    ]
  },
  enseignant: {
    name: 'Enseignant',
    items: [
      { img: '/img/1-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H8575XJF', titre: 'L\'Agenda Enseignant' },
      { img: '/img/2-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H8LSYQHL', titre: 'Le Hibou' },
      { img: '/img/3-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H8KG21QM', titre: 'L\'Agenda Enseignante' },
      { img: '/img/4-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H8NSKNHG', titre: 'Le Lycée général' },
      { img: '/img/5-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H8KD7CWT', titre: 'What the Phoque ?' },
      { img: '/img/6-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H95FJ2LQ', titre: 'Le Super agenda' },
      { img: '/img/7-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H95G6RC3', titre: 'Journal du professeur' },
      { img: '/img/8-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H9554B6W', titre: 'Atlas' },
      { img: '/img/9-agenda-prof-college-lycee-3d-v4.png', asin: 'B0H957XC42', titre: 'What the Phoque ? lycée' }
    ]
  },
};
