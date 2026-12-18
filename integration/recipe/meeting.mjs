// Adapter for the isolated EPS Suite contract tests. No network or PWA storage.
import { randomUUID } from 'node:crypto';

const APP = 'tennis-de-table-eps';
const modes = {atp:'ATP', poules:'Poules', 'montante-descendante':'Montante-descendante'};

function requireMeeting(api, head) {
  const validation = api.validateEnvelope(head);
  if (!validation.ok || head.resource !== 'individual-tournament' ||
      head.payload.profile !== api.TT_PROFILE || head.payload.status === 'deleted') {
    throw new Error('Une révision sportive active acceptée par le journal est nécessaire.');
  }
}

// The journal retains the entire envelope. This view never creates an assessment.
export function readSport(api, head) {
  requireMeeting(api, head);
  const p = head.payload;
  return structuredClone({
    id: head.entityId, mode: modes[p.format], coverage: p.coverage, status: p.status,
    context: p.context, players: Object.keys(p.players),
    games: Object.entries(p.matches).map(([id, match]) => ({id, details:match})),
    results: Object.entries(p.results).map(([id, result]) => ({id, details:result})),
    tables: p.tables
  });
}

// Change only the selected field; derive both parent and revision from the accepted head.
export function correctSport(api, head, edit, authorId, appVersion) {
  requireMeeting(api, head);
  if (typeof authorId !== 'string' || !authorId.trim()) throw new Error('Auteur requis.');
  let patch;
  if (edit.field === 'rank' && Object.hasOwn(head.payload.results, edit.id) &&
      Number.isSafeInteger(edit.value) && edit.value > 0) {
    patch = {results:{[edit.id]:{rank:edit.value}}};
  } else if (edit.field === 'score' && Object.hasOwn(head.payload.matches, edit.id) &&
      Array.isArray(edit.value) && edit.value.length === 2 &&
      edit.value.every(n => Number.isSafeInteger(n) && n >= 0)) {
    patch = {matches:{[edit.id]:{score:[...edit.value]}}};
  } else {
    throw new Error('Champ, identifiant ou valeur de correction invalide.');
  }
  const operation = structuredClone(head);
  operation.eventId = randomUUID();
  if (Object.hasOwn(operation,'id')) operation.id = operation.eventId;
  operation.source = {app:APP, version:appVersion};
  operation.sourceApp = APP;
  operation.createdAt = new Date().toISOString();
  operation.baseRevision = head.revision;
  operation.revision = head.revision + 1;
  operation.action = 'upsert';
  operation.payload = api.overlay(head.payload, {...patch, authorId, parentOperation:head.eventId});
  delete operation.payload.resolves;
  const validation = api.validateEnvelope(operation);
  if (!validation.ok) throw new Error(validation.errors.join(', '));
  return operation;
}
