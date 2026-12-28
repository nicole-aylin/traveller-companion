"""Build app/js/names-data.js (the default name lists) from the referee's name files.

The campaign database holds the lists the app uses (collection `names`). This file is only
the default set the database is seeded from, and the one "Reset to defaults" goes back to.

Run from anywhere:  python app/tools/build_names.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAMP = ROOT / 'campaign'
OUT = ROOT / 'app' / 'js' / 'names-data.js'

STRUCK = re.compile(r'^~~.*~~$')


def clean(items):
    """Trim, drop struck-out (used) names and empties, keep order, no repeats."""
    seen, out = set(), []
    for x in items:
        x = x.strip()
        if not x or STRUCK.match(x) or x.lower() in seen:
            continue
        seen.add(x.lower())
        out.append(x)
    return out


def sections(text):
    """Split Markdown into (heading, body) pairs at '## ' headings."""
    parts = re.split(r'^## +(.+)$', text, flags=re.M)
    return [(parts[i].strip(), parts[i + 1]) for i in range(1, len(parts), 2)]


SYSTEM_KEYS = [('Classical', 'classical'), ('Explorer', 'explorer'), ('Colonial', 'colonial'),
               ('Evocative', 'descriptive'), ('Abstract', 'worn'), ('Virtues', 'virtue'),
               ('Catalogue', 'catalogue')]


def systems():
    text = (CAMP / 'NAMES_STAR_SYSTEMS.md').read_text(encoding='utf-8')
    cats, parts = [], {}
    for head, body in sections(text):
        key = next((k for p, k in SYSTEM_KEYS if head.startswith(p)), None)
        if key:
            label = re.sub(r'\s*\(\d+.\d+\)$', '', head)
            names = re.findall(r'^\d+\.\s+(.+)$', body, flags=re.M)
            cats.append({'key': key, 'label': label, 'names': clean(names)})
        elif head.startswith('Mix-and-match'):
            for field in ('Roots', 'Suffixes', 'Modifiers'):
                m = re.search(r'\*\*' + field + r':\*\*\s*(.+)$', body, flags=re.M)
                parts[field.lower()] = clean(m.group(1).split(',')) if m else []
    return {'id': 'system', 'categories': cats, **parts}


def npcs():
    text = (CAMP / 'NAMES_NPCS.md').read_text(encoding='utf-8')
    cultures, neutral, nicknames = [], [], []
    for head, body in sections(text):
        if head.startswith('Gender-neutral'):
            line = next(l for l in body.splitlines() if ',' in l)
            neutral = clean(line.split(','))
        elif head.startswith('Spacer nicknames'):
            line = next(l for l in body.splitlines() if l.count(',') > 3)
            nicknames = clean(line.split(','))
        else:
            got = {}
            for field in ('Male', 'Female', 'Surnames'):
                m = re.search(r'\*\*' + field + r':\*\*\s*(.+)$', body, flags=re.M)
                if m:
                    got[field.lower()] = clean(m.group(1).split(','))
            if len(got) == 3:
                key = re.sub(r'[^a-z]+', '-', head.lower().split('(')[0]).strip('-')
                cultures.append({'key': key, 'label': head.split(' (')[0], **got})
    return {'id': 'npc', 'cultures': cultures, 'neutral': neutral, 'nicknames': nicknames}


SHIP_KEYS = [('Free traders', 'merchant'), ('Subsidised', 'corporate'), ('Scouts', 'scout'),
             ('Naval', 'naval'), ('Yachts', 'yacht'), ('Religious', 'religious')]
PIRATE_KEYS = [('Fearsome', 'pirateFearsome'), ('Mocking', 'pirateMocking'),
               ('Bland transponder names', 'transponder')]
TABLE_KEYS = [('Adjectives', 'adjective'), ('Nouns', 'noun'), ('Possessives', 'possessive'),
              ('"of the ___" endings', 'ofThe')]


def dotted(body):
    """The names in a section's '·'-separated lines."""
    out = []
    for line in body.splitlines():
        if '·' in line:
            out += line.split('·')
    return out


def ships():
    text = (CAMP / 'NAMES_SHIPS.md').read_text(encoding='utf-8')
    lists, tables = {}, {}
    for head, body in sections(text):
        key = next((k for p, k in SHIP_KEYS if head.startswith(p)), None)
        if key:
            lists[key] = clean(dotted(body))
        elif head.startswith('Pirates'):
            for label, k in PIRATE_KEYS:
                m = re.search(r'\*\*' + re.escape(label) + r':\*\*\s*(.+)$', body, flags=re.M)
                lists[k] = clean(m.group(1).split('·')) if m else []
        elif head.startswith('Mix-and-match'):
            for sub in re.split(r'^### +', body, flags=re.M)[1:]:
                title, rest = sub.split('\n', 1)
                k = next((k for p, k in TABLE_KEYS if title.startswith(p)), None)
                if not k:
                    continue
                cells = {}
                for row in re.findall(r'^\|\s*\d\d\s*\|.*$', rest, flags=re.M):
                    c = [x.strip() for x in row.strip('|').split('|')]
                    for i in range(0, len(c) - 1, 2):
                        cells[int(c[i])] = c[i + 1]
                tables[k] = [cells.get(t * 10 + u, '') for t in range(1, 7) for u in range(1, 7)]
    return {'id': 'ship', 'lists': lists, 'tables': tables}


def main():
    data = {'system': systems(), 'npc': npcs(), 'ship': ships()}
    js = ('// Default name lists, built from campaign/NAMES_*.md by app/tools/build_names.py.\n'
          '// Do not edit by hand: edit the campaign files and run the script again.\n'
          '// The app uses the copies in the campaign database (collection `names`); these seed it.\n'
          'export const NAME_DEFAULTS = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')
    OUT.write_text(js, encoding='utf-8')
    s, n, p = data['system'], data['npc'], data['ship']
    print('systems', sum(len(c['names']) for c in s['categories']), 'in', len(s['categories']), 'categories;',
          'roots', len(s['roots']), 'suffixes', len(s['suffixes']), 'modifiers', len(s['modifiers']))
    print('npc cultures', len(n['cultures']), 'neutral', len(n['neutral']), 'nicknames', len(n['nicknames']))
    print('ship lists', {k: len(v) for k, v in p['lists'].items()}, 'tables', {k: len(v) for k, v in p['tables'].items()})


if __name__ == '__main__':
    main()
