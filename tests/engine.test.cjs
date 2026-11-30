const test=require('node:test'),assert=require('node:assert/strict');
const {calc,evaluateStudent,FAMILIES,TARGETS,MARKS}=require('../engine');
const catalog=require('../catalog.json');
const all=catalog.map(x=>x.id);
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} ≠ ${b}`);

test('original Python V20 parity: 18 cases over all cycles and rank fractions',()=>{
  for(const f of require('./fixtures/engine-python-v20.json')){
    const r=calc(f.ids,catalog,f.cycle,f.opponents,f.rankFraction);approx(r.final,f.final);approx(r.session,f.session);
  }
});

test('V4: 60 distinct acquisitions, 100 points, expected family distribution',()=>{
  assert.equal(catalog.length,60);assert.equal(new Set(all).size,60);
  assert.equal(catalog.reduce((s,x)=>s+x.points,0),100);
  assert.deepEqual(FAMILIES.map(f=>catalog.filter(x=>x.famille===f).reduce((s,x)=>s+x.points,0)),[4,16,12,16,14,10,12,8,8]);
});
for(let cycle=1;cycle<=3;cycle++){
  test(`cycle ${cycle}: exact maximum 20 and zero floor`,()=>{
    const r=calc(all,catalog,cycle,[100,50,0],1);approx(r.final+r.session,20);
    const z=calc([],catalog,cycle,[0,50,100],0);approx(z.final+z.session,0);
  });
  test(`cycle ${cycle}: no opponent, no automatic session mark`,()=>{
    assert.equal(calc(all,catalog,cycle).session,null);
  });
  test(`cycle ${cycle}: protection C agrees with exhaustive actual subsets`,()=>{
    // Independent exhaustive oracle: each subset contains real V4 acquisitions.
    const ids=['TT-01','TT-03','TT-07','TT-12','TT-21','TT-36','TT-42','TT-55'];
    const items=catalog.filter(c=>ids.includes(c.id));
    const targets=TARGETS[cycle-1],S=targets.reduce((s,x)=>s+x),N=targets.filter(Boolean).length;
    const [W,A,L]=MARKS[cycle-1],op=[3,21,65,100],R=.4;
    let maximum=-Infinity;
    for(let mask=0;mask<2**items.length;mask++){
      const chosen=items.filter((_,i)=>mask&(2**i));
      const values=FAMILIES.map(f=>chosen.filter(c=>c.famille===f).reduce((s,c)=>s+c.points,0));
      const T=values.reduce((s,x)=>s+x,0),C=values.reduce((s,x,i)=>s+Math.min(x,targets[i]),0);
      const D=values.reduce((s,x,i)=>s+(targets[i]?Math.min(1,x/targets[i])**.7:0),0)/N;
      const H=Math.min(W/2,W/2*Math.min(1,T/S)+.15*W/2*D*Math.min(1,2*C/S));
      const P=op.reduce((s,t)=>s+1/(1+10**((t-T)/50)),0)/op.length;
      const I=R>=P?(R-P)/(1-P):(R-P)/P;
      maximum=Math.max(maximum,H+L*(1+I)/2);
    }
    const Q=Math.max(-1,Math.min(1,(op.reduce((s,t)=>s+t)/op.length-S)/S));
    const absolute=A*(R+.5*Q*R*(1-R));
    approx(calc(ids,catalog,cycle,op,R).session,maximum+absolute);
  });
  test(`cycle ${cycle}: bounded and monotonic under actual acquisition and sporting improvement`,()=>{
    let seed=100+cycle;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
    for(let sample=0;sample<30;sample++){
      const ids=all.filter(()=>rand()<.2),more=all.find(id=>!ids.includes(id)),op=Array.from({length:8},()=>Math.floor(rand()*101)),R=rand();
      const r=calc(ids,catalog,cycle,op,R),r2=calc([...ids,more],catalog,cycle,op,R),r3=calc(ids,catalog,cycle,op,Math.min(1,R+.1));
      assert.ok(r.final+r.session>=0&&r.final+r.session<=20+1e-9);
      assert.ok(r2.final+r2.session>=r.final+r.session-1e-9);
      assert.ok(r3.session>=r.session-1e-9);
    }
  });
}
test('duplicate acquisition does not increase capital; invalid inputs are rejected',()=>{
  assert.deepEqual(calc(['TT-01','TT-01'],catalog,1),calc(['TT-01'],catalog,1));
  assert.throws(()=>calc(['UNKNOWN'],catalog,1));assert.throws(()=>calc([],catalog,4));
  assert.throws(()=>calc([],catalog,1,[NaN],.5));assert.throws(()=>calc([],catalog,1,[50],-1));
});
function fixture(){return {cycle:1,students:[{id:'a',name:'A'},{id:'b',name:'B'}],events:[],sessions:[]};}
function session(id,weight,status='valid',rank=1){return {id,cycle:1,weight,mode:'Montante-descendante',rows:[{studentId:'a',status,rank,ids:[]},{studentId:'b',status:'valid',rank:2,ids:[]}]};}
test('no sessions and all sporting ties are non calculable',()=>{
  const db=fixture();assert.equal(evaluateStudent(db,catalog,'a').grade,null);
  db.sessions=[session('s',1,'valid',2)];assert.equal(evaluateStudent(db,catalog,'a').grade,null);
});
test('absence, dispensation, insufficient result and other cycles are neutral',()=>{
  const db=fixture();db.sessions=['absent','dispensed','insufficient'].map((s,i)=>session('s'+i,1,s));
  db.sessions.push({...session('other',1),cycle:2});assert.equal(evaluateStudent(db,catalog,'a').grade,null);
});
test('weighted sessions use immutable acquisition snapshots and no intermediate rounding',()=>{
  const db=fixture();db.events=[{studentId:'a',acquisitionId:'TT-01'}];
  db.sessions=[session('s1',1),session('s2',2,'valid',3)];
  const result=evaluateStudent(db,catalog,'a');
  const final=calc(['TT-01'],catalog,1).final;
  approx(result.grade,final+(calc([],catalog,1,[0],1).session+2*calc([],catalog,1,[0],0).session)/3);
  assert.equal(result.denominator,3);assert.equal(result.complete,false);
});
