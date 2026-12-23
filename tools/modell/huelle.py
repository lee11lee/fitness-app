# Baut daten/huelle.bin + huelle.json: eine geschlossene, glatte Körperform um alle Muskeln, die Hände sind angenäht.
# Reihenfolge: node tools/modell/bauen.mjs roh <Ordner>, python3 tools/modell/huelle.py <Ordner>, node tools/modell/bauen.mjs
# Braucht numpy, scipy, scikit-image, fast-simplification. Läuft etwa 15 Sekunden.
import json,numpy as np,sys,os
from scipy import ndimage as nd, sparse as sp
from scipy.spatial import cKDTree
from skimage import measure
import fast_simplification as fs
M=json.load(open(sys.argv[1]+'/parts.json')); raw=open(sys.argv[1]+'/parts.bin','rb').read(); BN=M['bones']; J=M['joints']; NB=len(BN)
P=[]
for p in M['parts']:
    o=p['off'];nv,ni=p['nv'],p['ni']
    v=np.frombuffer(raw,np.float32,nv*3,o).reshape(-1,3);o+=nv*12
    f=np.frombuffer(raw,np.uint32,ni,o).reshape(-1,3).astype(int);o+=ni*4
    b=np.frombuffer(raw,np.float32,nv*4,o).reshape(-1,4).astype(int);o+=nv*16
    w=np.frombuffer(raw,np.float32,nv*4,o).reshape(-1,4)
    P.append((p,v,f,b,w))
rng=np.random.default_rng(1); h=2.5
reg=lambda n:('leg'+n[-2:] if n[:4] in('femu','tibi','foot') else 'arm'+n[-2:] if n[:3] in('hum','for','han','fin') else 'torso')
R=[reg(n) for n in BN]; rn=['torso','leg_L','leg_R','arm_L','arm_R']; RI=np.array([rn.index(r) for r in R])
pts=[];pr=[];ps=[]
for p,v,f,b,w in P:
    a,c,d=v[f[:,0]],v[f[:,1]],v[f[:,2]]; A=np.linalg.norm(np.cross(c-a,d-a),axis=1)/2
    n=np.ceil(A/2.0).astype(int)+1; i=np.repeat(np.arange(len(f)),n); r=rng.random((len(i),2)); s=np.sqrt(r[:,:1]); t=r[:,1:]
    q=a[i]*(1-s)+c[i]*s*(1-t)+d[i]*s*t
    dom=b[np.arange(len(v)),w.argmax(1)]; pts.append(q); pr.append(RI[dom[f[i,0]]])
pts=np.vstack(pts);pr=np.concatenate(pr)
lo=pts.min(0)-45; n=np.ceil((pts.max(0)+45-lo)/h).astype(int); print(n,len(pts))
Z=lo[2]+np.arange(n[2])*h
U=np.zeros(n,bool); CL={0:22,1:14,2:14,3:9,4:9}
def closing(o,r):
    o=nd.distance_transform_edt(~o)<=r/h; return nd.distance_transform_edt(o)>r/h
for k in range(5):
    q=((pts[pr==k]-lo)/h).round().astype(int); a=np.maximum(q.min(0)-15,0); e=np.minimum(q.max(0)+16,n)
    o=np.zeros(e-a,bool); o[tuple((q-a).T)]=1; o=closing(o,CL[k])
    o=np.stack([nd.binary_fill_holes(o[:,:,z]) for z in range(o.shape[2])],2)
    U[a[0]:e[0],a[1]:e[1],a[2]:e[2]]|=o
