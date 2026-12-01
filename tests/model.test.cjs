const test=require('node:test'),assert=require('node:assert/strict');
const {emptyDatabase,validateDatabase,parseBackup,makeBackup,activeStudents,setStudentActive,previewStudentList}=require('../model');
const {finalizeMeeting,meetingFieldIssues}=require('../meetings');
const {evaluateStudent,acquiredIds}=require('../engine');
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
test('pasted lists preserve full compound names and accents while warning about repeated or known names',()=>{
  const students=[{id:'old',name:'FICTIF COMPOSÉ Élève 01'},{id:'retired',name:'FICTIF Élève retiré',active:false}];
  const rows=previewStudentList('\n FICTIF\tCOMPOSE\u0301  Élève 01 \r\nFICTIF Élève 02\rFICTIF Élève 02\nFICTIF Élève retiré\n',students);
  assert.equal(rows.length,4);assert.equal(rows[0].name,'FICTIF COMPOSÉ Élève 01');assert.equal(rows[0].line,2);
  assert.deepEqual(rows.map(row=>row.selected),[false,true,false,false]);
  assert.equal(rows[0].existingActive,1);assert.equal(rows[2].repeatedFrom,3);assert.equal(rows[3].existingRemoved,1);
  assert.equal(previewStudentList('fictif composé élève 01',students)[0].selected,false);
});
test('24 pasted rows propose 23 distinct pupils; names never merge identities or acquisitions',()=>{
  const lines=Array.from({length:23},(_,i)=>`FICTIF COMPOSÉ Élève ${String(i+1).padStart(2,'0')}`);lines.splice(18,0,lines[17]);
  const rows=previewStudentList(lines.join('\n'),[]);assert.equal(rows.length,24);assert.equal(rows.filter(row=>row.selected).length,23);
  const db=data();db.students[1].name=db.students[0].name;db.events.push({id:'e',studentId:'a',acquisitionId:'TT-01',date});
  validateDatabase(db,catalog);assert.deepEqual(acquiredIds(db,'a'),['TT-01']);assert.deepEqual(acquiredIds(db,'b'),[]);
});
test('list input limits reject invalid text before creating pupils',()=>{
  for(const input of ['', ' \n\t ', null, 'x'.repeat(201), 'x'.repeat(200001), Array(1001).fill('Fictif').join('\n')])assert.throws(()=>previewStudentList(input,[]));
  assert.equal(previewStudentList(Array(1000).fill('Fictif').join('\n'),[]).length,1000);
});
test('retirement preserves historical comparisons, acquisitions, identities and versioned backup',()=>{
  const db=data();db.events=[{id:'e',studentId:'a',acquisitionId:'TT-01',date}];
  const d=draft();d.rows[0].ids=['TT-01'];db.sessions=[finalizeMeeting(d,1,'s',date)];
  const before=structuredClone(db),grades=db.students.map(student=>evaluateStudent(db,catalog,student.id));
  setStudentActive(db,'a',false);assert.equal(activeStudents(db).length,3);
  assert.deepEqual(db.events,before.events);assert.deepEqual(db.sessions,before.sessions);
  assert.deepEqual(db.students.map(student=>evaluateStudent(db,catalog,student.id)),grades);
  assert.deepEqual(parseBackup(makeBackup(db),catalog),db);
  setStudentActive(db,'a',true);assert.equal(activeStudents(db).length,4);assert.equal(db.students[0].id,'a');assert.deepEqual(acquiredIds(db,'a'),['TT-01']);
});
test('retiring a draft participant is refused and optional active state accepts legacy snapshots',()=>{
  const db=data();db.draft=draft();const before=structuredClone(db);
  assert.throws(()=>setStudentActive(db,'a',false),/brouillon/);assert.deepEqual(db,before);
  assert.throws(()=>setStudentActive(db,'ghost',false));assert.throws(()=>setStudentActive(db,'a','false'));
  assert.equal(activeStudents(parseBackup({schemaVersion:1,...db},catalog)).length,4);
  db.draft=null;db.students[0].active='false';assert.throws(()=>validateDatabase(db,catalog));
});
test('Montante reports the precise missing table or position and ignores non-participants',()=>{
  const d=draft();assert.deepEqual(meetingFieldIssues(d),[]);
  d.rows[0].end=0;d.rows[0].position=3;d.rows[1].status='absent';d.rows[1].end=0;
  assert.deepEqual(meetingFieldIssues(d).map(issue=>[issue.row,issue.field]),[[0,'end'],[0,'position']]);
  d.rows[0].end=1;d.rows[0].position=1;assert.deepEqual(meetingFieldIssues(d),[]);finalizeMeeting(d,1,'s',date);
  assert.deepEqual(meetingFieldIssues(null),[]);assert.deepEqual(meetingFieldIssues(draft('ATP')),[]);
});
test('optional Montante positions keep every pupil of an incompletely ordered table tied',()=>{
  const d=draft();d.rows[0].position=0;
  assert.deepEqual(meetingFieldIssues(d),[]);assert.deepEqual(finalizeMeeting(d,1,'s',date).rows.map(row=>row.rank),[1,1,3,4]);
  for(const row of d.rows)row.position=0;
  assert.deepEqual(finalizeMeeting(d,1,'s',date).rows.map(row=>row.rank),[1,1,3,3]);
  for(const row of d.rows)delete row.position;
  assert.deepEqual(finalizeMeeting(d,1,'s',date).rows.map(row=>row.rank),[1,1,3,3]);
  const db=data();db.sessions=[finalizeMeeting(d,1,'s',date)];validateDatabase(db,catalog);
});

test('0.2.3 draft migration preserves an ATP summary and existing session identities', () => {
  const legacy = data();
  legacy.draft = draft('ATP');
  legacy.sessions = [finalizeMeeting(draft(), 1, 'historique', date)];
  for (const schemaVersion of [1, 2]) {
    const restored = parseBackup({ ...legacy, schemaVersion }, catalog);
    const { id, ...fields } = restored.draft;
    assert.ok(id);
    assert.deepEqual(fields, legacy.draft);
    assert.deepEqual(restored.sessions, legacy.sessions);
    assert.deepEqual(parseBackup(makeBackup(restored), catalog), restored);
    const session = finalizeMeeting(restored.draft, 1, 'autre', date);
    assert.equal(session.id, id);
    assert.deepEqual(session.games, []);
    assert.deepEqual(session.rows, legacy.draft.rows);
  }
  assert.equal(legacy.draft.id, undefined);
});
test('a draft cannot reuse a finalized identity during restore', () => {
  const db = data();
  db.sessions = [finalizeMeeting(draft(), 1, 'ancienne', date)];
  db.draft = { ...draft(), id: 'ancienne' };
  assert.throws(() => parseBackup(makeBackup(db), catalog), /double/);
});
