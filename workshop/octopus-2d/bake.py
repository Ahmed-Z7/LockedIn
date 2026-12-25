import numpy as np, json
from PIL import Image, ImageDraw, ImageFilter
SRC="/tmp/li/a/DDD/New folder (2)/1 (2).png"
im=Image.open(SRC).convert('RGB').crop((280,520,1130,1220)).resize((1700,1400),1)
A=np.asarray(im).astype(np.float32)
g1=lambda P:[tuple((x/2+50,y/2+400) for x,y in q) for q in P]
g2=lambda P:[tuple((x/2+130,y/2+860) for x,y in q) for q in P]
ARM={
'up':g1([((1092,330),(1160,400)),((1100,470),(1178,520)),((1065,565),(1150,665)),((995,625),(1060,760)),((905,648),(915,800)),((820,640),(790,775)),((755,605),(672,722)),((715,535),(605,635)),((710,460),(583,520)),((740,385),(605,415)),((775,310),(655,325)),((788,220),(690,250)),((770,150),(680,185)),((725,92),(645,145)),((630,50),(595,124)),((550,68),(550,140)),((495,110),(510,190)),((470,170),(470,230)),((440,200),(430,238)),((420,190),(385,195)),((424,165),(402,146))]),
'mid':g1([((1175,480),(1300,560)),((1170,600),(1325,690)),((1125,715),(1265,830)),((1040,785),(1150,940)),((900,830),(910,1010)),((760,815),(700,990)),((660,765),(580,925)),((590,680),(490,820)),((545,580),(435,715)),((480,500),(400,625)),((405,442),(345,568)),((320,418),(285,550)),((215,437),(225,575)),((130,510),(180,635)),((82,610),(155,700)),((72,710),(158,765)),((85,780),(172,805)),((120,850),(200,838)),((185,893),(235,848)),((250,898),(268,840)),((310,868),(288,822)),((330,815),(300,795)),((318,775),(285,782)),((295,760),(280,775))]),
'low':g2([((680,110),(680,308)),((540,100),(540,297)),((440,88),(440,262)),((330,70),(345,236)),((230,88),(272,235)),((140,150),(207,275)),((75,230),(165,338)),((52,330),(160,392)),((60,430),(180,445)),((100,510),(212,488)),((165,572),(255,512)),((240,602),(290,522)),((320,597),(322,512)),((372,555),(340,497)),((387,505),(345,480)),((368,462),(335,470)),((335,447),(318,466))]),
'front':[((735,640),(845,640)),((716,740),(838,735)),((685,825),(808,845)),((645,882),(775,908)),((600,920),(725,967)),((545,952),(655,1010)),((490,992),(595,1040)),((450,1045),(548,1068)),((431,1100),(518,1108)),((434,1155),(512,1148)),((460,1205),(526,1185)),((505,1247),(552,1208)),((560,1267),(585,1215)),((615,1258),(615,1207)),((655,1230),(638,1188)),((676,1185),(649,1160)),((674,1145),(645,1132)),((652,1116),(632,1118)),((625,1104),(620,1116)),((602,1112),(608,1124)),((602,1132),(612,1142))]}
U,V=640,96
def cr(P,n):
  P=np.array(P,float).reshape(len(P),4);P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]);o=[]
  for i in range(1,len(P)-2):
    a,b,c,d=P[i-1:i+3]
    for t in np.linspace(0,1,30,endpoint=False): o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
  o=np.array(o+[P[-2]]);C=(o[:,:2]+o[:,2:])/2;s=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))];u=np.linspace(0,s[-1],n)
  return np.stack([np.interp(u,s,o[:,k]) for k in range(4)],1),s[-1]
def samp(X,Y):
  x0=np.clip(X.astype(int),0,1698);y0=np.clip(Y.astype(int),0,1398);fx=(X-x0)[...,None];fy=(Y-y0)[...,None]
  return (A[y0,x0]*(1-fx)+A[y0,x0+1]*fx)*(1-fy)+(A[y0+1,x0]*(1-fx)+A[y0+1,x0+1]*fx)*fy