zi=int((800-lo[2])/h); xi=[int((x-lo[0])/h) for x in(-190,190)]; sub=np.pad(U[xi[0]:xi[1],:,zi-20:int((1010-lo[2])/h)],((0,0),(10,10),(0,0)),mode='constant'); sub=np.pad(sub,((12,12),(0,0),(12,12)),mode='edge'); c2=closing(sub,18)[12:-12,10:-10,12:-12]
c2[:,:,:20]=False; c2[:,:,-14:]=False; U[xi[0]:xi[1],:,zi-20:int((1010-lo[2])/h)]|=c2
# Gesäßfalte und Damm schließen
x0,x1=[int((x-lo[0])/h) for x in(-110,110)]; z0,z1=int((735-lo[2])/h),int((1000-lo[2])/h); sub=np.pad(np.pad(U[x0:x1,:,z0:z1],((0,0),(16,16),(0,0))),((16,16),(0,0),(16,16)),mode='edge'); c2=closing(sub,34)[16:-16,16:-16,16:-16]
Xg=np.abs(lo[0]+np.arange(x0,x1)*h)<48; Zg=(lo[2]+np.arange(z0,z1)*h); c2&=Xg[:,None,None]&((Zg>765)&(Zg<970))[None,None]; U[x0:x1,:,z0:z1]|=c2
XX,YY,ZZ=np.meshgrid(*[lo[k]+np.arange(n[k])*h for k in range(3)],indexing='ij',sparse=True)
U|=(np.abs(XX)<48)&(((YY+64)/66)**2+((ZZ-835)/88)**2<1)
U=nd.binary_fill_holes(U)
S=6.
F1=nd.gaussian_filter(U.astype(np.float32),S/h); F2=nd.gaussian_filter(U.astype(np.float32),2.6/h); F3=nd.gaussian_filter(U.astype(np.float32),4.2/h)
sm=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
m=np.maximum(1-sm((Z-60)/70),sm((Z-1440)/50)).astype(np.float32)
X=lo[0]+np.arange(n[0])*h; arm=(np.abs(X)[:,None,None]>195)&(Z[None,None]<900); 
m3=np.maximum(m[None,None,:],np.where(arm,1-sm((Z-835)/60)[None,None],0).astype(np.float32))
hd=sm((Z-1440)/50)[None,None].astype(np.float32); F=F1*(1-m3)+(F2*(1-hd)+F3*hd)*m3
v,f,_,_=measure.marching_cubes(F,0.5); v=v*h+lo; f=f[:,::-1] if False else f
lab=measure.label(F>0.5); print('Teile',lab.max())
# Hände abschneiden
c=v[f].mean(1); wz=J['wr_L'][2]; f=f[~((np.abs(c[:,0])>195)&(c[:,2]<wz+20))]
def comp(v,f):
    u=np.unique(f); r=np.full(len(v),-1); r[u]=np.arange(len(u)); return v[u],r[f]
v,f=comp(v,f)
g=sp.csr_matrix((np.ones(len(f)*3),(f.ravel(),f[:,[1,2,0]].ravel())),shape=(len(v),)*2); nc,l=sp.csgraph.connected_components(g,False); k=np.bincount(l).argmax(); f=f[l[f[:,0]]==k]; v,f=comp(v,f)
v,f=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_count=36000,agg=7); f=f.astype(int); print('Netz',len(v),len(f))
def normals(v,f):
    a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]];N=np.zeros_like(v);k=np.cross(b-a,c-a)
    for i in range(3):np.add.at(N,f[:,i],k)
    return N/np.linalg.norm(N,axis=1,keepdims=True)
vol=np.einsum('ij,ij->i',v[f[:,0]],np.cross(v[f[:,1]],v[f[:,2]])).sum(); print('vol',vol)
if vol<0: f=f[:,::-1]
E=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);E=np.vstack([E,E[:,::-1]]);A=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(len(v),)*2);A.data[:]=1;A=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
for _ in range(6): v=v+.5*(A@v-v); v=v-.53*(A@v-v)
v=v.astype(np.float32); N=normals(v,f).astype(np.float32)
# Gewichte: nächste Punkte derselben Region
SV=np.vstack([x[1] for x in P if x[0]['g']!='bone']); 
SW=np.vstack([sp.csr_matrix((x[4].ravel(),(np.repeat(np.arange(len(x[1])),4),x[3].ravel())),shape=(len(x[1]),NB)).toarray() for x in P if x[0]['g']!='bone'])
d,i=cKDTree(SV).query(v+N*3,k=16); w=1/(d+3)**2; w/=w.sum(1,keepdims=True); W=np.einsum('ij,ijk->ik',w,SW[i])
for _ in range(8): W=.5*W+.5*(A@W)
top=np.argsort(-W,1)[:,:4]; tw=np.take_along_axis(W,top,1); tw/=tw.sum(1,keepdims=True)
# äußerste Muskelgruppe je Punkt
G=sorted({x[0]['g'] for x in P}); GV=[];GI=[]
for x in P:
    if x[0]['g']=='bone':continue
    GV.append(x[1]);GI.append(np.full(len(x[1]),G.index(x[0]['g'])))
