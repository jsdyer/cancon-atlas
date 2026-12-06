"""Build a crawlable, edition-specific comparison from published selection rows."""
from collections import defaultdict
from html import escape as h
import json
import re
from urllib.parse import urlencode

DICTIONARY = 'https://open.canada.ca/data/dataset/086cf10b-d8d3-4c11-8bc2-60b4769d50db/resource/161895d3-1edf-44b5-bc5b-2d379593f50d/download/data-dictionary-canadian-music-database.pdf'
HEADINGS = ('Canadian', 'Recording code', 'Release date', 'Duration', 'Source row')


def summary(rows):
    zeros = sum(row[6] == '00:00' for row in rows)
    blank = sum(not row[6] for row in rows)
    note = f'{zeros:,} of {len(rows):,} rows show 00:00'
    if blank:
        note += f'. Blank duration fields in this group total {blank:,}'
    return note + '.'


def duration_note(records):
    zero = [row for row in records if row[6] == '00:00']
    yes = sum(row[2] == 'Yes' for row in zero)
    no = sum(row[2] == 'No' for row in zero)
    percent = 100 * len(zero) / len(records) if records else 0
    detail = (f'<p>Among the 00:00 rows, <strong>{yes:,}</strong> are marked Canadian '
              f'and <strong>{no:,}</strong> are marked non-Canadian. The time alone cannot tell you the decision.</p>'
              if yes and no else '')
    return f'''<section class="box duration-note" id="duration">
<h2>Why do so many songs say 00:00?</h2>
<p><strong>{len(zero):,} of {len(records):,} rows ({percent:.1f}%)</strong> in the full CRTC file contain 00:00.
We show <strong>Unknown</strong> because that value gives us no usable playing time.</p>
<p>The <a href="{DICTIONARY}">CRTC dictionary (PDF)</a> defines duration for the specific recording.
It gives no reason for 00:00. Another version with the same title can run longer or shorter, so we leave the time unknown. Downloads keep the original value.</p>
{detail}<p><a href="../?duration=zero#index">Explore 00:00 rows</a> · <a href="../?duration=timed#index">Only show reported times</a></p>
</section>'''


def comparison(title, artist, rows, edition):
    query = artist + ' ' + title
    link = h(urlencode(dict(q=query, group='mixed')))
    timed = sum(bool(re.fullmatch(r'\d+:[0-5]\d', r[6])) and r[6] != '00:00' for _,r in rows)
    links = [f'<a href="../?{link}#index">All matches</a>']
    if 0 < timed < len(rows):
        links.append(f'<a href="../?{link}&amp;duration=timed#index">Show rows with a playing time ({timed:,})</a>')
    actions = ' · '.join(links)
    heading = ''.join(f'<th scope="col">{name}</th>' for name in HEADINGS)
    note = summary([r for _, r in rows])
    body = [f'<details class="compare"><summary>{h(artist)} · {h(title)} ({len(rows)} rows)</summary>',
            f'<p>{note} {actions}</p>',
            f'<div class="scroll"><table role="table"><thead role="rowgroup"><tr role="row">{heading}</tr></thead><tbody role="rowgroup">']
    for n, r in sorted(rows, key=lambda pair: pair[1][2], reverse=True):
        url = h(urlencode(dict(q=query, edition=edition, row=n)))
        duration = ('<span class="unknown">Unknown (00:00)</span>' if r[6] == '00:00'
                    else h(r[6] or 'Unknown (blank)'))
        values = [h(r[i] or 'Unspecified') for i in (2, 4, 5)]
        values.extend([duration, f'<a href="../?{url}#record">Open row {n}</a>'])
        cells = ''.join(f'<td role="cell" data-label="{name}">{value}</td>'
                        for name, value in zip(HEADINGS, values))
        body.append(f'<tr role="row">{cells}</tr>')
    body.append('</tbody></table></div></details>')
    return ''.join(body)


def generate(stage):
    status = json.loads((stage/'data/status.json').read_text())
    records = json.loads((stage/'data/recordings.json').read_text())
    groups = defaultdict(list)
    for number, row in enumerate(records, 2):
        groups[tuple(row[:2])].append((number, row))
    mixed = {k:v for k,v in groups.items() if all(k) and {'Yes','No'} <= {r[2] for _,r in v}}
    body = [comparison(title, artist, rows, status['edition'])
            for (title, artist), rows in sorted(mixed.items(), key=lambda item:item[0][1].casefold())]
    base = 'https://coolcode.ca/cancon-atlas/'
    folder = stage/'mixed-decisions'
    folder.mkdir()
    description = 'Compare CRTC music selections with identical artist and title labels but different Canadian-content decisions. Check recording codes, release dates and playing times.'
    (folder/'index.html').write_text(f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Same song title, different CanCon decisions · CanCon Atlas</title><meta name="description" content="{description}"><link rel="canonical" href="{base}mixed-decisions/"><link rel="stylesheet" href="../style.css?v=duration"></head>
<body><header><nav><a href="../">← CanCon Atlas</a><a href="https://coolcode.ca/">CoolCode.ca</a></nav><div class="hero"><h1>Same title, different decisions</h1><p>{description}</p></div></header>
<main><p><strong>{len(mixed)} exact artist and title pairs</strong> have both Yes and No rows in the {h(status['edition'])} edition. The labels can cover different recordings. These rows do not explain the reasons for a decision or establish that it changed over time.</p>
<p><a href="{h(status['source'])}">CRTC source CSV</a> · <a href="../?group=mixed#index">Filter or export these selections</a></p>
{duration_note(records)}
<h2>Compare recordings</h2>
{''.join(body)}</main></body></html>''')
    urls = [base,base+'mixed-decisions/']
    (stage/'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{u}</loc></url>' for u in urls)+'</urlset>')
