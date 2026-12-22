import trimesh,numpy as np,json,fast_simplification as fs
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Ro
import scipy.sparse as sp
S='/home/user/kevin-mattheus-moerman/bodyparts3d/assets/BodyParts3D_data/stl/FMA7163.stl'
import os
if not os.path.exists('outer.npz'):
    sk=trimesh.load(S); sk.merge_vertices(); V=np.asarray(sk.vertices); f=sk.faces; c=V[f].mean(1)
    keep=(c[:,2]<905)&(c[:,2]>560)&(c[:,0]>195); h=trimesh.Trimesh(V,f[keep]); h.remove_unreferenced_vertices()
    cs=sorted(h.split(only_watertight=False),key=lambda m:-np.ptp(m.bounds,axis=0).prod())
    print([(len(m.faces),m.bounds.round().tolist()) for m in cs[:3]]); m=cs[0]; np.savez('outer.npz',v=m.vertices,f=m.faces)
z=np.load('outer.npz'); V,Fa=z['v'].astype(np.float32),z['f'].astype(np.int32)
V,Fa=fs.simplify(V,Fa,target_reduction=max(0,1-10000/len(Fa))); V=V.astype(float)
J=np.load('j.npz'); Bn=np.load('b.npz'); wr=np.array([252.,-111.4,824.3])
fing=['thumb','index','middle','ring','little']
# Gewichte: nächster Knochen, dann über das Netz geglättet
bones=[('hand',0)]; P=[np.concatenate([Bn[f'{k}_0'] for k in fing[1:]])]
for k in fing:
    for i in range(4 if k!='thumb' else 3):
        if k!='thumb' and i==0: continue
        bones.append((k,i)); P.append(Bn[f'{k}_{i}'])
D=np.stack([cKDTree(p).query(V)[0] for p in P],1)
W=np.zeros_like(D); W[np.arange(len(V)),D.argmin(1)]=1
E=np.concatenate([Fa[:,[0,1]],Fa[:,[1,2]],Fa[:,[2,0]]]); E=np.concatenate([E,E[:,::-1]])
A=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(len(V),)*2); A.data[:]=1; A=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
for _ in range(5): W=0.45*W+0.55*(A@W)
W/=W.sum(1,keepdims=True)
d0=(J['middle'][1]-J['middle'][0]); d0/=np.linalg.norm(d0)
ax=np.array([1.,0,0]) # Beugeachse: dreht "unten" nach vorn (Handfläche zeigt nach −y)
def ang(d): return np.degrees(np.arctan2(-d[1],-d[2]))
LAST=[]
def pose(cum,thumb,spread=(0,0,0,0)):
    T={}
    T[('hand',0)]=np.eye(4)
    def about(R,p): M=np.eye(4); M[:3,:3]=R; M[:3,3]=p-R@p; return M
    for n,k in enumerate(fing[1:]):
        M=np.eye(4)
        for i in (1,2,3):
            p=J[k][i]; q=J[k][i+1]; d=(q-p)/np.linalg.norm(q-p)
            cur=M[:3,:3]@d; want=cum[i-1][n] if np.ndim(cum[i-1]) else cum[i-1]
            # Zielrichtung: seitlichen Anteil verkleinern, Beugung wie gewünscht
            side=spread[n]; t=np.array([np.sin(np.radians(side)),-np.sin(np.radians(want))*np.cos(np.radians(side)),-np.cos(np.radians(want))*np.cos(np.radians(side))])
            # Drehung um x auf den Beugewinkel, dann seitlich ausrichten
            r1=Ro.from_rotvec(ax*-np.radians(want-ang(cur))).as_matrix() # neg: von −z nach −y
            c1=r1@cur
            v=np.cross(c1,t); s=np.linalg.norm(v); r2=Ro.from_rotvec(v/s*np.arctan2(s,c1@t)).as_matrix() if s>1e-6 else np.eye(3)
            R=r2@r1
            pw=(M@np.append(p,1))[:3]; M=about(R,pw)@M; T[(k,i)]=M.copy()
    M=np.eye(4)
    for i in range(3):
        p=J['thumb'][i]; q=J['thumb'][i+1]; cur=M[:3,:3]@((q-p)/np.linalg.norm(q-p)); t,roll=thumb[i]; t=np.array(t,float); t/=np.linalg.norm(t)
        v=np.cross(cur,t); s=np.linalg.norm(v); R=Ro.from_rotvec(v/s*np.arctan2(s,cur@t)).as_matrix() if s>1e-6 else np.eye(3)
        R=Ro.from_rotvec(t*np.radians(roll)).as_matrix()@R
        pw=(M@np.append(p,1))[:3]; M=about(R,pw)@M; T[('thumb',i)]=M.copy()
    H=np.c_[V,np.ones(len(V))]; out=np.zeros_like(V)
    LAST.append({k:v.copy() for k,v in T.items()})
    for j,b in enumerate(bones): out+=W[:,[j]]*(H@T[b].T)[:,:3]
    return out
OPEN=pose([4,8,10],[((.55,-.35,-.75),0),((.42,-.25,-.85),0),((.3,-.2,-.9),0)],(6,1,-4,-10))
GRIP=pose([[72,74,76,80],[158,160,164,168],[212,214,216,218]],[((.35,-.72,-.6),20),((-.35,-.8,-.5),25),((-.85,-.3,-.42),25)],(3,1,-2,-5))
def sm(X,n=2): 
    for _ in range(n):
        X=X+0.5*(A@X-X); X=X-0.52*(A@X-X)
    return X
np.savez('poses.npz',rest=V,open=sm(OPEN),grip=sm(GRIP),f=Fa,w=W)
json.dump(dict(f=Fa.ravel().tolist(),p=[np.round(x,1).ravel().tolist() for x in (V,sm(OPEN),sm(GRIP))]),open('h.json','w')); print(len(V),len(Fa))

import pickle; pickle.dump(LAST,open('T.pkl','wb'))
