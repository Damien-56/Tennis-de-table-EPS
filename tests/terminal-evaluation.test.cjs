const {test}=require('node:test'),assert=require('node:assert/strict');
const {emptyDatabase,validateDatabase,assertSharedHistory}=require('../model');
const {finalizeMeeting}=require('../meetings'),catalog=require('../catalog.json');
test('Clôture et retrait ATP/MD ne peuvent modifier l’évaluation locale finalisée',async()=>{
 const io=await import('../meeting-file.js'),tt='tennis-de-table-eps',ti='tournois-sport-individuel',date='2026-12-30T12:00:00.000Z';
 const students=Array.from({length:6},(_,i)=>({id:'student-'+i,name:'LAB '+i}));
 for(const mode of ['ATP','Montante-descendante']){
  const id='rencontre-'+mode,rows=students.map((s,i)=>({studentId:s.id,status:'valid',start:1+Math.floor(i/2),end:1+Math.floor(i/2),position:i%2+1,ids:i===0?['TT-01']:[]}));
  let p,games=[],links={};
  if(mode==='ATP'){
   const matches=students.flatMap((a,i)=>students.slice(i+1).map((b,j)=>({id:'match-'+i+'-'+j,playerAId:a.id,playerBId:b.id,scoreA:11,scoreB:6,playedAt:date})));
   p=io.atp({id,pointsWin:3,pointsLoss:1,maxRankDiff:5,matches},students);games=matches.map(m=>({id:m.id,a:m.playerAId,b:m.playerBId,x:m.scoreA,y:m.scoreB}));
   links=Object.fromEntries(students.map(s=>[s.id,s.id]));for(const row of rows){row.rank=p.results['r-'+row.studentId].rank;row.matches=p.results['r-'+row.studentId].matchCount;row.opponents=Object.keys(p.atp.standings[row.studentId].opponents).length}
  }else p=io.tables(id,rows);
  const log=io.appendMeeting([],p,mode==='ATP'?ti:tt),s=finalizeMeeting({id,mode,weight:1.5,games,rows,manual:{log,links}},1,id,date);
  const a={...emptyDatabase(),students,sessions:[s]},b=structuredClone(a);b.sessions[0].manual.log=io.markMeeting(log,'closed',tt);
  assert.doesNotThrow(()=>validateDatabase(b,catalog));assert.doesNotThrow(()=>assertSharedHistory(a,b,true));
  for(const field of ['rank','ids','weight','date']){
   const bad=structuredClone(b),session=bad.sessions[0];
   if(field==='rank')session.rows[0].rank=2;else if(field==='ids')session.rows[0].ids=[];else if(field==='weight')session.weight=2;else session.date='2026-12-31T12:00:00.000Z';
   assert.throws(()=>assertSharedHistory(a,bad,true),/terminal|Historique partagé/);
  }
  const gone=structuredClone(b);gone.sessions[0].manual.log=io.markMeeting(b.sessions[0].manual.log,'deleted',ti);assert.doesNotThrow(()=>assertSharedHistory(b,gone));
  const altered=structuredClone(gone);altered.sessions[0].rows[0].ids=[];assert.throws(()=>assertSharedHistory(b,altered),/Historique partagé/);
  const rank=structuredClone(gone);rank.sessions[0].rows[0].rank=2;assert.throws(()=>validateDatabase(rank,catalog),/terminale/);
 }
});
