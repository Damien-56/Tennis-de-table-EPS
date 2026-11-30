const test=require('node:test'),assert=require('node:assert/strict');
const {emptyDatabase,validateDatabase,parseBackup,makeBackup}=require('../model');
const {finalizeMeeting}=require('../meetings');
const catalog=require('../catalog.json');
const date='2026-11-30T12:00:00.000Z';
function data(){return {...emptyDatabase(),students:[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'},{id:'d',name:'D'}]};}
function draft(mode='Montante-descendante'){return {mode,weight:1,games:[],rows:['a','b','c','d'].map((id,i)=>({studentId:id,status:'valid',ids:[],start:1,end:Math.floor(i/2)+1,position:i%2+1,rank:i+1,pool:1,matches:4,opponents:3}))};}
test('versioned backup round trip and old schema v1 migration',()=>{
  const db=data(),backup=makeBackup(db);assert.deepEqual(parseBackup(backup,catalog),db);
  assert.deepEqual(parseBackup({schemaVersion:1,...db},catalog),db);
  assert.throws(()=>parseBackup({...backup,schemaVersion:3},catalog));
  assert.throws(()=>parseBackup({...backup,appId:'foreign'},catalog));
});
test('legacy metadata cannot override current backup identity or schema',()=>{
  const backup=makeBackup({...data(),schemaVersion:1,appId:'legacy-metadata'});
  assert.equal(backup.schemaVersion,2);assert.equal(backup.appId,'tennis-de-table-eps');
  assert.deepEqual(parseBackup(backup,catalog),data());
});
test('corrupted imports, duplicates, orphans, invalid ranks and coefficients are refused',()=>{
  const tests=[db=>db.students.push({...db.students[0]}),db=>db.events.push({id:'e',studentId:'ghost',acquisitionId:'TT-01',date}),
    db=>db.sessions.push({...finalizeMeeting(draft(),1,'s',date),weight:-1}),
    db=>{const s=finalizeMeeting(draft(),1,'s',date);s.rows[0].rank=0;db.sessions.push(s);},
    db=>db.events.push({id:'e',studentId:'a',acquisitionId:'TT-01',date:'oops'}),
    db=>db.sessions.push({...finalizeMeeting(draft(),1,'s',date),rows:[{studentId:'ghost',rank:1,status:'valid',ids:[]}]})];
  for(const mutate of tests){const db=data();mutate(db);assert.throws(()=>validateDatabase(db,catalog));}
});
test('Montante: sporting ranks derive from final tables and positions; input is immutable',()=>{
  const d=draft(),before=structuredClone(d),s=finalizeMeeting(d,1,'s',date);
  assert.deepEqual(s.rows.map(r=>r.rank),[1,2,3,4]);assert.deepEqual(d,before);
  d.rows[1].position=1;assert.deepEqual(finalizeMeeting(d,1,'s',date).rows.map(r=>r.rank),[1,1,3,4]);
  d.rows[0].end=0;assert.throws(()=>finalizeMeeting(d,1,'s',date));
});
test('Poules: all games required; tied wins and differences preserve ties',()=>{
  const d=draft('Poules');d.rows=d.rows.slice(0,3);
  assert.throws(()=>finalizeMeeting(d,1,'s',date));
  d.games=[{id:'1',a:'a',b:'b',x:11,y:9},{id:'2',a:'b',b:'c',x:11,y:9},{id:'3',a:'c',b:'a',x:11,y:9}];
  assert.deepEqual(finalizeMeeting(d,1,'s',date).rows.map(r=>r.rank),[1,1,1]);
  d.games.push({id:'4',a:'b',b:'a',x:11,y:8});assert.throws(()=>finalizeMeeting(d,1,'s',date));
});
test('ATP: explicit sporting rank, minimum counts, no double retention',()=>{
  const d=draft('ATP');d.rows[0].matches=3;
  const s=finalizeMeeting(d,1,'s',date);assert.equal(s.rows[0].status,'insufficient');assert.equal(s.rows[1].status,'valid');
  const db=data();db.sessions=[s];validateDatabase(db,catalog);
  assert.equal(s.rows[1].matches,4);assert.equal(s.rows[1].opponents,3);
  d.rows[1].rank=0;assert.throws(()=>finalizeMeeting(d,1,'s',date));
});
test('absent participants with recorded games block finalization',()=>{
  const d=draft('ATP');d.rows[0].status='absent';d.games=[{id:'1',a:'a',b:'b',x:11,y:9}];
  assert.throws(()=>finalizeMeeting(d,1,'s',date));
});
