# Baut daten/bones.bin + bones.json (Knochen, Hals, Kopf, Füße, Achillessehne) und daten/hand.bin aus BodyParts3D.
# Reihenfolge: hand1.py, hand2.py (Pfade oben in den Dateien anpassen, schreiben poses.npz), dann
# python3 build.py <Klon von kevin-mattheus-moerman/bodyparts3d> <fitness-app> <Ordner mit poses.npz>, zuletzt node tools/modell/bauen.mjs
import sys,json,numpy as np,trimesh,fast_simplification as fs
R,APP,HAND=sys.argv[1:4]; D=R+'/assets/BodyParts3D_data/'
N={}
for l in open(D+'parts_list_e.txt',encoding='utf8',errors='ignore'):
    a=l.rstrip('\n').split('\t')
    if len(a)>1: N.setdefault(a[1],a[0])
meta=json.load(open(APP+'/tools/modell/daten/muscles.json')); J=meta['joints']; BN=meta['bones']
def load(n):
    i=f'FMA{n}' if isinstance(n,int) else N.get(n,n); m=trimesh.load(D+f'stl/{i}.stl'); m.merge_vertices(); return np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.int32)
def simp(v,f,t,agg=5): return fs.simplify(v,f,target_reduction=1-t/len(f),agg=agg) if len(f)>t else (v,f)
def taubin(v,f,it=6):
    m=trimesh.Trimesh(v,f,process=False); trimesh.smoothing.filter_taubin(m,iterations=it); return np.asarray(m.vertices,np.float32)
groups={}
def put(g,v,f,b): # b: (Knochen a, Knochen b, Gewicht b je Punkt oder Zahl)
    a,c,w=b; w=np.broadcast_to(np.asarray(w,float),(len(v),))
    groups.setdefault(g,[]).append((v,f,*[np.full(len(v),BN.index(q),np.uint8) if isinstance(q,str) else q for q in (a,c)],np.round(w*255).astype(np.uint8)))
one=lambda b:(b,b,0)
def bone(g,n,t,b): v,f=load(n); v,f=simp(v,f,t); put(g,v,f,b)
for n,t,b in [('femur',1700,'femur'),('tibia',1300,'tibia'),('fibula',500,'tibia'),('patella',300,'tibia'),('humerus',1300,'hum'),('radius',700,'fore'),('ulna',800,'fore'),('scapula',1500,'scap'),('clavicle',400,'clav')]: bone('limb','left '+n,t,one(b+'_L'))
bone('limb','left hip bone',2400,one('pelvis'))
O='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split()
for o in O: bone('limb',f'left {o} rib',330,one('thorax'))
for o in O[:7]: bone('limb',f'left {o} costal cartilage',120,one('thorax'))
bone('limb','BP24',500,one('thorax'))
bone('mid','sacrum',1500,one('pelvis')); bone('mid','manubrium',300,one('thorax')); bone('mid','body of sternum',350,one('thorax'))
# Wirbel: starr, an den Gelenken der Figur halb und halb
sm=lambda x:max(0,min(1,x))**2*(3-2*max(0,min(1,x)))
PIV=[('pelvis','lumbar',J['lpiv'][2],35),('lumbar','thorax',J['tpiv'][2],90),('thorax','neck',J['npiv'][2],60),('neck','head',J['hpiv'][2],25)]
def spine(z):
    for a,b,p,h in PIV:
        if z<p+h:
            return (a,b,sm((z-p+h)/(2*h)))
    return one('head')
V=[('atlas',12519),('axis',12520)]+[(o+' cervical vertebra',None) for o in O[2:7]]+[(o+' thoracic vertebra',None) for o in O]+[(o+' lumbar vertebra',None) for o in O[:5]]
V+=[(f'intervertebral disk of {x}',None) for x in ['axis']+[o+' cervical vertebra' for o in O[2:7]]+[o+' thoracic vertebra' for o in O]+[o+' lumbar vertebra' for o in O[:5]]]
for n,i in V:
    v,f=load(i or n); v,f=simp(v,f,110 if 'disk' in n else 560); put('mid',v,f,spine(float(v[:,2].mean())))
