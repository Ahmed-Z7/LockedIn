import json
from PIL import Image
D='/home/claude/lockedin-web/client/src/landing/'
Image.open('/tmp/li/rig/atlas.png').save(D+'octopus-parts.webp',quality=92)
r=json.load(open('/tmp/li/rig/rig.json'))
o={'head':{'box':r['head'],'at':r['pos']['head']},'eyes':[{'box':b,'at':r['pos'][k]} for b,k in zip(r['eyes'],('eyeL','eyeR'))],'arms':{}}
for k,a in r['rig'].items(): o['arms'][k]={'at':r['pos'][k],'length':a['length'],'spine':[v for p in a['spine'] for v in p],'width':a['width']}
t=json.dumps(o,separators=(',',':'))
for k in('"arms":','"mid":','"low":','"front":'): t=t.replace(k,'\n'+k)
open(D+'octopus-parts.json','w').write(t+'\n')
