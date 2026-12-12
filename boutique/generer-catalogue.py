#!/usr/bin/env python3
"""Génère le flux produits du catalogue Meta « Agenda La trousse ».

🔴 La source de vérité est le SITE EN PRODUCTION, jamais le dépôt : c'est lui qui
   porte l'association couverture ↔ ASIN, et elle change à chaque republication
   KDP/Bookmundo. Une couverture en vente s'y écrit
   `<a class="lt-cov" href="https://www.amazon.fr/dp/ASIN">`, une couverture pas
   encore publiée `<div class="lt-cov lt-cov-nyd">`.

⚠️ Le champ `link` pointe DIRECTEMENT vers Amazon (demande de Florian, 27/08/2026).
   Meta a historiquement refusé les catalogues qui pointent une place de marché ;
   si des produits repassent en « Refusé » dans Commerce Manager, c'est la cause à
   regarder en premier — repasser `link` sur https://la-trousse.fr/agendas/<slug>
   suffit à revenir en arrière (le paramètre LIEN_AMAZON_DIRECT ci-dessous).

Les couvertures sans ASIN (« à réserver ») n'ont aucune destination Amazon.
GARDER_SANS_ASIN les conserve dans le flux, en pointant la page la-trousse.fr de
leur matière (la popup de réservation y attend le visiteur) ; à False elles sont
exclues.

Usage : python3 boutique/generer-catalogue.py [fichier-de-sortie.csv]
"""

import csv
import html
import json
import re
import sys
import urllib.request

LIEN_AMAZON_DIRECT = True          # False → le lien repointe sur la-trousse.fr
GARDER_SANS_ASIN = True            # garder les couvertures pas encore sur Amazon
BASE = 'https://la-trousse.fr'
SORTIE = sys.argv[1] if len(sys.argv) > 1 else 'catalogue-instagram.csv'

MATIERES = {
    'svt': 'SVT',
    'physique-chimie': 'Physique-Chimie',
    'maths': 'Maths',
    'francais': 'Français',
    'histoire-geographie': 'Histoire-Géo',
    'eps': 'EPS',
    'espagnol': 'Espagnol',
    'enseignant': 'Enseignant',
    'anglais': 'Anglais',
}

# Texte de vente par matière. Le « {n} » reçoit le nombre de couvertures
# RÉELLEMENT en vente au moment de la génération — pas un chiffre figé.
DESCRIPTIONS = {
    'svt': "Agenda de bord 2026-2027 conçu pour les professeurs de SVT. 214 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séances, carnet de notes et de réunions. {n} couvertures au choix.",
    'physique-chimie': "Agenda de bord 2026-2027 conçu pour les professeurs de physique-chimie. 214 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séances, carnet de notes et de réunions. {n} couvertures au choix.",
    'maths': "Agenda de bord 2026-2027 conçu pour les professeurs de mathématiques. 214 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séances, carnet de notes et de réunions. {n} couvertures au choix.",
    'francais': "Agenda de bord 2026-2027 conçu pour les professeurs de français. 214 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séances, carnet de notes et de réunions. {n} couvertures au choix.",
    'histoire-geographie': "Agenda de bord 2026-2027 conçu pour les professeurs d'histoire-géographie. 214 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séances, carnet de notes et de réunions. {n} couvertures au choix.",
    'eps': "Agenda de bord 2026-2027 conçu pour les professeurs d'EPS. 214 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séances, carnet de notes et de réunions. {n} couvertures au choix.",
    'espagnol': "Agenda de bord 2026-2027 conçu pour les professeurs d'espagnol. 214 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séances, carnet de notes et de réunions. {n} couvertures au choix.",
    'enseignant': "Agenda de bord 2026-2027 conçu pour les enseignants du collège et du lycée. 214 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séances, carnet de notes et de réunions. {n} couvertures au choix.",
    'anglais': "Agenda de bord 2026-2027 conçu pour les professeurs d'anglais. 208 pages au format A4 : planning annuel, calendrier scolaire, suivi de classes et d'élèves, préparation des séquences, carnet de notes et de réunions. {n} couvertures au choix.",
}

