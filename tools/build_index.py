#!/usr/bin/env python3
"""Rebuild the search index and the glossary term list from the HTML pages.

Run it from anywhere after editing a post or the glossary:

    python3 tools/build_index.py                         # assets/search-index.js, assets/glossary.js
    python3 tools/build_index.py https://example.com/    # also writes feed.xml (RSS) for that address

Uses only the Python standard library.
"""
import html, json, os, re, sys

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
POSTS = os.path.join(SITE, 'posts')


def text(fragment):
    fragment = re.sub(r'<(svg|script|pre|figure)\b.*?</\1>', ' ', fragment, flags=re.S)
    fragment = re.sub(r'<(section class="refs"|nav class="pn).*', ' ', fragment, flags=re.S)
    fragment = re.sub(r'<sup class="cite">.*?</sup>', '', fragment, flags=re.S)
    fragment = re.sub(r'\$\$.*?\$\$|\\\(.*?\\\)', ' ', fragment, flags=re.S)      # maths reads badly in a snippet
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', fragment))).strip()


def main():
    docs, order = [], []
    index = open(os.path.join(SITE, 'index.html'), encoding='utf8').read()
    order = re.findall(r'<a class="card"[^>]*href="posts/([^"]+)"', index)
    names = sorted(os.listdir(POSTS), key=lambda f: order.index(f) if f in order else len(order))
    for name in names:
        if not name.endswith('.html'):
            continue
        page = open(os.path.join(POSTS, name), encoding='utf8').read()
        art = page[page.index('<article>') + 9:page.index('</article>')]
        title = text(re.search(r'<h1>(.*?)</h1>', art, flags=re.S).group(1))
        lede = re.search(r'<p class="lede">(.*?)</p>', art, flags=re.S)
        here = re.search(r'class="here"[^>]*>(?:<span>(.*?)</span>)?', page)
        body = re.sub(r'<div class="(eyebrow|meta)">.*?</div>|<h1>.*?</h1>', ' ', art, flags=re.S)
        docs.append({'u': 'posts/' + name, 'n': (here.group(1) if here and here.group(1) else 'Ref'), 't': title,
                     'd': text(lede.group(1)) if lede else '', 'x': text(body)})
    with open(os.path.join(SITE, 'assets', 'search-index.js'), 'w', encoding='utf8') as f:
        f.write('window.RL_SEARCH = ' + json.dumps(docs, ensure_ascii=False, separators=(',', ':')) + ';\n')

    terms = []
    gloss = open(os.path.join(POSTS, 'glossary.html'), encoding='utf8').read()
    for m in re.finditer(r'<dt id="([^"]+)"([^>]*)>', gloss):
        attrs = dict((k, html.unescape(v)) for k, v in re.findall(r'data-([a-z]+)="([^"]*)"', m.group(2)))
        if 'match' not in attrs:
            continue
        terms.append({'id': m.group(1), 'm': attrs['match'].split('|'), 's': attrs.get('short', ''), 'h': attrs.get('home', ''),
                      'ci': 1 if re.search(r'\bdata-ci\b', m.group(2)) else 0})
    terms.sort(key=lambda t: -max(len(a) for a in t['m']))      # longest first, so "Dr. GRPO" wins over "GRPO"
    with open(os.path.join(SITE, 'assets', 'glossary.js'), 'w', encoding='utf8') as f:
        f.write('window.RL_GLOSS = ' + json.dumps(terms, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('search index: %d pages; glossary: %d linked terms' % (len(docs), len(terms)))

    if len(sys.argv) > 1:
        base = sys.argv[1].rstrip('/') + '/'
        items = ''.join('<item><title>%s</title><link>%s</link><guid>%s</guid><description>%s</description></item>\n'
                        % (html.escape(d['n'] + ' ' + d['t']), base + d['u'], base + d['u'], html.escape(d['d'])) for d in docs)
        with open(os.path.join(SITE, 'feed.xml'), 'w', encoding='utf8') as f:
            f.write('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Field notes on RL for LLMs</title><link>%s</link>'
                    '<description>Illustrated, interactive posts on reinforcement learning for large language models.</description>\n%s</channel></rss>\n' % (base, items))
        print('feed.xml written for', base)


if __name__ == '__main__':
    main()
