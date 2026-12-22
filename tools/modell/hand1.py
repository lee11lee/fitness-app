import trimesh,numpy as np,json
S='/home/user/kevin-mattheus-moerman/bodyparts3d/assets/BodyParts3D_data/stl/FMA%d.stl'
F={'thumb':[24465,65470,23951],'index':[24467,71915,23938,23953],'middle':[24469,71908,23940,23955],'ring':[24471,71916,23942,23957],'little':[24473,66791,23944,23959]}
names={}
for l in open('/home/user/kevin-mattheus-moerman/bodyparts3d/assets/BodyParts3D_data/parts_list_e.txt'):
    a=l.strip().split('\t'); names[a[0]]=a[1] if len(a)>1 else ''
for k,v in F.items(): print(k,[names['FMA%d'%i] for i in v])
B={k:[trimesh.load(S%i) for i in v] for k,v in F.items()}
from scipy.spatial import cKDTree
J={}
for k,ms in B.items():
    J[k]=[]
    for a,b in zip(ms,ms[1:]):
        va,vb=np.asarray(a.vertices),np.asarray(b.vertices)
        d,i=cKDTree(va).query(vb); s=np.argsort(d)[:max(20,len(d)//12)]
        J[k].append(((vb[s]+va[i[s]])/2).mean(0))
    J[k].append(np.asarray(ms[-1].vertices)[np.argmin(np.asarray(ms[-1].vertices)[:,2])])
    J[k].insert(0,np.asarray(ms[0].vertices)[np.argmax(np.asarray(ms[0].vertices)[:,2])])
    print(k,np.round(J[k],0).tolist())
sk=trimesh.load(S%7163); sk.merge_vertices(); V=np.asarray(sk.vertices); f=sk.faces
wr=np.array(json.load(open('/home/user/fitness-app/models/muscles.json'))['joints']['wr_L']); print('wr',wr)
c=V[f].mean(1); keep=(c[:,2]<wr[2]+45)&(c[:,2]>560)&(c[:,0]>195); h=trimesh.Trimesh(V,f[keep]); h.remove_unreferenced_vertices()
cs=sorted(h.split(only_watertight=False),key=lambda m:-len(m.faces)); print([(len(m.faces),m.bounds.round().tolist()) for m in cs[:5]])
m=cs[0]; m.export('hand.ply'); np.savez('j.npz',**{k:np.array(v) for k,v in J.items()})
np.savez('b.npz',**{f'{k}_{i}':np.asarray(x.vertices) for k,ms in B.items() for i,x in enumerate(ms)})
