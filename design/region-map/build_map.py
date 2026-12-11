"""Build the Iceland365 Regions map SVG from the OSM admin snapshot (ODbL).
Input: regions.pkl next to this script (or path as argv[3]), pickled shapely regions from the Overpass snapshot (OSM base 2026-12-09T05:02:50Z).
Output: regions-map.svg (inline-ready <svg>) plus stats."""
import pickle, math, sys, json, os
import shapely
from shapely.geometry import MultiPolygon, Polygon, Point
from shapely import affinity
SRC=sys.argv[3] if len(sys.argv)>3 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'regions.pkl')
d=pickle.load(open(SRC,'rb'))
ORDER=['westfjords','west','north','east','south','reykjavik','reykjanes']
NAMES={'reykjavik':'Reykjavík','reykjanes':'Reykjanes','south':'South','west':'West','westfjords':'Westfjords','north':'North','east':'East'}
W=400.0; LON0,LON1,LAT0,LAT1=-24.62,-13.40,63.25,66.62
K=math.cos(math.radians(65.0))
sx=W/((LON1-LON0)*K); H=round((LAT1-LAT0)*sx)
def proj(g):
    g=affinity.translate(g,-LON0,-LAT1); return affinity.scale(g,K*sx,-sx,origin=(0,0))
MIN_AREA=float(sys.argv[1]) if len(sys.argv)>1 else 0.0015  # sq deg; keeps Heimaey (0.0024)
geoms=[];keys=[]
for k in ORDER:
    g=d[k]; parts=[p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.area>=MIN_AREA and p.bounds[3]<=LAT1]
    geoms.append(proj(MultiPolygon(parts))); keys.append(k)
TOL=float(sys.argv[2]) if len(sys.argv)>2 else 0.9
simp=shapely.coverage_simplify(geoms,TOL)
def ring(r):
    c=list(r.coords)[:-1]; pts=[]
    for x,y in c:
        p=(round(x,1),round(y,1))
        if not pts or pts[-1]!=p: pts.append(p)
    if len(pts)<3: return '',0
    s='M'+' '.join(f'{x:g} {y:g}' for x,y in pts)+'Z'; return s,len(pts)
out={};stats={}
for k,g in zip(keys,simp):
    polys=g.geoms if hasattr(g,'geoms') else [g]; ds=[];n=0
    for p in polys:
        if p.is_empty or p.area<0.6: continue
        s,c=ring(p.exterior); ds.append(s); n+=c
    out[k]=''.join(ds); stats[k]={'vertices':n,'parts':len(ds)}
# label anchors
LBL={}
for k,g in zip(keys,simp):
    big=max((g.geoms if hasattr(g,'geoms') else [g]),key=lambda p:p.area)
    pt=shapely.get_point(shapely.maximum_inscribed_circle(big),0) if hasattr(shapely,'maximum_inscribed_circle') else big.representative_point()
    LBL[k]=(round(pt.x),round(pt.y))
json.dump({'H':H,'paths':out,'labels':LBL,'stats':stats,'proj':[LON0,LON1,LAT0,LAT1,K,sx]},open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'geom.json'),'w'),ensure_ascii=False)
print(H,stats,LBL,sum(len(v) for v in out.values()))
