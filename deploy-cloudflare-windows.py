# Déploiement de la-trousse.fr depuis le Lenovo (Windows) — même travail que
# deploy-cloudflare.sh (écrit pour le Mac : rsync, ImageMagick, `stat -f`, `md5 -q`,
# `sed -i ''`). Mêmes étapes, même ordre, mêmes garde-fous :
#   copie sans les fichiers de travail → images en WebP 600 px rognées (PNG conservés,
#   WebP gardé seulement s'il est plus léger) → réécriture des références → contrôle
#   des images absentes → terser → empreinte dans le nom des JS → wrangler.
#
# Usage : python deploy-cloudflare-windows.py               → production
#         python deploy-cloudflare-windows.py --apercu nom  → https://nom.la-trousse.pages.dev
import hashlib, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageChops
sys.stdout.reconfigure(encoding="utf-8")

ICI = Path(__file__).resolve().parent
EXCLURE_NOMS = {'.git', 'netlify', 'node_modules', 'CLAUDE.md', 'README.md', 'seo.md', 'boutique', 'netlify.toml'}
EXCLURE_EXT = {'.sh', '.py'}
branche = sys.argv[2] if len(sys.argv) > 2 and sys.argv[1] == '--apercu' else ''
NPX = shutil.which('npx') or 'npx'

def copier(prep):
    for racine, dossiers, fichiers in os.walk(ICI):
        r = Path(racine)
        dossiers[:] = [d for d in dossiers if d not in EXCLURE_NOMS]
        for f in fichiers:
            src = r / f
            rel = src.relative_to(ICI)
            if f in EXCLURE_NOMS or src.suffix in EXCLURE_EXT or rel.as_posix() == 'data.json':
                continue
            dst = prep / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)

def rogner(im):
    # Équivalent de `-background none -fuzz 2% -trim` : on retire la bordure de la
    # couleur du coin haut-gauche (transparent ou fond uni des mockups).
    im = im.convert('RGBA')
    fond = Image.new('RGBA', im.size, im.getpixel((0, 0)))
    diff = ImageChops.difference(im, fond).convert('L').point(lambda v: 255 if v > 5 else 0)
    bbox = diff.getbbox()
    return im.crop(bbox) if bbox else im

def images(prep):
    convertis = []
    for f in (prep / 'img').rglob('*'):
        if f.suffix.lower() not in ('.png', '.jpg', '.jpeg'):
            continue
        out = f.with_suffix('.webp')
        try:
            im = rogner(Image.open(f))
            im.thumbnail((600, 600))
            im.save(out, 'WEBP', quality=80, method=6)
        except Exception:
            continue
        if out.stat().st_size >= f.stat().st_size:
            out.unlink(); continue
        convertis.append('/' + f.relative_to(prep).as_posix())
    return convertis

def textes(prep):
    return [p for p in prep.rglob('*') if p.suffix in ('.html', '.js') and p.is_file()]

def main():
    prep = Path(tempfile.mkdtemp())
    try:
        print('▶ Préparation'); copier(prep)
        print('▶ Images en WebP')
        conv = images(prep)
        if conv:
            for p in textes(prep):
                t = p.read_text(encoding='utf-8', errors='surrogateescape'); t0 = t
                for c in conv:
                    t = t.replace(c, c.rsplit('.', 1)[0] + '.webp')
                if t != t0: p.write_text(t, encoding='utf-8', errors='surrogateescape')
        manq = 0
        refs = set()
        for p in textes(prep):
            refs |= set(re.findall(r'/img/[A-Za-z0-9._/-]+\.(?:webp|png|jpg|jpeg|svg)', p.read_text(encoding='utf-8', errors='replace')))
        for r in sorted(refs):
            if not (prep / r.lstrip('/')).exists():
                print('  ⚠️ image référencée mais absente :', r); manq += 1
        print(f'  {len(conv)} image(s) converties' + (f' · {manq} référence(s) cassée(s)' if manq else ''))

        print('▶ Compression des fichiers JS')
        n = 0
        for src in sorted((prep / 'js').glob('*.js')):
            mini = src.with_suffix('.js.min')
            r = subprocess.run([NPX, '--yes', 'terser@5', str(src), '--compress', '--mangle', '--format',
                                "preamble='/*! la-trousse.fr — code protégé. Reproduction interdite. */'", '-o', str(mini)],
                               capture_output=True, shell=False)
            if r.returncode == 0 and mini.exists() and mini.stat().st_size:
                mini.replace(src); n += 1
            else:
                mini.unlink(missing_ok=True); print('  ⚠️', src.name, 'non compressé')
        print(f'  {n} fichier(s) compressé(s)')

        print('▶ Empreinte des fichiers JS')
        htmls = [p for p in prep.rglob('*.html')]
        for src in sorted((prep / 'js').glob('*.js')):
            h = hashlib.md5(src.read_bytes()).hexdigest()[:8]
            base = src.stem
            src.rename(src.with_name(f'{base}.{h}.js'))
            for p in htmls:
                t = p.read_text(encoding='utf-8', errors='surrogateescape')
                t2 = t.replace(f'/js/{base}.js', f'/js/{base}.{h}.js')
                if t2 != t: p.write_text(t2, encoding='utf-8', errors='surrogateescape')
            print(f'  {base}.js → {base}.{h}.js')
        for p in htmls:
            if re.search(r'/js/[A-Za-z0-9_-]+\.js"', p.read_text(encoding='utf-8', errors='replace')):
                sys.exit(f'✗ {p} référence encore un JS sans empreinte — arrêt.')

        cmd = [NPX, 'wrangler@4', 'pages', 'deploy', str(prep), '--project-name', 'la-trousse', '--commit-dirty=true']
        if branche: cmd += ['--branch', branche]
        print('▶ Déploiement', '(aperçu ' + branche + ')' if branche else '(production)')
        subprocess.run(cmd, check=True)
        print('✅ Aperçu : https://' + branche + '.la-trousse.pages.dev' if branche else '✅ Déployé.')
    finally:
        shutil.rmtree(prep, ignore_errors=True)

if __name__ == '__main__':
    main()
