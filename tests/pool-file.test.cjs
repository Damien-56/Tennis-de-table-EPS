const assert=require('node:assert/strict')
const {test}=require('node:test')


test('Poule complète, correction, rejeu et révisions incompatibles',async()=>{
 const {fromDraft,incoming,revised}=await import('../pool-file.js')
 const id=()=>crypto.randomUUID()
 const rows=Array.from({length:7},()=>({studentId:id(),status:'valid',pool:1}))
 const games=rows.flatMap((a,i)=>rows.slice(i+1).map(b=>({id:id(),a:a.studentId,b:b.studentId,x:11,y:4})))
 const draft={id:id(),mode:'Poules',rows,games}
 const first=fromDraft(draft)
 const edits=structuredClone(games)
 edits[0].y=9
 const next=revised(first,edits)
 assert.deepEqual(next[0],first[0])
 assert.equal(next.length,2)
 assert.deepEqual(incoming(JSON.stringify(next),first),next)
 assert.equal(incoming(JSON.stringify(first),next),null)
 assert.equal(incoming(JSON.stringify(next),next),null)
 const stale=structuredClone(next)
 stale[1].eventId=id()
 assert.throws(()=>incoming(JSON.stringify(stale),next))
 assert.throws(()=>incoming(JSON.stringify(next.slice(1))))
 const invalid=structuredClone(next)
 Object.values(invalid[1].payload.results)[0].rank=99
 assert.throws(()=>incoming(JSON.stringify(invalid)))
 assert.throws(()=>fromDraft({...draft,games:games.slice(1)}))
 assert.throws(()=>revised(first,[...edits.slice(1),edits[1]]))
 assert.throws(()=>revised(first,edits.map(m=>({...m,b:m.a}))))
 assert.equal(Object.keys(next[1].payload.matches).length,21)
})

test('un brouillon partagé ne peut perdre son historique en restauration ou annulation',async()=>{
 const {assertSharedHistory}=require('../model.js'),{fromDraft,revised}=await import('../pool-file.js');
 const rows=Array.from({length:3},()=>({studentId:crypto.randomUUID(),status:'valid',pool:1,ids:[]}));
 const games=rows.flatMap((a,i)=>rows.slice(i+1).map(b=>({id:crypto.randomUUID(),a:a.studentId,b:b.studentId,x:11,y:4})));
 const draft={id:crypto.randomUUID(),mode:'Poules',weight:1,rows,games};
 const first=fromDraft(draft);draft.poolLog=first;
 const before={students:rows.map((r,i)=>({id:r.studentId,name:'LAB '+i})),events:[],sessions:[],cycle:1,draft};
 assert.throws(()=>assertSharedHistory(before,{...before,draft:null}),/Historique partagé/);
 const erased=structuredClone(before);delete erased.draft.poolLog;assert.throws(()=>assertSharedHistory(before,erased,true),/Historique partagé/);
 const changed=structuredClone(before);changed.draft.games[0].y=5;assert.throws(()=>assertSharedHistory(before,changed,true),/Restauration divergente/);
 changed.draft.poolLog=revised(first,changed.draft.games,'tennis-de-table-eps');assert.doesNotThrow(()=>assertSharedHistory(before,changed));
 const closed={...changed,sessions:[{...changed.draft,cycle:1,date:'2026-12-01T10:00:00Z'}],draft:null};assert.doesNotThrow(()=>assertSharedHistory(changed,closed));
 const duplicate={...changed,sessions:[{...changed.draft,id:'different',cycle:1,date:'2026-12-01T10:00:00Z'}]};assert.throws(()=>assertSharedHistory(changed,duplicate));
});

test('Trois poules 6, 7 et 8: 64 matchs, classements et corrections stables',async()=>{
 const {fromDraft,incoming,revised}=await import('../pool-file.js')
 const id=()=>crypto.randomUUID()
 const groups=[6,7,8].map((n,i)=>Array.from({length:n},()=>({studentId:id(),status:'valid',pool:i+1})))
 const rows=groups.flat(),games=groups.flatMap(group=>group.flatMap((a,i)=>group.slice(i+1).map(b=>({id:id(),a:a.studentId,b:b.studentId,x:11,y:4}))))
 const draft={id:id(),mode:'Poules',rows,games}
 const first=fromDraft(draft)
 const p=first[0].payload
 assert.equal(games.length,64)
 assert.deepEqual(Object.values(p.pools).map(x=>x.order.length),[6,7,8])
 const results=Object.values(p.results)
 let offset=0
 for(const group of groups){const rs=results.filter(r=>group.some(s=>s.studentId===r.studentId));assert.equal(rs.length,group.length);assert(rs.every(r=>r.matchCount===group.length-1));assert.deepEqual(rs.map(r=>r.rank).sort((a,b)=>a-b),group.map((_,i)=>offset+i+1));offset+=group.length}
 const changed=structuredClone(games);changed[16].y=8
 const next=revised(first,changed,'tournois-sport-individuel')
 assert.deepEqual(next[0],first[0]);assert.equal(next.length,2)
 assert.equal(incoming(JSON.stringify(first),next),null)
 assert.deepEqual(incoming(JSON.stringify(next),first),next)
 assert.throws(()=>fromDraft({...draft,games:games.slice(1)}))
 assert.throws(()=>fromDraft({...draft,games:[...games,{id:id(),a:groups[0][0].studentId,b:groups[1][0].studentId,x:11,y:2}]}))
 const moved=structuredClone(draft);moved.poolLog=first;moved.rows[0].pool=2;assert.throws(()=>fromDraft(moved))
 const forged=structuredClone(next);forged[1].payload.pools.p2.order[0]=forged[1].payload.pools.p1.order[0];assert.throws(()=>incoming(JSON.stringify(forged)))
})
