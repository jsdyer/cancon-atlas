"""Build a crawlable, edition-specific comparison from published selection rows."""
from collections import defaultdict
from datetime import date
from html import escape as h
import json
import re
from urllib.parse import urlencode

DICTIONARY = 'https://open.canada.ca/data/dataset/086cf10b-d8d3-4c11-8bc2-60b4769d50db/resource/161895d3-1edf-44b5-bc5b-2d379593f50d/download/data-dictionary-canadian-music-database.pdf'
HEADINGS = ('Canadian', 'Recording code', 'Release date', 'Duration', 'Source row')

# Keep the scope fixed to the seven identifiers in the October 22 download.
# A later release can reorder, drop or add rows under the same credit.
CLASSIFIED = {
    'artist': 'Classified', 'title': '3 FOOT TALL', 'date': '2026-12-23',
    'sourceEdition': '2026-10-22',
    'codes': ['CABS11200109', 'USATV1300596', 'USAT21301969', 'CABS11200118',
              'CABS11200121', 'USAT21301960', 'CABS11200117'],
    'note': ('The CRTC confirmed that all seven versions of “3 Foot Tall” in the October 22, '
             '2026 file count as Canadian. A system error removed the flag from some recordings. '
             'The CRTC corrected its internal records.'),
}


def same_details(records):
    """Use complete release dates and reported, nonzero runtimes only."""
    groups = defaultdict(list)
    for r in records:
        if not all(r[:2]) or not re.fullmatch(r'\d{4}-\d\d-\d\d', r[5]):
            continue
        try:
            date.fromisoformat(r[5])
        except ValueError:
            continue
        if not re.fullmatch(r'\d+:[0-5]\d', r[6]) or not r[6].strip('0:'):
            continue
        groups[r[0], r[1], r[5], r[6]].append(r)
    return {key: rows for key, rows in groups.items() if {'Yes','No'} <= {r[2] for r in rows}}


def clarification(records, edition):
    info = CLASSIFIED
    flags = defaultdict(list)
    for title, artist, flag, _, code, *_ in records:
        if (title, artist) == (info['title'], info['artist']) and code in info['codes']:
            flags[code].append(flag)
    yes = sum(values == ['Yes'] for values in flags.values())
    no = sum(values == ['No'] for values in flags.values())
    unknown = len(info['codes']) - yes - no
    extra = f' · {unknown} missing or unclear' if unknown else ''
    return f'''<section class="box correction" id="classified">
<h2>Why did Classified’s “3 Foot Tall” have both flags?</h2>
<p>In the October 22, 2026 download, four rows said Yes and three said No. Even the five rows with a playing time of 3:41 were split.</p>
<p><strong>CRTC clarification · December 23, 2026</strong><br>{h(info['note'])}</p>
<p><strong>Those seven ISRCs in the {h(edition)} download</strong> · {yes} Yes · {no} No{extra}.</p>
<p><a href="../?q=Classified+3+Foot+Tall#index">Inspect the published rows</a> · <a href="https://crtc.gc.ca/eng/info_sht/r1.htm">CRTC guidance and database</a></p>
<p class="quiet">Source for the clarification · Written response from the CRTC’s radio monitoring team to CoolCode. Filters, totals and exports preserve the published flags.</p>
</section>'''


def matched_list(groups):
    lines = []
    for (title, artist, released, duration), rows in sorted(groups.items(), key=lambda item: -len(item[1])):
        query = h(urlencode(dict(group='same', q=artist + ' ' + title)))
        yes = sum(r[2] == 'Yes' for r in rows)
        no = sum(r[2] == 'No' for r in rows)
        note = ' · <a href="#classified">CRTC clarification</a>' if (title, artist) == (CLASSIFIED['title'], CLASSIFIED['artist']) else ''
        lines.append(f'<li><div><a href="../?{query}#index">{h(artist)} · {h(title)}</a>{note}'
                     f'<br><small>{h(released)} · {h(duration)}</small></div>'
                     f'<strong>{yes} Yes · {no} No</strong></li>')
    if not lines:
        return ''
    return f'''<section id="same-details" class="box">
<h2>Same date and playing time, different flags</h2>
<p>These {len(lines)} groups match on artist, title, release date and reported playing time, excluding blanks and zero times. Each contains both Yes and No flags.</p>
<p>Two versions can run for the same length and still have different recording locations. That can affect eligibility. The CRTC’s clarification about Classified does not resolve other titles.</p>
<ul class="flag-list">{''.join(lines)}</ul>
<a href="../?group=same#index">Explore or export all {sum(map(len, groups.values())):,} matching rows</a></section>'''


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
    if (title, artist) == (CLASSIFIED['title'], CLASSIFIED['artist']):
        actions += ' · <a href="#classified">Read the CRTC clarification on these flags</a>'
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
    matched = same_details(records)
    # Supplement only the built metadata. The downloaded records stay untouched.
    status['atlas'] = {'clarification': CLASSIFIED, 'matchingDetails': list(matched)}
    (stage/'data/status.json').write_text(json.dumps(status, ensure_ascii=False) + '\n')
    groups = defaultdict(list)
    for number, row in enumerate(records, 2):
        groups[tuple(row[:2])].append((number, row))
    mixed = {k:v for k,v in groups.items() if all(k) and {'Yes','No'} <= {r[2] for _,r in v}}
    body = [comparison(title, artist, rows, status['edition'])
            for (title, artist), rows in sorted(mixed.items(), key=lambda item:item[0][1].casefold())]
    base = 'https://coolcode.ca/cancon-atlas/'
    folder = stage/'mixed-decisions'
    folder.mkdir()
    description = 'Compare CRTC music selections with identical artist and title labels but different published CanCon flags. Check recording codes, release dates and playing times.'
    (folder/'index.html').write_text(f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Same song title, different CanCon flags · CanCon Atlas</title><meta name="description" content="{description}"><link rel="canonical" href="{base}mixed-decisions/"><link rel="stylesheet" href="../style.css?v=flags"></head>
<body><header><nav><a href="../">← CanCon Atlas</a><a href="https://coolcode.ca/">CoolCode.ca</a></nav><div class="hero"><h1>Same title, different flags</h1><p>{description}</p></div></header>
<main><p><strong>{len(mixed)} exact artist and title pairs</strong> have both Yes and No rows in the {h(status['edition'])} edition. The labels can cover different recordings. These rows do not explain the reasons for a decision or establish that it changed over time.</p>
<p><a href="{h(status['source'])}">CRTC source CSV</a> · <a href="../?group=mixed#index">Filter or export these selections</a></p>
{clarification(records, status['edition'])}
{matched_list(matched)}
{duration_note(records)}
<h2>Compare recordings</h2>
{''.join(body)}</main></body></html>''')
    urls = [base,base+'mixed-decisions/']
    (stage/'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{u}</loc></url>' for u in urls)+'</urlset>')
