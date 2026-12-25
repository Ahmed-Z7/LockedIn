import numpy as np, wave
R=48000; L=127.6; N=int(R*L)
rng=np.random.default_rng(4); out=np.zeros((N,2))
def put(sig,at,gain=1,pan=0):
    i=int(at*R); sig=sig[:max(0,N-i)]
    out[i:i+len(sig),0]+=sig*gain*(1-pan)**.5; out[i:i+len(sig),1]+=sig*gain*(1+pan)**.5
def T(d): return np.arange(int(d*R))/R
def env(t,a,r): return np.minimum(1,t/a)*np.minimum(1,np.maximum(0,(t[-1]-t)/r))
def lp(x,fc):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/R); return np.fft.irfft(X/(1+(f/fc)**4),len(x))
def bp(x,lo,hi):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/R); return np.fft.irfft(X*np.exp(-(np.maximum(0,lo-f)/lo*3)**2-(np.maximum(0,f-hi)/hi*3)**2),len(x))
def pad(notes,d,fc=900,a=.6,r=1):
    t=T(d); x=np.zeros_like(t)
    for n in notes:
        f=440*2**((n-69)/12)
        for det in(-.004,0,.005):
            for h in range(1,7): x+=np.sin(2*np.pi*f*(1+det)*h*t+h*det*900)/h**1.4
    return lp(x,fc)*env(t,a,r)/len(notes)/3
def bell(n,d=1.2):
    t=T(d); f=440*2**((n-69)/12); return (np.sin(2*np.pi*f*t)+.4*np.sin(4*np.pi*f*t)*np.exp(-6*t)+.15*np.sin(2*np.pi*f*5.4*t)*np.exp(-20*t))*np.exp(-4*t)*np.minimum(1,t/.004)
def kick(): 
    t=T(.4); return np.sin(2*np.pi*(46*t+22*(1-np.exp(-28*t))/4))*np.exp(-9*t)
def boom(d=1.6):
    t=T(d); return (np.sin(2*np.pi*(38*t+9*(1-np.exp(-8*t))))*np.exp(-2.6*t)+lp(rng.normal(size=len(t)),500)*np.exp(-9*t))
def noise(d,lo,hi): x=bp(rng.normal(size=int(d*R)),lo,hi); return x/np.abs(x).max()
def swish(d=.22): t=T(d); return noise(d,900,5000)*np.sin(np.pi*t/d)**2
def tick(): t=T(.04); return noise(.04,2500,9000)*np.exp(-120*t)
def hat(): t=T(.08); return noise(.08,6000,14000)*np.exp(-55*t)
def riser(d): 
    t=T(d); x=noise(d,1200,9000)*(t/d)**3; f=180*np.exp(np.log(6)*t/d); return x*.6+np.sin(2*np.pi*np.cumsum(f)/R)*(t/d)**2*.35
# 0-6 desk: calm, pencil, clock
put(pad([45,57,60,64],6.2,700),0,.42)
for i in range(6): put(tick(),i*.5+.2,.25)
for i in range(3): put(noise(.35,2500,6000)*np.sin(np.pi*T(.35)/.35)**2,.6+i*.8,.07,-.2)
for a in(3.4,3.75): t=T(.24); put(np.sign(np.sin(2*np.pi*150*t))*np.sin(2*np.pi*150*t)*env(t,.01,.05),a,.16,.3)
put(bell(83,.7),3.42,.3,.3); put(bell(88,.9),3.54,.3,.3)
put(riser(1.1),4.95,.5)
# 6-14 feed: swipes at the picture's own speed, beat that accelerates
put(boom(),6,.8)
dist=lambda t:(1.2*t+(t/8)**3*64/3)*2.2
last=0
for k in range(0,8*200):
    t=k/200; n=int(dist(t)*1.55/2)
    if n>last:
        last=n; put(swish(max(.09,.22-.015*t)),6+t,.22+.02*t,rng.uniform(-.6,.6))
        put(bell(int(rng.choice([76,79,81,84,88])),.25),6+t,.07+.008*t,rng.uniform(-.7,.7))
t=0
while t<7.8: put(kick(),6+t,.75); put(hat(),6+t+.5*(.52-.034*t),.2); t+=.52-.034*t
put(pad([33,45,52,58],8,500,.2,.05)*np.linspace(.4,1.3,int(8*R)),6,.7); put(riser(3),11,.75)
# 14-16.8 half past ten, same page: everything drops out but the wall clock
put(boom(2.4),14,.8); put(pad([33,45,48,52],2.9,420,.3,.5),14,.75)
for i in range(5): put(tick(),14.35+i*.5,.55,-.3)

clank=sum(np.sin(2*np.pi*f*T(.6))*np.exp(-d*T(.6)) for f,d in((1180,14),(1730,18),(2950,26),(420,20)))/4
def beat(a,b,step,k=.6,h=.15):
    while a<b-.05: put(kick(),a,k); put(hat(),a+step/2,h); a+=step
