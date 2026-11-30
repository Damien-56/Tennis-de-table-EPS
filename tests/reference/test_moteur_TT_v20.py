import numpy as np
from functools import lru_cache
# CT SE RE RG PL MO AD EF TA; points by acquisition within each family
weights=((2,2),(2,2,2,1,1,1,2,2,1,2),(2,2,2,2,1,1,2),(2,2,2,2,2,1,1,1,1,2),(2,2,2,1,1,2,2,2),(2,2,2,1,1,2),(3,1,1,1,1,1,2,2),(1,1,2,2,2),(2,1,2,3))
targets=((4,7,4,10,6,4,3,0,2),(4,11,8,13,10,7,7,2,3),(4,14,10,15,12,9,10,6,5))
assert sum(map(sum,weights))==100
@lru_cache(None)
def options(ws):
 s={0}
 for w in ws:s |= {x+w for x in s}
 return sorted(s)
def h(t,c,d,S,w):return min(w,w*min(1,t/S)+.15*w*d*min(1,2*c/S))
def envelope(acq,tar,w,rel,R,opp):
 S=sum(tar); n=sum(x>0 for x in tar); dp={(0,0):0.}
 for ws,g in zip(acq,tar):
  nxt={}
  for (t,c),d in dp.items():
   for x in options(ws):
    k=t+x,c+min(x,g); z=d+((min(1,x/g)**.7)/n if g else 0)
    nxt[k]=max(nxt.get(k,-1),z)
  dp=nxt
 def score(t,c,d):
  P=np.mean(1/(1+10**((opp-t)/50)))
  I=(R-P)/(1-P) if R>=P else (R-P)/P
  return h(t,c,d,S,w)+rel*(1+I)/2
 return max(score(t,c,d) for (t,c),d in dp.items())
if __name__=='__main__':
 rng=np.random.default_rng(2026)
 for tar,w,rel in zip(targets,(12,10,8),(5,6,7)):
  bad=0; count=0
  for _ in range(80):
   acq=tuple(tuple(x for x in ws if rng.random()<.45) for ws in weights)
   i=int(rng.integers(9)); more=list(acq); more[i]=tuple(sorted(more[i]+(1,))) # abstract extra unit, tests nesting
   opp=rng.integers(0,101,12); R=rng.random()
   a=envelope(acq,tar,w/2,rel,R,opp); b=envelope(tuple(more),tar,w/2,rel,R,opp); c=envelope(acq,tar,w/2,rel,min(1,R+.05),opp)
   bad+=int(b<a-1e-9)+int(c<a-1e-9);count+=2
  print(sum(tar),count,bad,flush=True)
  full=tuple(tuple(sorted(x)) for x in weights)
  print('maximum',envelope(full,tar,w/2,rel,1,np.full(12,100))+w/2+20-w-rel,flush=True)
