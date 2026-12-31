"""Check normalized engine event frame offsets on one shared fixed-rate clock."""
import argparse
import csv
import json
import math
from pathlib import Path
from collections import defaultdict

def finite(v):
    f=float(v)
    if not math.isfinite(f):
        raise ValueError('non-finite bound')
    return f

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--csv', type=Path, required=True)
    p.add_argument('--rules', type=Path, required=True)
    a=p.parse_args()
    try:
        rules=json.loads(a.rules.read_text(encoding='utf-8-sig'))
        hz=finite(rules['hz'])
        if hz<=0:
            raise ValueError('hz must be positive')
        required=set(rules.get('required',[]))
        checks=rules['checks']
        if not isinstance(checks,list) or not (checks or required):
            raise ValueError('need at least one check or required event')
        for c in checks:
            if 'min_ms' not in c and 'max_ms' not in c:
                raise ValueError('check must have at least one bound')
            if 'min_ms' in c: finite(c['min_ms'])
            if 'max_ms' in c: finite(c['max_ms'])
            if 'min_ms' in c and 'max_ms' in c and finite(c['min_ms'])>finite(c['max_ms']):
                raise ValueError('min greater than max')
            required.update([c['from'],c['to']])
        runs=defaultdict(dict)
        failures=[]
        with a.csv.open(encoding='utf-8-sig',newline='') as f:
            r=csv.DictReader(f)
            if not {'run','event','frame'}.issubset(r.fieldnames or []):
                raise ValueError('CSV needs run,event,frame columns')
            for line in r:
                run,event=line['run'].strip(),line['event'].strip()
                frame=int(line['frame'])
                if not run or not event or frame<0:
                    raise ValueError('empty run/event or negative frame')
                if event in runs[run]:
                    failures.append(f'{run}: duplicate event {event}')
                runs[run][event]=frame
        if not runs:
            raise ValueError('no runs')
        for run,events in sorted(runs.items()):
            failures.extend(f'{run}: missing {x}' for x in sorted(required-events.keys()))
            for c in checks:
                i,j=c['from'],c['to']
                if i not in events or j not in events: continue
                dt=(events[j]-events[i])*1000/hz
                low=finite(c['min_ms']) if 'min_ms' in c else -math.inf
                high=finite(c['max_ms']) if 'max_ms' in c else math.inf
                if not low<=dt<=high:
                    failures.append(f'{run}: {i}->{j} {dt:.3f} ms outside [{low},{high}]')
        for e in failures: print('FAIL',e)
        print(f'{len(runs)} runs; {len(failures)} failures; clock={hz:g} Hz')
        return int(bool(failures))
    except (ValueError,KeyError,TypeError,OSError,AttributeError) as e:
        p.error(str(e))

if __name__=='__main__':
    raise SystemExit(main())
