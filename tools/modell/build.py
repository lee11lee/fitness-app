# Baut models/bones.bin + bones.json (Skelett, Füße, Achillessehne) und models/hand2.bin, handbones.bin aus BodyParts3D.
# Reihenfolge: hand1.py, hand2.py (Pfade oben in den Dateien anpassen, schreiben T.pkl und poses.npz), dann
# python3 build.py <Klon von kevin-mattheus-moerman/bodyparts3d> <fitness-app> <Ordner mit poses.npz und T.pkl>, zuletzt node tools/modell/cav.mjs
import sys,json,numpy as np,trimesh,fast_simplification as fs,pickle
R,APP,HAND=sys.argv[1:4]; D=R+'/assets/BodyParts3D_data/'
N={}
for l in open(D+'parts_list_e.txt',encoding='utf8',errors='ignore'):
    a=l.rstrip('\n').split('\t')
    if len(a)>1: N.setdefault(a[1],a[0])
meta=json.load(open(APP+'/models/muscles.json')); J=meta['joints']; BN=meta['bones']
def load(n):
    i=f'FMA{n}' if isinstance(n,int) else N.get(n,n); m=trimesh.load(D+f'stl/{i}.stl'); m.merge_vertices(); return np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.int32)
def simp(v,f,t,agg=5): return fs.simplify(v,f,target_reduction=1-t/len(f),agg=agg) if len(f)>t else (v,f)
def taubin(v,f,it=6):
    m=trimesh.Trimesh(v,f,process=False); trimesh.smoothing.filter_taubin(m,iterations=it); return np.asarray(m.vertices,np.float32)
groups={}
def put(g,v,f,b): # b: (Knochen a, Knochen b, Gewicht b je Punkt oder Zahl)
    a,c,w=b; w=np.broadcast_to(np.asarray(w,float),(len(v),))
    groups.setdefault(g,[]).append((v,f,np.full(len(v),BN.index(a),np.uint8),np.full(len(v),BN.index(c),np.uint8),np.round(w*255).astype(np.uint8)))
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
# Schädel (nur in der Knochen-Ansicht)
sk=[52735,52734,52736,52738,52739,52788,52789,52892,52893,53647,53648,53649,53650]
teeth=[int(v[3:]) for k,v in N.items() if 'tooth' in k]
import os
for i,t in [(52735,900),(52734,1000),(52736,700),(52738,800),(52739,800),(52788,500),(52789,500),(52892,250),(52893,250),(53647,60),(53648,60),(53649,700),(53650,700),(52748,1300)]+[(i,60) for i in teeth if os.path.exists(D+f'stl/FMA{i}.stl')]: bone('skull',i,t,one('head'))
# Fußknochen
foot=[n for n in N if (' of left' in n and ' toe' in n and 'phalanx' in n) or n in ['left talus','left calcaneus','navicular bone of left foot','left cuboid bone','left medial cuneiform bone','left intermediate cuneiform bone','left lateral cuneiform bone'] or (n.startswith('left') and 'metatarsal bone' in n)]
for n in foot:
    if os.path.exists(D+'stl/'+N[n]+'.stl'): bone('foot',n,700 if 'calcan' in n else 450 if 'talus' in n else 130 if 'phalanx' in n else 260,one('foot_L'))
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
    out.append(dict(g=g,nv=o,ni=int(F.size),mirror=g not in('mid','skull')))
    x=np.round(V_*10).astype('<i2').tobytes()+F.astype('<u2').tobytes()+np.concatenate(A).tobytes()+np.concatenate(B).tobytes()+np.concatenate(W).tobytes()
    b+=x+b'\0'*(-len(x)%2); print(g,o,len(F))
open(APP+'/models/bones.bin','wb').write(b); json.dump(out,open(APP+'/models/bones.json','w')); print(len(b)/1e3,'kB')
# ---- Hände
z=np.load(HAND+'/poses.npz'); f=z['f']; wr=np.array(J['wr_L']); T=pickle.load(open(HAND+'/T.pkl','rb')); q=lambda X:np.round((X-wr)*100).astype('<i2').tobytes()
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
write(APP+'/models/hand2.bin',S,f,w)
Fg={'thumb':[24465,65470,23951],'index':[24467,71915,23938,23953],'middle':[24469,71908,23940,23955],'ring':[24471,71916,23942,23957],'little':[24473,66791,23944,23959]}
L=[(i,220,('hand',0)) for i in (24436,24438,24440,24442,24444,24445,24447,24449)]
for k,ids in Fg.items():
    for n,i in enumerate(ids): L.append((i,200 if n==0 else 150,('hand',0) if k!='thumb' and n==0 else (k,n)))
P=[[],[],[]];F=[];o=0
for i,t,key in L:
    v,f=simp(*load(i),t); F.append(f+o); o+=len(v); P[0].append(v)
    for n in (0,1): M=T[n][key]; P[n+1].append(v@M[:3,:3].T+M[:3,3])
write(APP+'/models/handbones.bin',[np.concatenate(p) for p in P],np.concatenate(F),np.zeros(o,np.uint8))