GV=np.vstack(GV);GI=np.concatenate(GI); gi=GI[cKDTree(GV).query(v+N*7)[1]]
# ---- Hände anschweißen: Rand der Hülle und Rand der Hand zu einem Netz vernähen
gi=np.where((np.abs(v[:,0])>195)&(v[:,2]<wz+70),G.index('skin'),gi)
V=[v.astype(float)];Fa=[f];WW=[W];GI2=[gi];PO=[v.astype(float)];PF=[v.astype(float)];off=len(v)
def loops(f):
    e=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); S=set(map(tuple,e.tolist())); nx={a:b for a,b in S if (b,a) not in S}; out=[]
    while nx:
        a=next(iter(nx)); l=[a]; c=nx.pop(a)
        while c!=a and c in nx: l.append(c); c=nx.pop(c)
        out.append(l)
    return out
ZC=wz+34; keep=np.ones(len(f),bool); rows=[]
arm=lambda q,s:(q[:,0]*s>195)
bad=(np.abs(v[:,0])>195)&(v[:,2]<ZC+5); Fa=[f[~bad[f].any(1)]]
for p,hv,hf,hb,hw in P:
    if not p.get('sd'): continue
    o=p['off']+p['nv']*12+p['ni']*4+p['nv']*32; q1=np.frombuffer(raw,np.float32,p['nv']*3,o).reshape(-1,3); q2=np.frombuffer(raw,np.float32,p['nv']*3,o+p['nv']*12).reshape(-1,3)
    hf=hf[~(hv[:,2]>ZC-3)[hf].any(1)]
    lab=sp.csgraph.connected_components(sp.csr_matrix((np.ones(len(hf)*3),(hf.ravel(),hf[:,[1,2,0]].ravel())),shape=(len(hv),)*2),False)[1]; k=np.bincount(lab[hf[:,0]]).argmax(); hf=hf[lab[hf[:,0]]==k]
    q_=hv-hv[np.unique(hf)].mean(0); vo=np.einsum('ij,ij->',q_[hf[:,0]],np.cross(q_[hf[:,1]],q_[hf[:,2]])); print(p['sd'],'Volumen',vo)
    if vo<0: hf=hf[:,::-1]
    w=np.zeros((len(hv),NB)); np.add.at(w,(np.repeat(np.arange(len(hv)),4),hb.ravel()),hw.ravel())
    V.append(hv.astype(float));PO.append(q1.astype(float));PF.append(q2.astype(float));WW.append(w);GI2.append(np.full(len(hv),G.index('skin')))
    Fa.append(hf+off)
    s_=1 if hv[:,0].mean()>0 else -1; AV=np.vstack(V)
    A_=max([l for l in loops(Fa[0]) if (AV[l][:,0]*s_).min()>150 and AV[l][:,2].mean()<ZC+40],key=len); B_=max([l for l in loops(hf+off) if AV[l][:,2].mean()>ZC-40],key=len)
    print('Ränder',len(A_),len(B_),AV[A_].mean(0).round(),AV[B_].mean(0).round())
    ar_=lambda l:np.cross(AV[l]-AV[l].mean(0),np.roll(AV[l],-1,0)-AV[l].mean(0)).sum(0)[2]
    print('Umlauf',ar_(A_),ar_(B_)); a=A_[::1]; b=B_[::-1]; i0=np.linalg.norm(AV[b]-AV[a[0]],axis=1).argmin(); b=b[i0:]+b[:i0]; a=a+[a[0]]; b=b+[b[0]]; i=j=0; t=[]
    an_=lambda l:np.unwrap(np.arctan2(*(AV[l]-AV[l[:-1]].mean(0)).T[[1,0]])); ta,tb=an_(a),an_(b); sg_=np.sign(ta[-1]-ta[0]); ta=ta*sg_; tb=tb*sg_; tb+=np.round((ta[0]-tb[0])/(2*np.pi))*2*np.pi
    while i<len(a)-1 or j<len(b)-1:
        da=ta[i+1] if i<len(a)-1 else 1e9; db=tb[j+1] if j<len(b)-1 else 1e9
        if da<db: t.append((a[i+1],a[i],b[j])); i+=1
        else: t.append((a[i],b[j],b[j+1])); j+=1
    rows.append(np.array(t)); off+=len(hv)