# Kehle: füllt den Hals vorn und an den Seiten, bewegt sich wie die Wirbel (Schulterblattheber ist schon in muscles.bin)
def along(v): # Gewichte je Punkt nach Höhe
    S=[spine(float(z)) for z in v[:,2]]; return [np.array([BN.index(q[k]) for q in S],np.uint8) for k in (0,1)]+[np.array([q[2] for q in S])]
sides=lambda n:[n.replace('*',q) for q in ('left','right')] if '*' in n else [n]
for n,t in [('* sternohyoid',300),('superior belly of * omohyoid',200),('* sternothyroid',200),('* thyrohyoid',120),('* mylohyoid',250),('anterior belly of * digastric',120),('posterior belly of * digastric',200),('* stylohyoid',120),('* scalenus anterior',250),('* scalenus medius',250),('* scalenus posterior',200),('* longus capitis',200),('thyroid cartilage',500),('trachea',600),('hyoid bone',250)]:
    for k in sides(n):
        if k not in N or not __import__('os').path.exists(D+f'stl/{N[k]}.stl'): print('fehlt:',k); continue
        v,f=load(k); v,f=simp(v,f,t,8); put('throat',v,f,along(v))
# Kopf: glatte Puppe. Haut und Inneres als Würfelgitter füllen, weichzeichnen, Oberfläche neu abtasten
from scipy import ndimage as nd
from skimage import measure
sk=trimesh.load(D+'stl/FMA7163.stl'); sk.merge_vertices(); c=sk.triangles_center; sk=sk.submesh([(c[:,2]>1410)&(abs(c[:,0])<100)],append=True)
h=1.25; lo=np.array([-105,-225,1405.]); n=(np.array([210,250,250])/h).astype(int)
q=np.round((np.vstack([trimesh.sample.sample_surface(sk,1500000,seed=1)[0],sk.vertices])-lo)/h).astype(int); q=q[((q>=0)&(q<n)).all(1)]
o=np.zeros(n,bool); o[tuple(q.T)]=1; o=nd.binary_closing(o,iterations=2)
def fill(o): # gefüllt, wo es in mindestens zwei Schnittrichtungen innen liegt (Nase und Mund sind offen)
    return sum(np.moveaxis(np.stack([nd.binary_fill_holes(x) for x in np.moveaxis(o,k,0)]),0,k).astype(int) for k in range(3))>=2
o=fill(nd.binary_closing(fill(o),iterations=5))
y,z=np.meshgrid(np.arange(n[1])*h+lo[1],np.arange(n[2])*h+lo[2],indexing='ij'); o&=(z>1432+np.clip((y+165)/115,0,1.35)*52)[None] # Unterkante vom Kinn zum Hinterkopf
v,f,_,_=measure.marching_cubes(nd.gaussian_filter(o.astype(np.float32),5/h),.5); m=max(trimesh.Trimesh(v*h+lo,f).split(only_watertight=False),key=lambda x:len(x.faces))
if m.volume<0: m.invert()
v,f=simp(np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.int32),6000); print('Kopf',len(v),len(f)); put('head',v,f,one('head'))
# Achillessehne: oben am Unterschenkel, unten am Fuß
an=np.array(J['an_L']); v,f=load('left calcaneal tendon'); v,f=simp(v,f,700); print('Achilles z',v[:,2].min(),v[:,2].max())
# Übergang Unterschenkel → Fuß: hinten an der Ferse über eine längere Strecke, sonst faltet sich die Haut beim Zehenstand
grad=lambda v:1-np.vectorize(sm,otypes=[float])((v[:,2]-(an[2]-18))/(70+.8*np.clip(v[:,1]-an[1],0,60)))
put('tendon',v,f,('tibia_L','foot_L',grad(v)))
# Fußhaut: feiner als bisher, oben zieht sie sich um die Sehnen zusammen statt offen zu enden
v,f=load(7163); c=v[f].mean(1); TOP=200
f=f[(c[:,2]<TOP+12)&(c[:,0]>0)]; m=trimesh.Trimesh(v,f); cs=sorted(m.split(only_watertight=False),key=lambda q:-np.ptp(q.bounds,axis=0).prod()); m=cs[0]
v,f=simp(np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.int32),7000,4); print('Fuß',len(v),len(f),v.min(0),v.max(0))
np.savez('/tmp/bones/foot0.npz',v=v,f=f)
def cut(v,f,z): # sauber auf einer Höhe abschneiden
    m=trimesh.Trimesh(v,f,process=False).slice_plane([0,0,z],[0,0,-1]); return np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.int32)
