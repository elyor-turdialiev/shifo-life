"""Shifo Life text checks. Run from the repo root:  python3 .claude/skills/shifo-qa/scripts/check.py
Needs only Python 3 (no installs). Reports:
  1. copies out of step: a root page's text in one language differs from its uz/, ru/ or en/ copy
  2. a missing language: a page has more text in one language than another
  3. Uzbek apostrophes: o' or g' typed with a plain apostrophe instead of the letter U+02BB
  4. sitemap: a public page in a language folder that sitemap.xml does not list
  5. hidden notes: netlify.toml lost the rules that stop CLAUDE.md and .claude/ being served
Exit code 1 if anything is found."""
import os, re, sys
from html.parser import HTMLParser

LANGS = ('uz', 'ru', 'en')
PUBLIC = ['index', 'about', 'abroad', 'academy', 'book', 'clinic', 'contact', 'media', 'privacy']
PLATFORM = ['login', 'student', 'teacher']


class Spans(HTMLParser):
    """Collects the full text of every <span data-l="..."> (nested tags included), in page order."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = {l: [] for l in LANGS}
        self.stack = []  # [lang, depth, parts] for open data-l spans

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'span' and a.get('data-l') in LANGS:
            self.stack.append([a['data-l'], 0, []])
        elif self.stack and tag == 'span':
            self.stack[-1][1] += 1

    def handle_endtag(self, tag):
        if tag != 'span' or not self.stack:
            return
        if self.stack[-1][1]:
            self.stack[-1][1] -= 1
        else:
            lang, _, parts = self.stack.pop()
            self.out[lang].append(re.sub(r'\s+', ' ', ''.join(parts)).strip())

    def handle_data(self, data):
        for s in self.stack:
            s[2].append(data)


def spans(path):
    p = Spans()
    with open(path, encoding='utf-8') as f:
        p.feed(f.read())
    return p.out


problems = []
for page in PUBLIC + PLATFORM:
    if not os.path.exists(page + '.html'):
        problems.append(f'{page}.html: missing'); continue
    root = spans(page + '.html')
    counts = {l: len(root[l]) for l in LANGS}
    if len(set(counts.values())) > 1:
        problems.append(f'{page}.html: languages have different amounts of text {counts}')
    if page in PLATFORM:
        continue
    for l in LANGS:
        cp_path = f'{l}/{page}.html'
        if not os.path.exists(cp_path):
            problems.append(f'{cp_path}: missing'); continue
        cp = spans(cp_path)[l]
        if cp != root[l]:
            diff = next((i for i, (a, b) in enumerate(zip(root[l], cp)) if a != b), min(len(cp), len(root[l])))
            r = root[l][diff] if diff < len(root[l]) else '(nothing)'
            c = cp[diff] if diff < len(cp) else '(nothing)'
            problems.append(f'{cp_path}: out of step with {page}.html at text #{diff + 1}\n    root: {r[:120]}\n    copy: {c[:120]}')

bad_ap = re.compile(r"[oOgG]['’‘`]")
for page in PUBLIC:
    path = f'uz/{page}.html'
    if os.path.exists(path):
        for t in spans(path)['uz']:
            for m in bad_ap.finditer(t):
                problems.append(f"{path}: plain apostrophe in Uzbek, use oʻ / gʻ (U+02BB): ...{t[max(0, m.start() - 20):m.end() + 20]}...")

if os.path.exists('sitemap.xml'):
    locs = set(re.findall(r'<loc>([^<]+)</loc>', open('sitemap.xml', encoding='utf-8').read()))
    for page in PUBLIC:
        for l in LANGS:
            u = f'https://shifolife.com/{l}/' + ('' if page == 'index' else page)
            if u not in locs:
                problems.append(f'sitemap.xml: missing {u}')

toml = open('netlify.toml', encoding='utf-8').read() if os.path.exists('netlify.toml') else ''
for path in ('/CLAUDE.md', '/.claude/*'):
    if not re.search(r'from\s*=\s*"' + re.escape(path) + r'"[^\[]*status\s*=\s*404', toml):
        problems.append(f'netlify.toml: no 404 rule for {path}; the internal notes would be public on shifolife.com')

print('\n'.join(problems) if problems else 'OK: copies in step, all three languages complete, Uzbek apostrophes right, sitemap complete, notes hidden')
sys.exit(1 if problems else 0)