# 16.8-33 facts
F=(16.8,20.6,25,29.2,33)
for i,n in enumerate(([36,48,51,55],[32,44,51,56],[34,46,53,58],[31,43,50,55])): put(boom(2),F[i],.95); put(swish(.3),F[i]-.12,.35); put(pad(n,F[i+1]-F[i],650,.05,.3),F[i],.7)
beat(16.8,32.8,.575,.5,.13)
for i in range(22): put(tick(),20.9+1.75*i/22,.4)
for i in range(28): put(tick(),26.5+1.4*(i/28)**1.3,.35)
put(boom(1.5),22.8,.7); put(boom(1.5),27.9,.8)
# 33-38.4 dark
for a in(33.3,34.4,35.5): put(kick(),a,.7); put(kick(),a+.22,.42)
put(boom(2),35.75,.8); put(pad([38,45,50],2.7,700,.5,.4),35.4,.5); put(bell(62,1.8),35.4,.3)
# 38.4-45.6 octopus and lock
put(pad([38,50,57,62],3.2,900,1.5,.6),38.4,.8); put(riser(2.6),39.2,.3); put(boom(2.2),41.6,.6)
put(pad([41,53,60,65],3.4,1400,.3,.5),42,.85); put(clank,42.4,1); put(tick(),42.36,1); put(boom(2),42.45,1.05)
for i,n in enumerate((74,77,81,86)): put(bell(n),42.65+i*.1,.18,-.3+i*.2)
# 45.6-59 the session starts
put(tick(),46.95,.9); put(swish(.6),47,.6); put(riser(2.2),47.2,.35); put(boom(2.4),49.3,.9); put(pad([33,45,52,57],6,900,1,.8),47,.8)
beat(49.5,52.4,.5,.5,.1); put(boom(2),52.5,.9); put(pad([38,50,57,62],4.2,1500,.1,.6),52.5,.85)
for i,n in enumerate((69,74,78,81)): put(bell(n),52.6+i*.1,.2,-.3+i*.2)
put(clank,56.5,.9); put(boom(1.5),56.5,.7); put(pad([38,50,57],3,600,.2,.4),56.4,.5)
# 59-66.4 he tries to leave: the app's own alarm, softened
put(boom(1.6),59.8,1)
for i in range(11):
    t=T(.15); put(lp(np.sign(np.sin(2*np.pi*800*t)),3500)*env(t,.005,.02),59.85+i*.3,.11)
put(pad([31,43,46,49],3.6,800,.05,.2),59.8,.75); put(tick(),63.3,.9); put(swish(.5),63.35,.6); put(clank,63.7,.9)
put(pad([38,50,57,62],2.7,1000,.1,.5),63.7,.7)
# 66.4-71.2 the turn
put(pad([43,55,59,62],2.4,1300,.4,.3),66.4,.8); put(pad([45,57,61,64],2.4,1700,.2,.2),68.8,.85); put(riser(1.6),69.6,.35)
# 71.2-110.6 one beat for each thing he may want
S=[71.2,76,81,86,91.8,99.6,105.2,110.6]
ch=[[50,57,62,66],[47,54,59,62],[43,55,59,62],[45,57,61,64],[50,57,62,66],[43,55,59,64],[45,57,61,64]]
st=.48
beat(71.2,110.5,st,.6,.16)
for i in range(7):
    a,b=S[i],S[i+1]; put(boom(1.2),a,.45); put(pad(ch[i],b-a+.1,2000,.04,.25),a,.58); put(swish(.25),a+.05,.3,-.3)
    put(bell(74+[0,2,4,0,2,4,7][i]),a+.9,.3); put(bell(81+[0,2,4,0,2,4,7][i],.8),a+1.02,.15,.3)
b=71.2;k=0
while b<110.4:
    i=max(j for j in range(7) if S[j]<=b+1e-6); put(bell(ch[i][k%4]+24,.4),b,.075,.5*(-1)**k); b+=st/2;k+=1
# quiz answers, played at the speed the screen shows
for i in range(5): put(bell(86,.5),81+(.5+.4-.3+i*1.3)/1.7,.16,.2)
# 110.6-115.6 four windows join
for i in range(4): put(boom(.9),110.6+i*.55,.6); put(bell([69,74,78,81][i]),110.6+i*.55,.3,-.4+i*.27)
put(pad([38,50,57,62],2.7,1200,.1,.2),110.6,.6); put(riser(1.6),111.7,.35); put(boom(2),113.3,.9); put(pad([43,55,59,62,66],2.4,1800,.05,.3),113.3,.85)
# 115.6-121.4 first all in one, then no excuses
put(boom(2.2),115.6,.8); put(pad([38,50,57,62,66],4.3,1600,.1,.15),115.6,.85); beat(115.6,119.6,st,.5,.14)
put(boom(2),119.9,1.1)
# 121.4-127.6 end
put(pad([45,52,57,61],1.9,1100,.2,.1),121.4,.7); put(clank,123.2,1); put(boom(2.4),123.25,1); put(pad([38,50,57,62,66],4.2,1600,.05,2),123.25,.9)
for i,n in enumerate((69,74,78,81)): put(bell(n,2),123.5+i*.2,.2,-.3+i*.2)
# room
ir=rng.normal(size=(int(1.6*R),2))*np.exp(-3.6*T(1.6))[:,None]
size=N+len(ir)
for ch_ in(0,1):
    wet=np.fft.irfft(np.fft.rfft(lp(out[:,ch_],4000),size)*np.fft.rfft(ir[:,ch_],size),size)[:N]
    out[:,ch_]+=wet*.012

out=np.tanh(out/np.percentile(np.abs(out),99.7)*.85)*.86
out[-int(.5*R):]*=np.linspace(1,0,int(.5*R))[:,None]
w=wave.open('/root/work/sound.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((out*32767).astype('<i2').tobytes()); w.close()
print([round(float(np.sqrt((out[i*R:(i+4)*R]**2).mean())),3) for i in range(0,124,4)])