def mid(v,z0,z1): # Mitte des Querschnitts je Höhe, geglättet
    zs=np.arange(z0,z1+1,6.); C=np.array([v[np.abs(v[:,2]-z)<9][:,:2].min(0)/2+v[np.abs(v[:,2]-z)<9][:,:2].max(0)/2 for z in zs]); return lambda z:np.stack([np.interp(z,zs,C[:,k]) for k in (0,1)],1)
def collar(v,z0,z1,keep,c): # nach oben immer schmaler, damit die Haut unter Sehnen und Muskeln verschwindet
    v=v.copy(); t=np.clip((v[:,2]-z0)/(z1-z0),0,1); s=(1-(1-keep)*t*t*(3-2*t))[:,None]; C=c(v[:,2]); v[:,:2]=C+(v[:,:2]-C)*s; return v
v,f=cut(v,f,TOP); v=collar(v,95,TOP,.55,mid(v,95,TOP-4))
put('footskin',v,f,('tibia_L','foot_L',grad(v)))
out=[];b=b''
for g,L in groups.items():
    o=0;Vs=[];Fs=[];A=[];B=[];W=[]
    for v,f,a,c,w in L: Vs.append(v);Fs.append(f+o);A.append(a);B.append(c);W.append(w);o+=len(v)
    V_=np.concatenate(Vs);F=np.concatenate(Fs); assert o<65536
    out.append(dict(g=g,nv=o,ni=int(F.size),mirror=g not in('mid','throat','head')))
    x=np.round(V_*10).astype('<i2').tobytes()+F.astype('<u2').tobytes()+np.concatenate(A).tobytes()+np.concatenate(B).tobytes()+np.concatenate(W).tobytes()
    b+=x+b'\0'*(-len(x)%2); print(g,o,len(F))
open(APP+'/tools/modell/daten/bones.bin','wb').write(b); json.dump(out,open(APP+'/tools/modell/daten/bones.json','w')); print(len(b)/1e3,'kB')
# ---- Hände
z=np.load(HAND+'/poses.npz'); f=z['f']; wr=np.array(J['wr_L']); q=lambda X:np.round((X-wr)*100).astype('<i2').tobytes()
S=[np.asarray(z[k],float) for k in ('rest','open','grip')]
CUT=wr[2]+66
# alle drei Haltungen gleich schneiden: am Unterarm bewegt sich nichts, also reicht ein Schnitt mit gemeinsamer Punktliste
up=S[0][:,2]>CUT; tri=f[~up[f].all(1)]; use,inv=np.unique(tri,return_inverse=True); f=inv.reshape(-1,3); S=[X[use] for X in S]; hi=S[0][:,2]>CUT
C=mid(S[0],wr[2]+4,CUT-4)
for X in S: X[hi]=S[0][hi]; X[hi,2]=CUT
S=[collar(X,wr[2]+22,CUT,.36,C) for X in S]
w=np.clip((S[0][:,2]-(wr[2]-28))/58,0,1); w=np.round(w*w*(3-2*w)*255).astype(np.uint8)
def write(p,S,f,w):
    w=w if len(w)%2==0 else np.append(w,0).astype(np.uint8); x=np.array([len(S[0]),f.size],'<u4').tobytes()+b''.join(q(X) for X in S)+f.astype('<u2').tobytes()+w.tobytes(); open(p,'wb').write(x); print(p,len(S[0]),len(f),len(x)/1e3,'kB')
write(APP+'/tools/modell/daten/hand.bin',S,f,w)
