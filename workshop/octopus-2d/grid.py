from trace import *
from PIL import ImageDraw
def view(box,out,z=2,curves=True):
  o=im.crop(box).resize(((box[2]-box[0])*z,(box[3]-box[1])*z),3);d=ImageDraw.Draw(o)
  for x in range((box[0]//50+1)*50,box[2],50): d.line([((x-box[0])*z,0),((x-box[0])*z,o.height)],fill=(255,255,255) if x%100==0 else (90,140,150),width=1);d.text(((x-box[0])*z+2,2),str(x),fill='white')
  for y in range((box[1]//50+1)*50,box[3],50): d.line([(0,(y-box[1])*z),(o.width,(y-box[1])*z)],fill=(255,255,255) if y%100==0 else (90,140,150),width=1);d.text((2,(y-box[1])*z+2),str(y),fill='yellow')
  if curves:
   for k,p in L.items():
    S,l=cr(p,120);T=np.gradient(S[:,:2],axis=0);T/=np.hypot(*T.T)[:,None];N=np.stack([-T[:,1],T[:,0]],1)
    for sgn in(-1,0,1): d.line([tuple((q-np.array(box[:2]))*z) for q in S[:,:2]+sgn*N*S[:,2:]],fill={'up':'yellow','mid':'lime','low':'red','front':'cyan'}[k],width=2)
  o.save(out)
if __name__=='__main__':
  view((50,400,850,900),'g1.png',2,False);view((130,860,850,1290),'g2.png',2,False)
