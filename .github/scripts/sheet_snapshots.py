"""Download each sheet listed in $SOURCES into data/sheets/ (see .github/workflows/sheet-snapshots.yml).
A download that fails, or comes back as an HTML error page, leaves the previous copy in place."""
import os, re, urllib.parse, urllib.request

def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def target(line):
    m = re.search(r'/spreadsheets/d/e/([^/]+)/pub\?.*?gid=(\d+)', line)
    if m:
        return line, f'data/sheets/{m.group(1)}/{m.group(2)}.csv'
    sheet, tab = line.split('|', 1)
    url = (f'https://docs.google.com/spreadsheets/d/{sheet}/gviz/tq?tqx=out:csv'
           f'&sheet={urllib.parse.quote(tab)}&range=A1:Z1000')
    return url, f'data/sheets/{sheet}/{slug(tab)}.csv'

failed = 0
for line in filter(None, (l.strip() for l in os.environ['SOURCES'].splitlines())):
    url, out = target(line)
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        body = urllib.request.urlopen(req, timeout=60).read().decode('utf-8')
        if not body.strip() or body.lstrip().startswith('<'):
            raise ValueError('not a CSV')
    except Exception as e:
        print(f'KEPT OLD COPY {out}: {e}')
        failed += 1
        continue
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(body)
    print(f'ok {out} ({body.count(chr(10))} lines)')
print(f"{failed} failed" if failed else "all ok")
