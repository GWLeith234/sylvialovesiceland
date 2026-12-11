"""Compose the Regions map SVG from geom.json (built by build_map.py). Run from this folder."""
import json, os
HERE=os.path.dirname(os.path.abspath(__file__))
g=json.load(open(os.path.join(HERE,'geom.json'))); LON0,LON1,LAT0,LAT1,K,sx=g['proj']
H=324  # extra sea at the bottom for the 201 Hotel call-out
def P(lat,lon): return (round((lon-LON0)*K*sx,1), round((LAT1-lat)*sx,1))
hx,hy=P(64.1035,-21.884)  # 201 Hotel, Hlíðasmári 5, Kópavogur
NAMES={'reykjavik':'Reykjavík','reykjanes':'Reykjanes','south':'South','west':'West','westfjords':'Westfjords','north':'North','east':'East'}
L={'south':(236,222),'west':(138,163),'westfjords':(84,62),'north':(255,112),'east':(345,120)}
# Sea call-outs: hit rect (x,y,w,h) over open sea only, label baseline, leader end on the region away from the pin
OUT={'reykjavik':{'hit':(2,161,62,59),'lbl':(6,195),'lead':((80,190),(106,200))},
     'reykjanes':{'hit':(2,222,62,59),'lbl':(6,258),'lead':((80,253),(80,232))}}
PIN={'hit':(66,262,80,60),'lbl':(72,295),'lead':((100,280),(hx,hy+6))}
order=['westfjords','west','north','east','south','reykjavik','reykjanes']
s=[f'<svg viewBox="0 0 400 {H}" role="group" aria-label="Map of Iceland’s seven regions. Select a region to open it.">',
   '<defs><filter id="coast" x="-3%" y="-3%" width="106%" height="106%"><feMorphology in="SourceAlpha" operator="dilate" radius="0.8" result="d"/><feFlood flood-color="#4f7d68"/><feComposite in2="d" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>',
   '<g class="land" filter="url(#coast)">']
for k in order:
    s.append(f'<a class="z z-{k}" href="region-{k}.html" aria-label="{NAMES[k]} region"><path d="{g["paths"][k]}"/></a>')
s.append('</g>')
for k in order:
    if k in OUT: continue
    x,y=L[k]; s.append(f'<text class="lbl" x="{x}" y="{y+5}" text-anchor="middle" aria-hidden="true">{NAMES[k]}</text>')
for k,o in OUT.items():
    x,y,w,h=o['hit']; (ax,ay),(bx,by)=o['lead']; lx,ly=o['lbl']
    s.append(f'<a class="z z-{k} zl" href="region-{k}.html" tabindex="-1" aria-hidden="true"><rect class="hit" x="{x}" y="{y}" width="{w}" height="{h}"/><path class="lead" d="M{ax} {ay}L{bx} {by}"/><text class="lbl" x="{lx}" y="{ly}">{NAMES[k]}</text></a>')
x,y,w,h=PIN['hit']; (ax,ay),(bx,by)=PIN['lead']; lx,ly=PIN['lbl']
s.append(f'<a class="pin-link" href="201.html" aria-label="201 Hotel, Kópavogur"><rect class="hit" x="{x}" y="{y}" width="{w}" height="{h}"/><path class="lead pin-lead" d="M{ax} {ay}L{bx} {by}"/><circle class="pin" cx="{hx}" cy="{hy}" r="4.5"/><text class="pin-label" x="{lx}" y="{ly}" aria-hidden="true">201 Hotel</text></a>')
s.append('</svg>')
svg=''.join(s)
open(os.path.join(HERE,'regions-map.svg'),'w').write(svg)
print(len(svg),hx,hy)
