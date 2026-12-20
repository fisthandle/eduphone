"""Budowanie demonstratora. Python 3.10+, wyłącznie biblioteka standardowa."""
import json, base64, itertools, argparse, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent
def check(ok, msg):
    if not ok: raise ValueError(msg)
def keys(obj, names):
    check(type(obj) is dict and set(obj)==set(names.split()), f'Wymagane pola: {names}')
def plain(value):
    check(type(value) is str and 0 < len(value.strip()) <= 240 and not re.search(r'[<>]|://|[\x00-\x1f]',value),'Nieprawidłowy tekst')
def outcome(model,x,s):
    a=abs(x)*model['load_mass']
    b=s*(model['base_mass']+model['load_mass'])
    check(a!=b,'Położenie na granicy równowagi')
    return 'steady' if a<b else 'tilt'
def validate(p):
    keys(p,'version id concept engine question model variants days voice')
    check(type(p['version']) is int and p['version']==1 and p['engine']=='crane-1','Wersja silnika')
    check(p['concept']=='stability.support' and re.fullmatch('[a-z0-9-]{1,32}',p['id']),'Identyfikator')
    plain(p['question'])
    m=p['model']
    check(json.dumps(m,sort_keys=True)==json.dumps(dict(base_mass=3,load_mass=2,reach=[2,6],half_span=[1,3]),sort_keys=True),'Geometria SVG wymaga parametrów wersji 1')
    for x,s in itertools.product(m['reach'],m['half_span']):
        check(outcome(m,x,s)==('tilt' if (x,s)==(6,1) else 'steady'),'Zły wynik')
    keys(p['voice'],'legs arm mirror free tilt steady span_ok reach_ok hint_span hint_reach hint_both')
    for pair in p['voice'].values():
        keys(pair,'pl en')
        for v in pair.values(): plain(v)
    variants=dict(legs=('span',False),arm=('reach',False),mirror=('span',True),free=('both',False))
    check(type(p['variants']) is list and len(p['variants'])==4 and set(v['id'] for v in p['variants'])==set(variants),'Warianty')
    for v in p['variants']:
        keys(v,'id kind mirror start voice')
        check(v['id']==v['voice'] and type(v['mirror']) is bool and (v['kind'],v['mirror'])==variants[v['id']] and v['start']==[6,1],'Nieznany wariant')
    check(type(p['days']) is list and len(p['days'])==7,'Liczba dni')
    for i,d in enumerate(p['days'],1):
        keys(d,'day variant game media offscreen')
        check(type(d['day']) is int and d['day']==i and (d['variant'] is None or d['variant'] in variants),'Plan dni')
        check(d['game'] in (None,'traffic','balance','arrows','arrows_editor','polyomino'),'Nieznana gra')
        check(d['media'] in (None,'audio.harbour','video.outriggers'),'Nieznane medium')
        plain(d['offscreen'])
    return p
def bundle(p, require=False):
    validate(p)
    voices={}
    missing=[]
    for key,pair in p['voice'].items():
        for lang in pair:
            fn=f'{key}.{lang}.mp3'
            path=ROOT/'voice'/fn
            if not path.exists():
                missing.append(fn)
                continue
            data=path.read_bytes()
            # Szybka kontrola nagłówka i rozmiaru. Nie zastępuje odsłuchu.
            check(128<len(data)<500000 and (data.startswith(b'ID3') or (data[0]==255 and data[1]&224==224)),fn)
            voices[fn]='data:audio/mpeg;base64,'+base64.b64encode(data).decode('ascii')
    if require: check(not missing,'Brak nagrań: '+', '.join(missing))
    tpl=(ROOT/'crane.tpl').read_text(encoding='utf8')
    data=json.dumps([p,voices],ensure_ascii=True,separators=(',',':')).replace('<',r'\u003c')
    check(tpl.count('@@CONTENT@@')==1,'Szablon')
    return tpl.replace('@@CONTENT@@',data),missing
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--require-audio',action='store_true')
    a=args.parse_args()
    p=json.loads((ROOT/'week.json').read_text(encoding='utf8'))
    page,missing=bundle(p,a.require_audio)
    target=ROOT/('crane-audio.html' if a.require_audio else 'demo.html')
    target.write_text(page,encoding='utf8')
    print(target.name,'| Brak plików MP3:',len(missing),'| Przed użyciem z dzieckiem odsłuchaj obie wersje.')

