"""Build a crawlable, edition-specific comparison from published selection rows."""
from collections import defaultdict
from html import escape as h
import json
from urllib.parse import urlencode


def generate(stage):
    status = json.loads((stage/'data/status.json').read_text())
    groups = defaultdict(list)
    for number, row in enumerate(json.loads((stage/'data/recordings.json').read_text()), 2):
        groups[tuple(row[:2])].append((number, row))
    mixed = {k:v for k,v in groups.items() if all(k) and {'Yes','No'} <= {r[2] for _,r in v}}
    body = []
    for (title, artist), rows in sorted(mixed.items(), key=lambda item:item[0][1].casefold()):
        body.append(f'<details><summary>{h(artist)} · {h(title)} ({len(rows)} rows)</summary><div class="scroll"><table><thead><tr><th>Canadian</th><th>Recording code</th><th>Release date</th><th>Duration</th><th>Source row</th></tr></thead><tbody>')
        for n,r in sorted(rows,key=lambda pair:pair[1][2],reverse=True):
            url = h(urlencode(dict(q=artist+' '+title,edition=status['edition'],row=n)))
            cells = ''.join('<td>'+h(r[i] or 'Unspecified')+'</td>' for i in (2,4,5,6))
            body.append(f'<tr>{cells}<td><a href="../?{url}#record">Open row {n}</a></td></tr>')
        body.append('</tbody></table></div></details>')
    base = 'https://coolcode.ca/cancon-atlas/'
    folder = stage/'mixed-decisions'
    folder.mkdir()
    description = 'Compare CRTC music selections with identical artist and title labels but different Canadian-content decisions. Check recording codes, release dates and source rows.'
    (folder/'index.html').write_text(f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Same song title, different CanCon decisions · CanCon Atlas</title><meta name="description" content="{description}"><link rel="canonical" href="{base}mixed-decisions/"><link rel="stylesheet" href="../style.css"></head>
<body><header><nav><a href="../">← CanCon Atlas</a><a href="https://coolcode.ca/">CoolCode.ca</a></nav><div class="hero"><h1>Same title, different decisions</h1><p>{description}</p></div></header>
<main><p><strong>{len(mixed)} exact artist and title pairs</strong> have both Yes and No rows in the {h(status['edition'])} edition. The labels can cover different recordings. These rows do not explain the reasons for a decision or establish that it changed over time.</p>
<p><a href="{h(status['source'])}">CRTC source CSV</a> · <a href="../?q=&amp;group=mixed">Filter or export these selections</a></p>{''.join(body)}</main></body></html>''')
    urls = [base,base+'mixed-decisions/']
    (stage/'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{u}</loc></url>' for u in urls)+'</urlset>')