# ⚠️ Formule EXACTE des titres déjà en ligne dans le catalogue Meta, relevée le
# 27/08/2026 : « Agenda de bord Prof de Espagnol 2026-2027 — modèle 5 ». Le « de »
# n'est pas élidé (« de Espagnol », « de Anglais ») : c'est la forme existante, ne
# pas la « corriger » sans le décider — sinon les 97 produits sont renommés.
def titre(nom, i, alt):
    """Le NOM de la couverture vit dans l'attribut alt de son image sur le site
    (« … — Sherlock Holmes », « … — Les Monuments »). On le reprend : le catalogue
    Meta nommait déjà ainsi la couverture Histoire-Géo n° 3. À défaut, « modèle N ».
    """
    marque = alt.rsplit('—', 1)[-1].strip() if '—' in alt else ''
    if marque and len(marque) < 60:
        return f"Agenda de bord Prof de {nom} 2026-2027 — {marque}"
    return f"Agenda de bord Prof de {nom} 2026-2027 — modèle {i}"


COLONNES = ['id', 'title', 'description', 'availability', 'condition', 'price',
            'link', 'image_link', 'brand', 'google_product_category',
            'product_type', 'quantity_to_sell_on_facebook', 'lien_amazon']

# Une couverture est soit un <a> (en vente, avec son ASIN), soit un <div nyd>
# (pas encore publiée). Elles sont lues DANS L'ORDRE DU DOCUMENT : cet ordre EST
# la numérotation affichée sur le site — vérifié, les `data-num` des couvertures
# en attente tombent exactement sur leur position.
# ⚠️ L'ASIN s'écrit `/dp/XXXX` mais aussi `/gp/product/XXXX?…` (une couverture de
#    physique-chimie) : ne matcher que `/dp/` en oubliait une.
COUV = re.compile(
    r'<a class="lt-cov" href="[^"]*?amazon\.fr/(?:dp|gp/product)/([A-Z0-9]{10})[^"]*"[^>]*>(.*?)</a>'
    r'|<div class="lt-cov lt-cov-nyd"([^>]*)>(.*?)</div>', re.S)
IMG = re.compile(r'<img[^>]*src="([^"]+)"')
ALT = re.compile(r'<img[^>]*alt="([^"]*)"')


def lire(slug):
    req = urllib.request.Request(f'{BASE}/agendas/{slug}',
                                 headers={'User-Agent': 'la-trousse-catalogue/1.0'})
    return urllib.request.urlopen(req).read().decode('utf-8', 'replace')


def main():
    lignes = []
    resume = []
    for slug, nom in MATIERES.items():
        page = lire(slug)
        couvertures = []
        for m in COUV.finditer(page):
            asin, dedans_a, attrs, dedans_div = m.groups()
            dedans = dedans_a if asin else dedans_div
            img = IMG.search(dedans or '')
            if not img:
                print(f"⚠️  {nom} : une couverture sans image, ignorée")
                continue
            alt = ALT.search(dedans or '')
            couvertures.append((asin, html.unescape(img.group(1)),
                                html.unescape(alt.group(1)) if alt else ''))

        n_vente = sum(1 for c in couvertures if c[0])
        resume.append((nom, n_vente, len(couvertures) - n_vente))

        for i, (asin, image, alt) in enumerate(couvertures, start=1):
            if asin is None and not GARDER_SANS_ASIN:
                continue
            amazon = f'https://www.amazon.fr/dp/{asin}' if asin else ''
            lignes.append({
                'id': f'{slug}-{i}',
                'title': titre(nom, i, alt),
                'description': DESCRIPTIONS[slug].format(n=n_vente) + ('' if asin else
                    " Cette couverture n'est pas encore publiée : réservez-la sur "
                    "la-trousse.fr et vous serez prévenu dès sa sortie."),
                'availability': 'in stock' if asin else 'out of stock',
                'condition': 'new',
                'price': '11.99 EUR',
                'link': (amazon if LIEN_AMAZON_DIRECT else f'{BASE}/agendas/{slug}')
                        if asin else f'{BASE}/agendas/{slug}',
                'image_link': image if image.startswith('http') else BASE + image,
                'brand': 'La Trousse',
                'google_product_category': '922',
                'product_type': f'Agendas enseignants > {nom}',
                'quantity_to_sell_on_facebook': '100' if asin else '0',
                'lien_amazon': amazon,
            })

    with open(SORTIE, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=COLONNES)
        w.writeheader()
        w.writerows(lignes)

    for nom, n, reserve in resume:
        suite = "gardées" if GARDER_SANS_ASIN else "exclues"
        print(f"{nom:18} {n:3} en vente   ({reserve} à réserver, {suite})")
    print(f"\n{len(lignes)} produits écrits dans {SORTIE}")
    print("lien =", "AMAZON DIRECT" if LIEN_AMAZON_DIRECT else "page la-trousse.fr")


if __name__ == '__main__':
    main()
