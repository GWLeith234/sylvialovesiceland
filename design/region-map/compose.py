import json, math
g=json.load(open('geom.json')); H=g['H']; LON0,LON1,LAT0,LAT1,K,sx=g['proj']
def P(lat,lon): return (round((lon-LON0)*K*sx,1), round((LAT1-lat)*sx,1))
hx,hy=P(64.1035,-21.884)  # 201 Hotel, Hlíðasmári 5, Kópavogur
NAMES={'reykjavik':'Reykjavík','reykjanes':'Reykjanes','south':'South','west':'West','westfjords':'Westfjords','north':'North','east':'East'}
L=dict(g['labels']); L['south']=(236,222); L['west']=(138,163); L['westfjords']=(84,62); L['north']=(255,112); L['east']=(345,120)
# sea call-outs for the two small regions: (label x,y anchor end), leader to region point
OUT={'reykjavik':((84,198),(100,210)),'reykjanes':((82,262),(84,232))}
order=['westfjords','west','north','east','south','reykjavik','reykjanes']
s=[f'<svg viewBox="0 0 400 {H}" role="group" aria-label="Map of Iceland’s seven regions. Select a region to open it.">']
for k in order:
    s.append(f'<a class="z z-{k}" href="region-{k}.html" aria-label="{NAMES[k]} region"><path d="{g["paths"][k]}"/>')
    if k in OUT:
        (lx,ly),(px,py)=OUT[k]
        s.append(f'<rect class="hit" x="{lx-80}" y="{ly-22}" width="90" height="30" rx="6"/><path class="lead" d="M{lx+3} {ly-5}L{px} {py}"/><text class="lbl" x="{lx}" y="{ly}" text-anchor="end" aria-hidden="true">{NAMES[k]}</text>')
    s.append('</a>')
for k in order:
    if k in OUT: continue
    x,y=L[k]; s.append(f'<text class="lbl lbl-{k}" x="{x}" y="{y+5}" text-anchor="middle" aria-hidden="true">{NAMES[k]}</text>')
s.append(f'<a class="pin-link" href="201.html" aria-label="201 Hotel, Kópavogur"><circle class="pin" cx="{hx}" cy="{hy}" r="4.5"/><text class="pin-label" x="{hx+8}" y="{hy+16}" aria-hidden="true">201 Hotel</text></a>')
s.append('</svg>')
svg=''.join(s)
open('regions-map.svg','w').write(svg)
print(len(svg),hx,hy)
