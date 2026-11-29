#!/usr/bin/env python3
"""Generate the German pages (de/*.html) from the English pages + js/translations.js.
Run from the site root after ANY content change:  python3 tools/build_de.py
Edit text in js/translations.js (and the English HTML); never edit de/*.html by hand."""
import re, json, html, os
BASE = "https://snape-conservation.com"
PAGES = {"index.html": "", "services.html": "services", "about.html": "about", "contact.html": "contact", "privacy.html": "privacy", "imprint.html": "imprint"}
# German URL slugs (file name without .html); the home page stays index
DE_SLUG = {"index.html": "", "services.html": "leistungen", "about.html": "ueber-uns", "contact.html": "kontakt", "privacy.html": "datenschutz", "imprint.html": "impressum"}
DE_FILE = {k: ("index.html" if v == "" else v + ".html") for k, v in DE_SLUG.items()}

import subprocess
tr = json.loads(subprocess.check_output(["node", "-e",
    "const fs=require('fs');const src=fs.readFileSync('js/translations.js','utf8')+';process.stdout.write(JSON.stringify(translations.de))';eval(src.replace('const translations','var translations'))"]))
esc = lambda s: html.escape(s, quote=False)
escq = lambda s: html.escape(s, quote=True)

def alt_links(path, slug):
    en = f"{BASE}/{path}"; de = f"{BASE}/de/{slug}"
    return (f'<link rel="alternate" hreflang="en" href="{en}">\n'
            f'<link rel="alternate" hreflang="de" href="{de}">\n'
            f'<link rel="alternate" hreflang="x-default" href="{en}">\n')

for src, path in PAGES.items():
    h = open(src, encoding="utf-8").read()
    # 1) make sure the English page carries hreflang links
    slug = DE_SLUG[src]
    h = re.sub(r'<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n', "", h)
    h = re.sub(r'(<link rel="canonical"[^>]*>\n)', lambda m: m.group(1) + alt_links(path, slug), h, count=1)
    open(src, "w", encoding="utf-8").write(h)
    d = h
    # 2) translate text
    def repl_text(m):
        key = m.group(3)
        return m.group(1) + (esc(tr[key]) if key in tr else m.group(4)) + m.group(5)
    d = re.sub(r'(<(\w+)[^>]*\sdata-i18n="([^"]+)"[^>]*>)(.*?)(</\2>)', repl_text, d, flags=re.S)
    def repl_attr(attr, target):
        def f(m):
            tag = m.group(0); k = re.search(attr + r'="([^"]+)"', tag).group(1)
            if k not in tr: return tag
            return re.sub(r'\s' + target + r'="[^"]*"', f' {target}="{escq(tr[k])}"', tag, count=1)
        return f
    d = re.sub(r'<[^>]*\sdata-i18n-content="[^"]+"[^>]*>', repl_attr("data-i18n-content", "content"), d)
    d = re.sub(r'<[^>]*\sdata-i18n-placeholder="[^"]+"[^>]*>', repl_attr("data-i18n-placeholder", "placeholder"), d)
    d = re.sub(r'<img\b[^>]*\sdata-i18n-alt="[^"]+"[^>]*>', repl_attr("data-i18n-alt", "alt"), d)
    # 3) German image variants
    d = re.sub(r'(<img\b[^>]*?\ssrc=")([^"]+)("[^>]*?\sdata-src-de=")([^"]+)(")',
               lambda m: m.group(1) + m.group(4) + m.group(3) + m.group(4) + m.group(5), d)
    # 4) language, canonical, og:url
    d = d.replace('<html lang="en">', '<html lang="de">', 1)
    de_url = f"{BASE}/de/{slug}"
    d = re.sub(r'(<link rel="canonical" href=")[^"]*', r'\g<1>' + de_url, d, count=1)
    d = re.sub(r'(<meta property="og:url" content=")[^"]*', r'\g<1>' + de_url, d, count=1)
    d = d.replace('<meta property="og:type"', '<meta property="og:locale" content="de_CH">\n<meta property="og:type"', 1)
    if "ld+json" in d:
        d = re.sub(r'("description": ")[^"]*', lambda m: m.group(1) + "Atelier für Konservierung und Restaurierung von Gemälden und Skulpturen.", d, count=1)
    # 5) asset paths now live one level up
    d = re.sub(r'((?:src|href|data-src-de)=")((?:images|css|js)/)', r'\1../\2', d)
    # internal page links point to the German file names
    for en_file, de_file in DE_FILE.items():
        d = d.replace(f'href="{en_file}"', f'href="{de_file}"')
    os.makedirs("de", exist_ok=True)
    open(os.path.join("de", DE_FILE[src]), "w", encoding="utf-8").write(d)
    print("built de/" + src)

# sitemap with hreflang alternates
sm = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
for src_, path in PAGES.items():
    slug = DE_SLUG[src_]
    for loc in (f"{BASE}/{path}", f"{BASE}/de/{slug}"):
        sm.append(f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>2026-11-29</lastmod>")
        for lang, u in (("en", f"{BASE}/{path}"), ("de", f"{BASE}/de/{slug}")):
            sm.append(f'    <xhtml:link rel="alternate" hreflang="{lang}" href="{u}"/>')
        sm.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{BASE}/{path}"/>\n  </url>')
sm.append("</urlset>")
open("sitemap.xml", "w", encoding="utf-8").write("\n".join(sm) + "\n")
