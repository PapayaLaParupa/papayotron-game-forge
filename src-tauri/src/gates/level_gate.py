"""Structural gate for a spatial design. Does not certify taste or actual play."""
import argparse, hashlib, html, json, math, sys
from pathlib import Path
def require(ok,msg):
    if not ok: raise ValueError(msg)
def nonempty(x): return isinstance(x,str) and bool(x.strip())
def digest(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def file_at(root,name):
    require(nonempty(name),'missing evidence path')
    p=(root/name).resolve()
    require(p.is_relative_to(root) and p.is_file() and p.stat().st_size>0,'missing/outside root: '+name)
    return p
def pos(x):
    return isinstance(x,list) and len(x)==3 and all(isinstance(a,(float,int)) and not isinstance(a,bool) and math.isfinite(a) for a in x)
def fields(obj,keys,label):
    require(all(nonempty(obj.get(k)) for k in keys),label+': missing '+','.join(k for k in keys if not nonempty(obj.get(k))))
def validate(p):
    fields(p,['thesis','objective','initial','final','premise_payoff','units','axes','genre','movement','choice_mode'],'plan')
    require(p['choice_mode'] in ['branching','linear'],'choice_mode')
    if p['choice_mode']=='linear': fields(p,['linear_reason','local_decision'],'linear')
    bounds=p['bounds'];require(len(bounds)==4 and all(isinstance(x,(int,float)) and math.isfinite(x) for x in bounds) and bounds[0]<bounds[2] and bounds[1]<bounds[3],'bounds [minx,minz,maxx,maxz]')
    def inside(a):return pos(a) and bounds[0]<=a[0]<=bounds[2] and bounds[1]<=a[2]<=bounds[3]
    nodes={}
    for n in p['nodes']:
        fields(n,['id','kind','function','clue'],'node');require(n['id'] not in nodes,'duplicate node '+n['id'])
        require(inside(n['at']),'node position invalid '+n['id']);nodes[n['id']]=n
    require(p['entry'] in nodes and p['exit'] in nodes and p['entry']!=p['exit'],'entry/exit')
    require('space' in {n['kind'] for n in nodes.values()},'mark actual spaces')
    edges=set()
    for e in p['edges']:
        require(e['from'] in nodes and e['to'] in nodes and e['from']!=e['to'],'edge endpoints')
        fields(e,['condition','dimension'],'edge')
        pair=(e['from'],e['to']); require(pair not in edges,'duplicate directed edge');edges.add(pair)
    routes={}
    for r in p['routes']:
        fields(r,['id','audience','clue','gain','cost','risk','tactic','consequence','failure_recovery'],'route')
        require(r['id'] not in routes,'duplicate route')
        ids=r['path']
        require(len(ids)>=2 and ids[0]==p['entry'] and ids[-1]==p['exit'] and all((a,b) in edges for a,b in zip(ids,ids[1:])),'non-connected route '+r['id'])
        routes[r['id']]=r
    require(routes,'at least one route')
    if p['choice_mode']=='branching':
        require(len(routes)>=2,'branching needs at least 2 routes')
        require(len({tuple(r['path']) for r in routes.values()})==len(routes),'duplicate path')
        for k in ['tactic','consequence','audience']:
            require(len({r[k].strip().casefold() for r in routes.values()})>=2,'fake choice: equal '+k)
    ideas=p['alternatives'];require(len(ideas)>=2,'at least two design alternatives')
    for i in ideas: fields(i,['mechanism','reason','tradeoff'],'alternative')
    require(len({i['mechanism'].strip().lower() for i in ideas})==len(ideas),'duplicate mechanisms')
    require(sum(i.get('chosen') is True for i in ideas)==1,'choose exactly one')
    events={}
    for e in p['events']:
        fields(e,['id','node','condition','precondition','state','action','feedback','result','repeat','recovery','out_of_order'],'event')
        require(e['id'] not in events and e['node'] in nodes,'event id/location');events[e['id']]=e
    require(events,'at least one event')
    cams={}
    for c in p['cameras']:
        fields(c,['id','purpose'],'camera')
        require(c['id'] not in cams and inside(c['at']) and pos(c['look']),'camera location');cams[c['id']]=c
    require(cams,'at least one planned camera')
    beats=p['beats'];require(beats,'beats missing')
    for b in beats:
        fields(b,['setup','action','response','payoff'],'beat');require(b['node'] in nodes,'beat node')
    skills={}
    for l in p['skills']:
        fields(l,['id','source','rule','decision','proof_test'],'skill')
        require(l['id'] not in skills,'duplicate skill');skills[l['id']]=l
    require(skills,'skill ledger empty')
    required={*('route:'+r for r in routes),*('event:'+e for e in events),*('skill:'+k for k in skills),'orientation','adversarial','choice' if p['choice_mode']=='branching' else 'local_decision'}
    return nodes,edges,routes,events,cams,required
def svg(p,nodes,edges,routes,events,cams):
    b=p['bounds'];w,h=1000,750;scale=min(700/(b[2]-b[0]),650/(b[3]-b[1]))
    def xy(a):return (40+(a[0]-b[0])*scale,50+(a[2]-b[1])*scale)
    es=html.escape
    a=['<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="750" viewBox="0 0 1000 750">','<rect width="100%" height="100%" fill="#17242d"/>','<g font-family="Arial,sans-serif" fill="#f7efe0">',f'<text x="25" y="25" font-size="18">{es(p["objective"][:100])}</text>']
    for n in nodes.values():
        x,y=xy(n['at'])
        shape=n.get('polygon')
        if shape and all(pos(pt) for pt in shape):a.append('<polygon points="'+' '.join(f'{x:.1f},{y:.1f}' for x,y in map(xy,shape))+'" fill="#394b52" stroke="#85949b"/>')
    for u,v in edges:
        x,y=xy(nodes[u]['at']);z,t=xy(nodes[v]['at']);a.append(f'<line x1="{x}" y1="{y}" x2="{z}" y2="{t}" stroke="#63737a" stroke-width="1"/>')
    colors=['#f9cd74','#52d6b1','#fa866e','#9b9eff','#d0ec67']
    for i,(id,r) in enumerate(routes.items()):
        co=colors[i%len(colors)]
        a.append('<polyline points="'+' '.join(f'{x:.2f},{y:.2f}' for x,y in [xy(nodes[k]['at']) for k in r['path']])+'" fill="none" stroke="'+co+'" stroke-width="3" stroke-dasharray="'+('none' if i==0 else '8 5')+'"/>')
        a.append(f'<text x="750" y="{70+20*i}" fill="{co}" font-size="13">{es(id+" "+r["audience"][:25])}</text>')
    for n in nodes.values():
        x,y=xy(n['at']);co='#94c7f9' if n['kind']=='space' else '#f9cd74'
        a.append(f'<circle cx="{x}" cy="{y}" r="5" fill="{co}"/><text x="{x+7}" y="{y-5}" font-size="11">{es(n["id"])} y={n["at"][1]}</text>')
    for e in events.values():
        x,y=xy(nodes[e['node']]['at']);a.append(f'<text x="{x+7}" y="{y+12}" font-size="10" fill="#ff8181">! {es(e["id"])}</text>')
    for c in cams.values():
        x,y=xy(c['at']);z,t=xy(c['look']);a.append(f'<line x1="{x}" y1="{y}" x2="{z}" y2="{t}" stroke="#b7a9ff" stroke-dasharray="3 4"/><text x="{x}" y="{y}" font-size="10" fill="#b7a9ff">{es(c["id"])}</text>')
    a.append(f'<text x="750" y="35" font-size="12">X/Z • {es(p["units"])} • Y = altura</text></g></svg>')
    return '\n'.join(a)
def run(args):
    root=Path(args.root).resolve(); reg=Path(args.register).resolve()
    require(reg.is_relative_to(root) and reg.is_file(),'register must be inside project')
    data=json.loads(reg.read_text('utf8')); p=data['plan']
    n,e,r,ev,c,needed=validate(p)
    stamp=reg.with_suffix('.pre.json'); drawing=reg.with_suffix('.svg')
    if args.mode=='pre':
        require(data.get('status')!='paused','paused')
        drawing.write_text(svg(p,n,e,r,ev,c),'utf8')
        stamp.write_text(json.dumps({'plan':digest(p),'svg':hashlib.sha256(drawing.read_bytes()).hexdigest(),'required':sorted(needed)},indent=2),'utf8')
        print('PRE OK:',drawing,'open and review; structural only')
    else:
        require(data.get('status')=='complete','status not complete')
        require(stamp.is_file() and drawing.is_file(),'run pre first')
        old=json.loads(stamp.read_text('utf8'))
        require(old['plan']==digest(p) and old['svg']==hashlib.sha256(drawing.read_bytes()).hexdigest(),'plan or diagram changed after pre')
        seen=set(); proofs=[]
        for x in data.get('checks',[]):
            fields(x,['id','expectation','observed','method','evidence'],'check')
            require(x['id'] not in seen,'duplicate check '+x['id']);seen.add(x['id'])
            require(x['status']=='pass','not pass: '+x['id'])
            q=file_at(root,x['evidence'])
            require(q not in (reg,stamp,drawing) and q.suffix.lower() not in ('.svg',), 'plan is not evidence: '+x['id'])
            require(x['method'] in ('human_play','recorded_play','engine_test','blind_read','runtime_capture','static_review'),'invalid verification method')
            if x['id'].startswith(('route:','event:')) or x['id'] in ('adversarial','choice','local_decision'):
                require(x['method'] in ('human_play','recorded_play','engine_test'),'requires actual gameplay/engine execution: '+x['id'])
            require(x.get('sha256')==hashlib.sha256(q.read_bytes()).hexdigest(),'evidence changed/missing hash: '+x['id'])
            proofs.append(x['id'])
        require(needed<=seen,'missing checks: '+', '.join(sorted(needed-seen)))
        print('CLOSE OK:',len(proofs),'checks; human quality still requires review')
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('mode',choices=['pre','close']);a.add_argument('register');a.add_argument('--root',required=True)
    try:run(a.parse_args())
    except (ValueError,KeyError,TypeError,OSError) as e:print('BLOCKED:',e,file=sys.stderr);sys.exit(1)