V=np.vstack(V);PO=np.vstack(PO);PF=np.vstack(PF);W=np.vstack(WW);gi=np.concatenate(GI2);f=np.vstack(Fa+rows)
u=np.unique(f); rr=np.full(len(V),-1); rr[u]=np.arange(len(u)); V,PO,PF,W,gi=V[u],PO[u],PF[u],W[u],gi[u]; f=rr[f]
print('offene Kanten',sum(map(len,loops(f))))
E=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);E=np.vstack([E,E[:,::-1]]);A=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(len(V),)*2);A.data[:]=1;A=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
ar=np.abs(V[:,0])>195; PF=V+(PF-V)*sm((842-V[:,2])/45)[:,None]*(np.abs(V[:,0])>195)[:,None]; PO=V+(PO-V)*sm((842-V[:,2])/45)[:,None]*(np.abs(V[:,0])>195)[:,None]
g_=np.exp(-(V[:,0]/40)**2)*np.exp(-((V[:,2]-855)/60)**2)*(V[:,1]>-90); V[:,1]+=20*g_; PO[:,1]+=20*g_; PF[:,1]+=20*g_
k=(ar*np.exp(-((V[:,2]-ZC-14)/32)**2))[:,None]; k[k<.02]=0
for _ in range(45): d=k*(A@V-V)*.6; V=V+d; PO+=d; PF+=d
k=(ar*np.exp(-((V[:,2]-wz-12)/45)**2))[:,None]
for _ in range(14): W=W+k*.6*(A@W-W)
v=V; q=(1-sm((V[:,2]-885)/90))*(np.abs(V[:,0])<190); jj=[i for i,n_ in enumerate(BN) if n_ not in('pelvis','femur_L','femur_R','tibia_L','tibia_R','foot_L','foot_R','foot2_L','foot2_R')]; mv=(W[:,jj]*q[:,None]); W[:,BN.index('pelvis')]+=mv.sum(1); W[:,jj]-=mv
k=(np.exp(-(V[:,0]/60)**4)*np.exp(-((V[:,2]-815)/75)**4)*sm((V[:,1]+110)/40))[:,None] # Gesäß: beim Beugen weich mitgehen
for _ in range(120): W=W+k*.7*(A@W-W)
top=np.argsort(-W,1)[:,:4]; tw=np.take_along_axis(W,top,1); tw/=tw.sum(1,keepdims=True); print('gesamt',len(v),len(f))
D=os.path.dirname(os.path.abspath(__file__))+'/daten/'; json.dump(dict(groups=G,nv=len(v),ni=len(f)*3),open(D+'huelle.json','w'))
with open(D+'huelle.bin','wb') as o:
    for a in (v,PO,PF): o.write(np.round(a*10).astype(np.int16).tobytes()) # locker, gestreckt, Faust in 0,1 mm
    o.write(f.astype(np.uint16).tobytes())
    for a in (top,np.round(tw*255),gi): o.write(a.astype(np.uint8).tobytes()) # Knochen, Gewichte, äußerste Muskelgruppe
