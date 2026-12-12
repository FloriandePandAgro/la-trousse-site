#!/bin/bash
# Déploiement de la-trousse.fr sur Cloudflare Pages (projet « la-trousse »).
#
# 🔴 Pourquoi ce script existe : /js/agendas.js est servi avec un
#    `cache-control: max-age=14400` imposé par la zone. Déployé sous un nom
#    fixe, une mise à jour des couvertures mettrait jusqu'à 4 h à atteindre les
#    visiteurs — et le `?v=` ne sert à rien, la clé de cache Cloudflare ignore
#    la query string. L'empreinte doit donc aller dans le NOM du fichier.
#
# Le dossier de travail n'est jamais modifié : tout est préparé dans une copie.

#
# Usage : ./deploy-cloudflare.sh              → met en ligne la production
#         ./deploy-cloudflare.sh --apercu nom → publie un APERÇU sur
#           https://nom.la-trousse.pages.dev, sans toucher à la production.
#           Sert à faire relire une refonte avant de la mettre en ligne.

set -euo pipefail
cd "$(dirname "$0")"

BRANCHE=""
if [ "${1:-}" = "--apercu" ]; then
  BRANCHE="${2:?il manque le nom de la branche apercu}"
fi

PREP="$(mktemp -d)"
trap 'rm -rf "$PREP"' EXIT

echo "▶ Préparation"
rsync -a --exclude '.git' --exclude 'netlify' --exclude 'node_modules' \
      --exclude '*.sh' --exclude 'CLAUDE.md' --exclude 'README.md' --exclude 'seo.md' \
      --exclude '*.py' --exclude 'boutique' --exclude 'netlify.toml' --exclude '/data.json' \
      ./ "$PREP/"

echo "▶ Images en WebP"
# Les couvertures sont des PNG de 1600 px pesant jusqu'à 650 Ko, affichés à
# 230-460 px. La page SVT chargeait 6,5 Mo d'images. En WebP 600 px on tombe
# à ~50 Ko par couverture, sans différence visible à la taille d'affichage.
# ⚠️ Les PNG d'origine sont CONSERVÉS dans le déploiement : des références
#    externes (catalogue Meta, anciens liens) pointent encore dessus.
#
# 🔴 La réécriture .png → .webp ne doit porter QUE sur les images réellement
#    converties. Réécrite en aveugle, elle a cassé le logo Bookmundo des 9 pages
#    agendas (constaté le 19/08/2026) : ce PNG de 3 Ko donne un WebP plus lourd,
#    il n'était donc pas converti — mais la page pointait quand même vers un
#    `.webp` inexistant. On tient donc la liste des fichiers convertis.
CONVERTIS="$PREP/.convertis.txt"
: > "$CONVERTIS"
CONV=0
while IFS= read -r -d '' f; do
  rel="${f#$PREP/}"
  out="${f%.*}.webp"
  # -trim : les mockups sont des carrés de 1600 px dont ~35 % n'est que du vide
  # autour du livre. Sans rognage, la couverture s'affiche minuscule dans sa
  # carte et il faut agrandir la carte pour compenser. On rogne à la source.
  magick "$f" -background none -fuzz 2% -trim +repage \
              -resize '600x600>' -quality 80 -define webp:method=6 "$out" 2>/dev/null || continue
  # Ne garder le WebP que s'il est réellement plus léger
  if [ "$(stat -f%z "$out")" -ge "$(stat -f%z "$f")" ]; then rm -f "$out"; continue; fi
  printf '%s\n' "/${rel}" >> "$CONVERTIS"
  CONV=$((CONV+1))
done < <(find "$PREP/img" -type f \( -name '*.png' -o -name '*.jpg' -o -name '*.jpeg' \) -print0)

# Réécrit les références vers le .webp dans les HTML et les JS — uniquement pour
# les images qui ont bien un .webp à côté.
if [ -s "$CONVERTIS" ]; then
  SED_PROG="$PREP/.reecriture.sed"
  : > "$SED_PROG"
  while IFS= read -r chemin; do
    echo "s#$(printf '%s' "$chemin" | sed 's/[.[\*^$/]/\\&/g')#${chemin%.*}.webp#g" >> "$SED_PROG"
  done < "$CONVERTIS"
  find "$PREP" \( -name '*.html' -o -name '*.js' \) -type f -exec sed -i '' -f "$SED_PROG" {} +
  rm -f "$SED_PROG"
