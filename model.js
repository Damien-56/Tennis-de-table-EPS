'use strict';
const TT_VERSION = '0.2.5';
const TT_APP_ID = 'tennis-de-table-eps';
const TT_SCHEMA_VERSION = 2;
const TT_MODES = ['Montante-descendante', 'Poules', 'ATP'];
const TT_STATUSES = ['valid', 'absent', 'insufficient', 'dispensed'];
function emptyDatabase() { return { students: [], sessions: [], cycle: 1, events: [], draft: null }; }
function assert(condition, message) { if (!condition) throw new Error(message); }
function activeStudents(database) { return database.students.filter(student => student.active !== false); }
function setStudentActive(database, studentId, active) {
  assert(typeof active === 'boolean', 'État de l’élève invalide');
  const student = database.students.find(item => item.id === studentId);
  assert(student, 'Élève introuvable');
  if (!active) assert(!database.draft?.rows.some(row => row.studentId === studentId),
    'Terminer ou annuler le brouillon de rencontre avant de supprimer cet élève de la liste.');
  student.active = active;
}
function previewStudentList(text, students) {
  assert(typeof text === 'string' && text.length <= 200000, 'Liste trop volumineuse (200 000 caractères maximum)');
  const normalize = value => value.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const key = value => normalize(value).toLocaleLowerCase('fr-FR');
  const existing = new Map();
  for (const student of students) {
    const name = key(student.name), counts = existing.get(name) || { active: 0, removed: 0 };
    counts[student.active === false ? 'removed' : 'active']++;
    existing.set(name, counts);
  }
  const seen = new Map(), entries = [];
  for (const [index, line] of text.split(/\r\n|\r|\n/u).entries()) {
    const name = normalize(line);
    if (!name) continue;
    assert(name.length <= 200, `Ligne ${index + 1} : nom trop long (200 caractères maximum)`);
    assert(entries.length < 1000, 'Ajouter au maximum 1 000 élèves à la fois');
    const normalized = key(name), firstLine = seen.get(normalized);
    const matches = existing.get(normalized) || { active: 0, removed: 0 };
    entries.push({ name, line: index + 1, repeatedFrom: firstLine ?? null,
      existingActive: matches.active, existingRemoved: matches.removed,
      selected: firstLine === undefined && matches.active === 0 && matches.removed === 0 });
    if (firstLine === undefined) seen.set(normalized, index + 1);
  }
  assert(entries.length > 0, 'Coller au moins un nom, avec un élève par ligne.');
  return entries;
}
function uniqueIds(items, label) {
  const ids = new Set();
  for (const item of items) {
    assert(item && typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 200, `${label} : identifiant invalide`);
    assert(!ids.has(item.id), `${label} : identifiant en double`); ids.add(item.id);
  }
  return ids;
}
function validDate(value) { return typeof value === 'string' && Number.isFinite(Date.parse(value)); }
function poolOrder(rows) {
  return rows.filter(r => r.status === 'valid').sort((a,b) => a.pool-b.pool || a.poolRank-b.poolRank);
}

function checkPoolOrder(rows) {
  const ordered = poolOrder(rows);
  assert(ordered.length >= 2, 'Classer au moins deux élèves.');
  let previousPool = 0, previousRank = 0, count = 0;
  for (const row of ordered) {
    assert(Number.isSafeInteger(row.pool) && row.pool > 0 && Number.isSafeInteger(row.poolRank) && row.poolRank > 0,
      'Indiquer la poule et la place de chaque présent ou préciser son statut.');
    if (previousPool !== row.pool) {
      previousPool = row.pool;
      previousRank = 0;
      count = 0;
    }
    assert(row.poolRank === previousRank || row.poolRank === count + 1,
      'Poule ' + row.pool + ' : vérifier les places. Après deux premiers ex æquo vient la 3e place.');
    previousRank = row.poolRank;
    count++;
  }
  return ordered;
}

