"""Lokalny opis obserwacji. Nie punktuje dziecka i nie zapisuje surowych danych."""
import json, sys
from pathlib import Path
from collections import Counter

def aggregate(rows):
    eligible, self_starts, returns, active_days = set(),set(),set(),set()
    first, first_known = {},set()
    offline=Counter()
    for r in rows:
        day=r['day']
        if type(day) is not int or not 1<=day<=7: raise ValueError('day 1..7')
        if r.get('concept')!='stability.support': continue
        if r['type']=='offer' and r.get('eligible') is True: eligible.add(day)
        if r['type']=='open':
            if r.get('source') in ('atlas','library') and r.get('prompted') is False:
                returns.add(day)
            if r.get('source')=='today' and r.get('prompted') is False: self_starts.add(day)
            active_days.add(day)
        if r['type']=='try':
            k=(day,r['variant'])
            if k in first_known: continue
            first_known.add(k)
            if r.get('trial')==1 and r.get('hinted') is False and r.get('prompted') is False and r.get('outcome') in ('steady','tilt'):
                first[k]=r['outcome']
        if r['type']=='offline':
            value=r['value']
            if value not in ('alone','supported','different','no_opportunity'): raise ValueError('offline')
            offline[value]+=1
    return {'concept':'stability.support','eligible_days':len(eligible),
        'self_start_days':len(eligible & self_starts),
        'return_days':sum(any(d0<d for d0 in active_days) for d in returns),
        'first_trials_unassisted':len(first),
        'first_trials_steady':sum(t=='steady' for t in first.values()),
        'first_mirror_trials_unassisted':sum(k[1]=='mirror' for k in first),
        'offline':dict(offline)}

if __name__=='__main__':
    with Path(sys.argv[1]).open(encoding='utf8') as stream:
        print(json.dumps(aggregate(json.loads(line) for line in stream if line.strip()),indent=2))