fi
rm -f "$CONVERTIS"

# Garde-fou : plus aucune page ne doit pointer vers une image absente du dépôt.
MANQUANTES=0
while IFS= read -r ref; do
  [ -f "$PREP$ref" ] || { echo "  ⚠️ image référencée mais absente : $ref"; MANQUANTES=$((MANQUANTES+1)); }
done < <(grep -rhoE '/img/[A-Za-z0-9._/-]+\.(webp|png|jpg|jpeg|svg)' "$PREP" --include='*.html' --include='*.js' | sort -u)
[ "$MANQUANTES" -gt 0 ] && echo "  $MANQUANTES référence(s) cassée(s) — à corriger"

AVANT=$(du -sk "$PREP/img" | cut -f1)
echo "  $CONV image(s) converties · dossier img/ : $((AVANT/1024)) Mo (PNG conservés)"

echo "▶ Compression des fichiers JS"
# Le code d'un site s'exécute chez le visiteur : il est, par construction,
# lisible par qui veut. On ne peut donc pas EMPÊCHER la copie — on peut la
# rendre pénible. Terser réécrit le code sans ses noms ni ses commentaires :
# le feuilletage devient un pâté d'une seule ligne, illisible sans un vrai
# travail de rétro-ingénierie. Les sources, elles, restent commentées ici.
#
# ⚠️ Passe AVANT l'empreinte : sinon le nom du fichier ne changerait pas quand
#    seule la compression change.
MINIFIES=0
for src in "$PREP"/js/*.js; do
  [ -e "$src" ] || continue
  if npx --yes terser@5 "$src" --compress --mangle \
       --format "preamble='/*! la-trousse.fr — code protégé. Reproduction interdite. */'" \
       -o "$src.min" 2>/dev/null && [ -s "$src.min" ]; then
    mv "$src.min" "$src"
    MINIFIES=$((MINIFIES+1))
  else
    rm -f "$src.min"
    echo "  ⚠️ $(basename "$src") non compressé (terser indisponible) — déployé tel quel"
  fi
done
echo "  $MINIFIES fichier(s) compressé(s)"

echo "▶ Empreinte des fichiers JS"
# 🔴 TOUS les fichiers de js/ sont empreintés, pas seulement agendas.js.
#    La zone impose `max-age=14400` : un JS déployé sous un nom fixe reste
#    servi 4 h dans sa version précédente. Le 19/08/2026, video.js modifié mais
#    non empreinté a fait planter les pages produit — l'ancien script cherchait
#    un élément que le nouveau balisage n'avait plus (`null.style`).
#
# 🔴 L'empreinte se calcule sur le fichier PRÉPARÉ : la réécriture .png → .webp
#    a déjà eu lieu. Calculée sur la source, elle ne bougeait pas quand seule
#    cette réécriture changeait — même nom, contenu différent.
for src in "$PREP"/js/*.js; do
  [ -e "$src" ] || continue
  base=$(basename "$src" .js)
  HASH=$(md5 -q "$src" | cut -c1-8)
  mv "$src" "$PREP/js/$base.$HASH.js"
  find "$PREP" -name '*.html' -type f -exec \
    sed -i '' "s|/js/$base\.js|/js/$base.$HASH.js|g" {} +
  echo "  $base.js → $base.$HASH.js"
done

# Garde-fou : plus aucune page ne doit référencer un JS sans empreinte.
if grep -rqE '/js/[A-Za-z0-9_-]+\.js"' "$PREP" --include='*.html'; then
  echo "✗ Une page référence encore un JS sans empreinte — arrêt." >&2
  grep -rhoE '/js/[A-Za-z0-9_-]+\.js"' "$PREP" --include='*.html' | sort -u >&2
  exit 1
fi

if [ -n "$BRANCHE" ]; then
  echo "▶ Aperçu sur Cloudflare Pages (branche $BRANCHE — la production n'est pas touchée)"
  npx wrangler@4 pages deploy "$PREP" --project-name la-trousse --commit-dirty=true --branch "$BRANCHE"
  echo "✅ Aperçu en ligne : https://$BRANCHE.la-trousse.pages.dev"
else
  echo "▶ Déploiement sur Cloudflare Pages (la-trousse)"
  npx wrangler@4 pages deploy "$PREP" --project-name la-trousse --commit-dirty=true
  echo "✅ Déployé."
fi