function parsePoolList(text, students) {
  const normalize = value => value.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/gu,' ');
  const names = students.map(s => ({id:s.id, name:normalize(s.name)}));
  const assignments = new Map();
  if (!text.trim()) return assignments;
  for (const [index,line] of text.trim().split(/\r?\n/u).filter(line => line.trim()).entries()) {
    for (const [place,entry] of line.split(/[,;]/u).entries()) {
      const key = normalize(entry);
      const matches = names.filter(s => s.name === key || s.name.split(' ').includes(key));
      assert(key && matches.length === 1, 'Poule ' + (index+1) + ' : « ' + entry.trim() +
        ' » introuvable ou ambigu. Vérifier le nom complet ou laisser la liste vide pour saisir les places.');
      const id = matches[0].id;
      assert(!assignments.has(id), 'Élève indiqué deux fois : ' + entry.trim());
      assignments.set(id,{pool:index+1,poolRank:place+1});
    }
  }
  return assignments;
}
function sharedMeetings(data){
  const found=new Map(),eventIds=new Map();
  for(const session of [...(data.sessions||[]),...(data.draft?[data.draft]:[])]){
    const pool=session.poolLog,manual=session.manual?.log;
    if(pool==null&&manual==null)continue;
    assert(!(pool!=null&&manual!=null),"Deux historiques pour une rencontre");
    const log=pool??manual;
    assert(Array.isArray(log)&&log.length>0&&log.length<=1000&&typeof session.id==="string","Historique de rencontre illisible");
    const entity=log[0]?.entityId;
    assert(typeof entity==="string"&&entity&&(!pool||entity===session.id),"Identité de rencontre incompatible");
    for(const e of log){
      assert(e?.schema==="eps.interop-envelope"&&e.version===1&&e.type==="event"&&e.resource==="individual-tournament"&&
        e.payload?.profile==="eps.table-tennis-meeting.v1"&&e.payload.eventId===entity&&e.entityId===entity&&
        ["tennis-de-table-eps","tournois-sport-individuel"].includes(e.sourceApp)&&e.source?.app===e.sourceApp&&e.target===undefined&&
        typeof e.eventId==="string"&&e.eventId&&Number.isSafeInteger(e.revision)&&e.revision>0&&e.baseRevision===e.revision-1,
        "Historique de rencontre incompatible");
      assert(!eventIds.has(e.eventId),"Opération de rencontre en double");
      eventIds.set(e.eventId,entity);
    }
    assert(!found.has(entity),"Rencontre déjà présente dans une autre séance");
    const links=session.manual?.links??{};
    if(session.mode==="ATP"){
      const players=Object.keys(log.at(-1)?.payload?.players??{}),members=session.rows.map(r=>r.studentId);
      assert(players.length===Object.keys(links).length&&players.every(id=>members.includes(links[id]))&&new Set(Object.values(links)).size===players.length,"Identités ATP non rapprochées.");
    }
    const record={session,log,links};
    if(log.at(-1)?.payload.status==='closed'||log.at(-1)?.payload.status==='deleted')assert(sharedSportDataMatches(record),'Rencontre terminale : scores et participants divergents.');
    found.set(entity,record);
  }
  return found;
}
function sharedSportDataMatches(record){
  const {session,log,links}=record,p=log.at(-1)?.payload;
  if(!p)return false;
  if(p.format==='montante-descendante')return session.rows.length===Object.keys(p.tables||{}).length&&session.rows.every(r=>{const t=p.tables[r.studentId];return t&&t.initial===r.start&&t.final===r.end&&t.position===(r.position||0)&&(!session.date||r.rank===p.results?.['r-'+r.studentId]?.rank)});
  if(p.format==='atp'&&!Object.entries(links).every(([remote,local])=>{
    const row=session.rows.find(r=>r.studentId===local),result=p.results?.['r-'+remote],standing=p.atp?.standings?.[remote];
    return row&&result&&standing&&row.rank===result.rank&&row.matches===result.matchCount&&row.opponents===Object.keys(standing.opponents||{}).length;
  }))return false;
  const local=id=>p.format==='atp'?links[id]:id;
  const games=session.games||[],matches=p.matches||{};
  return games.length===Object.keys(matches).length&&games.every(g=>{const m=matches[g.id];return !!m&&local(m.studentIds[0])===g.a&&local(m.studentIds[1])===g.b&&m.score[0]===g.x&&m.score[1]===g.y});
}
const sharedCanonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
function assertSharedHistory(previous,next,restore=false){
  const before=sharedMeetings(previous),after=sharedMeetings(next);
  for(const [entity,a] of before){
    const b=after.get(entity);
    assert(b&&b.session.id===a.session.id&&b.log.length>=a.log.length&&
      a.log.every((e,i)=>sharedCanonical(e)===sharedCanonical(b.log[i]))&&sharedCanonical(a.links)===sharedCanonical(b.links),
      "Historique partagé à conserver. Ne pas supprimer, renuméroter ou restaurer une version antérieure.");
    const wasTerminal=['closed','deleted'].includes(a.log.at(-1)?.payload.status);
    const nowTerminal=['closed','deleted'].includes(b.log.at(-1)?.payload.status);
    // A finalized evaluation may not change when only the shared lifecycle changes.
    if(a.session.date&&(wasTerminal||nowTerminal)){
      const local=s=>{const {poolLog,manual,...fields}=s;return fields};
      assert(sharedCanonical(local(a.session))===sharedCanonical(local(b.session)),
        "Historique partagé : les résultats, acquisitions et paramètres de la séance finalisée doivent rester identiques.");
    }
    if(restore&&a.log.length===b.log.length)
      assert(JSON.stringify(a.session.games)===JSON.stringify(b.session.games)&&JSON.stringify(a.session.rows)===JSON.stringify(b.session.rows),
        "Restauration divergente des scores ou évaluations d'une rencontre partagée. Rapprochement nécessaire.");
    if(restore&&a.log.length!==b.log.length)assert(sharedSportDataMatches(a)&&sharedSportDataMatches(b),'Correction locale non exportee : rapprochement necessaire.');
  }
}
function validateDatabase(value, catalog) {
  assert(value && typeof value === 'object', 'Données invalides');
  for (const field of ['students', 'sessions', 'events']) assert(Array.isArray(value[field]), `Liste ${field} manquante`);
  assert([1,2,3].includes(value.cycle), 'Cycle invalide');
  const students = uniqueIds(value.students, 'Élèves');
  uniqueIds(value.draft?.id !== undefined ? [...value.sessions, value.draft] : value.sessions, 'Séances'); uniqueIds(value.events, 'Validations');
  const acquisitions = new Set(catalog.map(c => c.id));
  for (const student of value.students) {
    assert(typeof student.name === 'string' && student.name.trim() && student.name.length <= 200, 'Nom invalide');
    assert(student.active === undefined || typeof student.active === 'boolean', 'État actif de l’élève invalide');
  }
  const pairs = new Set();
  for (const event of value.events) {
    assert(students.has(event.studentId) && acquisitions.has(event.acquisitionId), 'Validation orpheline');
    assert(validDate(event.date), 'Date de validation invalide');
    const pair = `${event.studentId}:${event.acquisitionId}`;
    assert(!pairs.has(pair), 'Acquisition validée deux fois'); pairs.add(pair);
  }
  function checkSession(session, draft = false) {
    assert(session && TT_MODES.includes(session.mode), 'Modalité invalide');
    assert(Number.isFinite(session.weight) && session.weight >= 1 && session.weight <= 2, 'Coefficient invalide');
    if (!draft) assert([1,2,3].includes(session.cycle) && validDate(session.date), 'Cycle ou date de séance invalide');
    assert(Array.isArray(session.rows), 'Résultats manquants');
    const seen = new Set();
    const active = session.rows.filter(r => r.status === 'valid' || r.status === 'insufficient');
    for (const row of session.rows) {
      assert(students.has(row.studentId) && !seen.has(row.studentId), 'Élève inconnu ou en double dans une séance'); seen.add(row.studentId);
      assert(TT_STATUSES.includes(row.status), 'Présence invalide');
      assert(Array.isArray(row.ids) && new Set(row.ids).size === row.ids.length && row.ids.every(id => acquisitions.has(id)), 'Capital de séance invalide');
      if (!draft && row.status === 'valid') assert(Number.isInteger(row.rank) && row.rank >= 1 && row.rank <= active.length, 'Rang invalide');
      for (const field of ['rank', 'matches', 'opponents', 'start', 'end', 'pool', 'position']) {
        if (row[field] !== undefined) assert(Number.isInteger(row[field]) && row[field] >= 0, `Valeur ${field} invalide`);
      }
      if (!draft && row.status === 'valid' && session.mode === 'ATP') {
        assert(row.matches >= 4 && row.opponents >= 3 && row.opponents <= Math.min(row.matches, active.length - 1), 'Bilan ATP insuffisant');
      }
    }
    if (session.poolEntry === 'ranking') {
      assert(session.mode === 'Poules' && Array.isArray(session.games) && !session.games.length, 'Classement de poules invalide');
      assert(/^\d{4}-\d{2}-\d{2}$/.test(session.playedOn) && validDate(session.playedOn), 'Date de tournoi invalide');
      if (session.replaces !== undefined) {
        const original = value.sessions.find(s => s.id === session.replaces);
        assert(draft && original?.poolEntry === 'ranking' && original.cycle === value.cycle, 'Correction de poules invalide');
      }
      if (!draft) {
        const ordered = checkPoolOrder(session.rows);
        for (const row of ordered) {
          const offset = ordered.findIndex(r => r.pool === row.pool);
          assert(row.rank === offset + row.poolRank, 'Classement général incohérent');
        }
      }
    }
    assert(Array.isArray(session.games || []), 'Matchs invalides');
    uniqueIds(session.games || [], 'Matchs');
    for (const game of session.games || []) {
      assert(seen.has(game.a) && seen.has(game.b) && game.a !== game.b, 'Joueurs du match invalides');
      assert(Number.isInteger(game.x) && Number.isInteger(game.y) && game.x >= 0 && game.y >= 0 && game.x !== game.y, 'Score invalide');
    }
  }
  value.sessions.forEach(s => checkSession(s));
  if (value.draft != null) checkSession(value.draft, true);
  sharedMeetings(value);
  const data = structuredClone(value);
  if (data.draft && data.draft.id === undefined) data.draft.id = crypto.randomUUID();
  return data;
}
function parseBackup(value, catalog) {
  assert(value && [1, TT_SCHEMA_VERSION].includes(value.schemaVersion), 'Version de sauvegarde non prise en charge');
  assert(!value.appId || value.appId === TT_APP_ID, 'Sauvegarde d’une autre application');
  return validateDatabase({ students: value.students, sessions: value.sessions, events: value.events, cycle: value.cycle, draft: value.draft ?? null }, catalog);
}
function makeBackup(database) {
  return { ...structuredClone(database), schemaVersion: TT_SCHEMA_VERSION, appId: TT_APP_ID, appVersion: TT_VERSION,
    exportId: crypto.randomUUID(), exportedAt: new Date().toISOString(), referenceVersion: 4,
    ruleVersion: 'V4-Protection-C' };
}
if (typeof module !== 'undefined') module.exports = { parsePoolList, checkPoolOrder, emptyDatabase, validateDatabase, parseBackup, makeBackup, activeStudents, setStudentActive, previewStudentList, assertSharedHistory, sharedMeetings, TT_VERSION, TT_APP_ID, TT_SCHEMA_VERSION };
