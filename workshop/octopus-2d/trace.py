import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
SRC="/tmp/li/a/DDD/New folder (2)/1 (2).png"
im=Image.open(SRC).convert('RGB').crop((280,520,1130,1220)).resize((1700,1400),3)
A=np.asarray(im).astype(np.float32)
R,G,B=A[...,0],A[...,1],A[...,2]
# hand waypoints: x,y,halfwidth
L={
'up':[(668,560,30),(640,660,40),(590,725,44),(510,752,40),(430,735,42),(376,680,40),(382,600,36),(415,535,32),(412,478,28),(365,446,22),(315,466,16),(275,500,12),(248,488,8)],
'mid':[(700,640,40),(668,730,56),(600,810,62),(510,848,58),(415,830,54),(345,765,48),(290,690,42),(225,642,34),(150,660,34),(112,725,28),(125,800,24),(170,836,20),(205,815,14),(200,788,8)],
'low':[(640,960,40),(540,968,46),(440,955,48),(350,930,40),(270,930,36),(205,975,32),(188,1050,30),(215,1115,26),(262,1146,22),(305,1135,16),(312,1105,10),(300,1092,7)],
'front':[(790,640,60),(768,740,64),(720,850,62),(630,925,60),(535,985,60),(475,1070,50),(478,1160,46),(530,1225,42),(600,1238,34),(652,1195,26),(655,1140,20),(625,1112,14),(604,1130,8)]}
def cr(P,n):
  P=np.array(P,float);P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]);o=[]
  for i in range(1,len(P)-2):
    for t in np.linspace(0,1,24,endpoint=False):
      a,b,c,d=P[i-1:i+3];o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
  o=np.array(o+[P[-2]]);s=np.r_[0,np.cumsum(np.hypot(*np.diff(o[:,:2],axis=0).T))];u=np.linspace(0,s[-1],n)
  return np.stack([np.interp(u,s,o[:,k]) for k in range(3)],1),s[-1]
arms={}
for k,p in L.items():
  arms[k+'L']=p; arms[k+'R']=[(1695-x,y,w) for x,y,w in p]
if __name__=='__main__':
  mask=np.clip((R-.18*B-14)/36,0,1)
  Image.fromarray((mask*255).astype('uint8')).save('/tmp/li/rig/mask.png')
  o=im.copy();d=ImageDraw.Draw(o)
  for (k,p),c in zip(arms.items(),['yellow','yellow','lime','lime','red','red','cyan','cyan']):
    S,l=cr(p,80);T=np.gradient(S[:,:2],axis=0);T/=np.hypot(*T.T)[:,None];N=np.stack([-T[:,1],T[:,0]],1)
    for sgn in(-1,1): d.line([tuple(q) for q in S[:,:2]+sgn*N*S[:,2:]],fill=c,width=3)
  W=Image.new('RGB',(1700,2800));W.paste(o,(0,0));W.paste(Image.open('/tmp/li/rig/mask.png'),(0,1400));W.resize((1200,1976)).save('/tmp/li/rig/chk.png')