strips={};rig={}
# where each arm really starts, under the head
EXT={'up':(705,560),'mid':(745,640),'low':(760,800)}
for k,P in ARM.items():
  S,l=cr(P,U);m=1.5/np.maximum(np.hypot(S[:,2]-S[:,0],S[:,3]-S[:,1]),6)
  v=np.linspace(0,1,V)[:,None]
  X=S[None,:,0]*(1-v)+S[None,:,2]*v;Y=S[None,:,1]*(1-v)+S[None,:,3]*v
  rgb=samp(X,Y);w=np.hypot(S[:,2]-S[:,0],S[:,3]-S[:,1])
  d=np.minimum(v,1-v)*w[None,:];a=np.clip((d-.6)/2.2,0,1)
  u=np.linspace(0,1,U)*l
  a=a*np.clip((l-u)/3,0,1)[None]
  if k=='front': a=a*np.clip((u-6)/70,0,1)[None]
  strips[k]=np.dstack([rgb,a*255]).clip(0,255).astype('uint8')
  C,_=cr(P,400);c=(C[:,:2]+C[:,2:])/2;w=np.hypot(C[:,2]-C[:,0],C[:,3]-C[:,1])
  if k in EXT:
    e=np.array(EXT[k],float);p=c[0];d=(c[6]-c[0]);d/=np.hypot(*d);D=np.hypot(*(p-e))
    t=np.linspace(0,1,120,endpoint=False)[:,None]
    c1=e+(p-e)*.3;c2=p-d*D*.45
    q=(1-t)**3*e+3*(1-t)**2*t*c1+3*(1-t)*t*t*c2+t**3*p
    ql=np.hypot(*np.diff(np.vstack([q,p]),axis=0).T).sum()
    c=np.vstack([q,c]);w=np.r_[np.full(120,w[0]),w]
    n=int(U*ql/l);S0=strips[k].copy();z={'up':50,'low':14,'mid':6}[k];S0[:,:z]=S0[:,z:2*z][:,::-1];S1=np.concatenate([S0[:,:n][:,::-1],S0],1)
    S1[...,3]=np.maximum(S1[...,3],0);strips[k]=np.asarray(Image.fromarray(S1).resize((U,V),1));l+=ql
  sd=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))];u=np.linspace(0,sd[-1],49)
  c=np.stack([np.interp(u,sd,c[:,0]),np.interp(u,sd,c[:,1])],1);w=np.interp(u,sd,w)
  rig[k]=dict(length=round(l),spine=[[round(float(x)),round(float(y))] for x,y in c],width=[round(float(q),1) for q in w])
# head
m=Image.new('L',(1700*2,1400*2));d=ImageDraw.Draw(m)
t=np.linspace(np.pi,2*np.pi,90);top=[(848+298*np.cos(q),372+273*np.sin(q)) for q in t]
left=[(551,400),(556,450),(571,500),(592,550),(614,600),(650,645),(700,690),(718,740),(740,790)]
poly=top+[(1695-x,y) for x,y in left]+left[::-1]
d.polygon([(x*2,y*2) for x,y in poly],fill=255);m=np.asarray(m.resize((1700,1400),1).filter(ImageFilter.GaussianBlur(1.1))).astype(float)/255
yy,xx=np.mgrid[0:1400,0:1700]
m*=np.clip((775-yy)/95,0,1)
# cheeks: fade toward the shoulders
rgb=A.copy()
soc=[(1105,60),(1160,38),(1230,60),(1330,150),(1410,270),(1436,385),(1330,382),(1220,335),(1140,250),(1105,150)]
socp=[(x/2+50,y/2+400) for x,y in soc]
eyes=[]
for mir in (0,1):
  s=Image.new('L',(1700,1400));ImageDraw.Draw(s).polygon([((1695-x) if mir else x,y) for x,y in socp],fill=255)
  s=np.asarray(s.filter(ImageFilter.GaussianBlur(5))).astype(float)/255
  g=np.clip((A[...,1]-14)/110,0,1)*s
  eyes.append(np.dstack([A,g*255]))
  dark=np.array([9,4,58.]);rgb=rgb*(1-(g**.5)[...,None])+dark*(g**.5)[...,None]
H=np.dstack([rgb,m*255]).clip(0,255).astype('uint8')
hb=(540,90,1156,780);eb=(596,410,776,610);eb2=(1695-776,410,1695-596,610)
atlas=Image.new('RGBA',(1024,1024))
y=0;pos={}
for k in strips: atlas.paste(Image.fromarray(strips[k]),(2,y+2));pos[k]=(2,y+2,U,V);y+=V+4
h=Image.fromarray(H).crop(hb);h=h.resize((int(h.width*.9),int(h.height*.9)),1)
print(h.size,y)
atlas.paste(h,(2,y+2));pos['head']=(2,y+2,*h.size)
yy=2
for i,(e,b) in enumerate(zip(eyes,(eb,eb2))):
  E=Image.fromarray(e.clip(0,255).astype('uint8')).crop(b);atlas.paste(E,(700,yy));pos['eye'+'LR'[i]]=(700,yy,*E.size);yy+=210
atlas.save('atlas.png')
json.dump(dict(pos=pos,rig=rig,head=hb,eyes=[eb,eb2]),open('rig.json','w'))
bg=Image.new('RGBA',atlas.size,(245,243,255,255));bg.alpha_composite(atlas);bg.save('atlas_chk.png')
