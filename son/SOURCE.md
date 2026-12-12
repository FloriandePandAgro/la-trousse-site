# Les bruitages du feuilletage

## `pages.mp3` — celui qui tourne sur le site

🔴 **Ce sont les trois sons de feuilletage de Heyzine** (`flip-ct-sm`,
`flip-ct-md`, `flip-ct-lg`, servis en clair depuis `cdnm.heyzine.com`).
Florian les a choisis à l'oreille le 20/08/2026, après comparaison en direct
avec la version libre de droits — « la référence est plus douce, c'est mieux ».
C'est un choix assumé : **ce bruitage appartient à Heyzine**, le service qu'on
remplace, et il est servi ici sans licence. Si un jour ça pose problème,
`pages-papier.mp3` est prêt à prendre sa place — il suffit de renommer.

Trois variantes, une par créneau de 0,7 s.

## `pages-papier.mp3` — la solution de repli, libre de droits

Quatre vrais tournages de page découpés dans
[Book paper pages assorted.ogg](https://commons.wikimedia.org/wiki/File:Book_paper_pages_assorted.ogg)
(auteur « stephan », **domaine public**), puis retravaillés pour sonner comme la
référence :

1. **Égalisation** — les extraits bruts n'avaient aucun corps entre 500 Hz et
   2 kHz, que du craquement aigu. Correction bande par bande (`firequalizer`)
   mesurée sur la référence : l'écart de spectre tombe de 5–10 dB à 0,5–1,2 dB.
2. **Adoucissement** — la référence est 2 à 4 fois moins forte en moyenne, avec
   un rapport crête/moyenne PLUS grand (22–25 dB contre 13–20) : un souffle
   clairsemé, pas un tapis de craquements. D'où une expansion douce, une attaque
   portée à 28 ms, et un calage sur le même niveau moyen.
3. Sélection automatique des 4 extraits les plus proches, spectre **et**
   dynamique.

Quatre variantes, une par créneau de 0,7 s. Les scripts de fabrication
(`rapprocher.py`, `egaliser.py`, `adoucir.py`, `selection.py`) sont dans les
fichiers de travail de la session du 19/08/2026.

## Comment le code s'en sert

`js/flipbook.js` tire une variante au hasard à chaque page tournée, jamais deux
fois la même d'affilée, avec une variation de hauteur de ±10 %. Le fichier n'est
téléchargé qu'à l'entrée du feuilletage dans l'écran.

⚠️ **Le nom du fichier est fixe et la zone Cloudflare le met en cache.** Pour
changer de bruitage, changer aussi le NOM (`pages2.mp3`) et la constante
`FICHIER` dans `js/flipbook.js` — sinon les visiteurs garderont l'ancien
pendant des heures.
