#!/usr/bin/env python3
"""Fetch only public official store page metadata; never change personal data."""
import argparse, concurrent.futures, datetime, html, json, pathlib, re, sys
from html.parser import HTMLParser
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCES=ROOT/'assets/game-sources.json'
OUT=ROOT/'assets/game-catalog.js'
PREFIX='window.GAME_CATALOG = '
ALLOWED={'www.nintendo.com','nintendo.com','store.steampowered.com'}
class Metadata(HTMLParser):
    def __init__(self): super().__init__(); self.meta={}; self.ld=[]; self.capture=False; self.buf=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta':
            key=a.get('property') or a.get('name')
            if key and a.get('content'): self.meta[key]=a['content']
        if tag=='script' and a.get('type')=='application/ld+json': self.capture=True; self.buf=[]
    def handle_data(self,d):
        if self.capture:self.buf.append(d)
    def handle_endtag(self,tag):
        if tag=='script' and self.capture:
            try:self.ld.append(json.loads(''.join(self.buf)))
            except ValueError:pass
            self.capture=False
def request(url):
    if urlsplit(url).scheme!='https' or urlsplit(url).hostname not in ALLOWED: raise ValueError('Only official Nintendo/Steam HTTPS pages supported')
    with urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; PersonalGameArchive/2.0)','Accept-Language':'en-US,en;q=0.9'}),timeout=25) as r:
        if urlsplit(r.geturl()).hostname not in ALLOWED: raise ValueError('Unexpected redirect')
        return r.read(5_000_000).decode('utf-8',errors='replace')
def fetch(s):
    app=re.match(r'https://store\.steampowered\.com/app/(\d+)(?:/|$)',s['url'])
    if app:
        i=app.group(1)
        result=json.loads(request(f'https://store.steampowered.com/api/appdetails?appids={i}&l=english'))[i]
        if not result.get('success'):raise ValueError('Steam has no result for app')
        d=result['data']; cover=d.get('header_image','')
        if d.get('type')!='game' or not d.get('name') or urlsplit(cover).scheme!='https':raise ValueError('Not a verified Steam game')
        return {**s,'officialTitle':d['name'],'cover':cover,'provider':'Steam','release':d.get('release_date',{}).get('date',''),'publisher':', '.join(d.get('publishers',[])),'genre':', '.join(x.get('description','') for x in d.get('genres',[])),'checked':datetime.date.today().isoformat()}
    p=Metadata(); raw=request(s['url']); p.feed(raw); m=p.meta
    title=(s.get('titleOverride') or m.get('og:title','')).strip(); cover=(s.get('imageOverride') or m.get('og:image','')).strip()
    if not title or not cover or urlsplit(cover).scheme!='https':raise ValueError('No official cover/title')
    title=re.sub(r'^Save \d+% on |^Pre-purchase ','',title).replace(' on Steam','')
    title=re.sub(r'\s+(?:for Nintendo Switch(?: 2)?|– Nintendo Switch.*| - Nintendo Official Site).*$', '',title).strip()
    date=''; publisher=''; genre=''
    # Official structured product data varies by store; leave missing fields empty.
    def walk(o):
        if isinstance(o,dict):
            yield o
            for v in o.values():yield from walk(v)
        elif isinstance(o,list):
            for v in o:yield from walk(v)
    for block in p.ld:
        for e in walk(block):
            if e.get('@type') in ('VideoGame','Product','SoftwareApplication'):
                date=date or str(e.get('datePublished') or e.get('releaseDate') or '')
                pub=e.get('publisher') or e.get('brand')
                if isinstance(pub,dict):publisher=publisher or str(pub.get('name',''))
                if isinstance(e.get('genre'),str):genre=genre or e['genre']
    # Nintendo/Steam page label & factual date; use only exact label source.
    if not date:
        mt=re.search(r'(?:Release date|Release Date)\s*</[^>]+>\s*(?:<[^>]+>\s*){0,5}([A-Za-z]{3,9} \d{1,2}, \d{4})',raw,re.I)
        if mt:date=html.unescape(mt.group(1))
    source='Steam' if 'steampowered' in s['url'] else 'Nintendo'
    return {**s,'officialTitle':title,'cover':cover,'provider':source,'release':date,'publisher':publisher,'genre':genre,'checked':datetime.date.today().isoformat()}
def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--add',nargs=2,metavar=('TITLE','OFFICIAL_URL')); args=ap.parse_args()
    sources=json.loads(SOURCES.read_text())
    if args.add:
        name,url=args.add
        if any(s['name']==name for s in sources):ap.error('Title already exists; edit source manifest to change it')
        candidate={'name':name,'aliases':[],'url':url}
        fetch(candidate)  # validate before saving
        sources.append(candidate); SOURCES.write_text(json.dumps(sources,ensure_ascii=False,indent=2)+'\n')
    old={}
    if OUT.exists():
        try:old={g['name']:g for g in json.loads(OUT.read_text().removeprefix(PREFIX).rstrip(';\n'))}
        except Exception:pass
    def safe(s):
        try:g=fetch(s); print('OK',g['name'],g['cover'][:110]);return g
        except Exception as e:
            print('FAILED',s['name'],str(e),file=sys.stderr)
            if old.get(s['name'],{}).get('url')==s['url']:return old[s['name']]
            return {**s,'provider':'Nintendo' if 'nintendo.com' in s['url'] else 'Steam','cover':'','officialTitle':'','checked':''}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool: data=list(pool.map(safe,sources))
    OUT.write_text(PREFIX+json.dumps(data,ensure_ascii=False,indent=2)+';\n')
    print(f'{sum(bool(g.get("cover")) for g in data)}/{len(data)} official images')
if __name__=='__main__':main()
