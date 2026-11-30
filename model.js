'use strict';
const TT_VERSION = '0.2.1';
const TT_APP_ID = 'tennis-de-table-eps';
const TT_SCHEMA_VERSION = 2;
const TT_MODES = ['Montante-descendante', 'Poules', 'ATP'];
const TT_STATUSES = ['valid', 'absent', 'insufficient', 'dispensed'];
function emptyDatabase() { return { students: [], sessions: [], cycle: 1, events: [], draft: null }; }
function assert(condition, message) { if (!condition) throw new Error(message); }
function uniqueIds(items, label) {
  const ids = new Set();
  for (const item of items) {
    assert(item && typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 200, `${label} : identifiant invalide`);
    assert(!ids.has(item.id), `${label} : identifiant en double`); ids.add(item.id);
  }
  return ids;
}
function validDate(value) { return typeof value === 'string' && Number.isFinite(Date.parse(value)); }
function validateDatabase(value, catalog) {
  assert(value && typeof value === 'object', 'Données invalides');
  for (const field of ['students', 'sessions', 'events']) assert(Array.isArray(value[field]), `Liste ${field} manquante`);
  assert([1,2,3].includes(value.cycle), 'Cycle invalide');
  const students = uniqueIds(value.students, 'Élèves');
  uniqueIds(value.sessions, 'Séances'); uniqueIds(value.events, 'Validations');
  const acquisitions = new Set(catalog.map(c => c.id));
  for (const student of value.students) assert(typeof student.name === 'string' && student.name.trim() && student.name.length <= 200, 'Nom invalide');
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
    assert(Array.isArray(session.games || []), 'Matchs invalides');
    uniqueIds(session.games || [], 'Matchs');
    for (const game of session.games || []) {
      assert(seen.has(game.a) && seen.has(game.b) && game.a !== game.b, 'Joueurs du match invalides');
      assert(Number.isInteger(game.x) && Number.isInteger(game.y) && game.x >= 0 && game.y >= 0 && game.x !== game.y, 'Score invalide');
    }
  }
  value.sessions.forEach(s => checkSession(s));
  if (value.draft != null) checkSession(value.draft, true);
  return structuredClone(value);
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
if (typeof module !== 'undefined') module.exports = { emptyDatabase, validateDatabase, parseBackup, makeBackup, TT_VERSION, TT_APP_ID, TT_SCHEMA_VERSION };
