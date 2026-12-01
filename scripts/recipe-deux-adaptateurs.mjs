// Cross-project recipe only. All three source trees remain independent at runtime.
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { correctSport, readSport } from '../integration/recipe/meeting.mjs';

const [centralPath, tournoisPath] = process.argv.slice(2);
if (!centralPath || !tournoisPath) throw Error('Arguments : dossiers Communication EPS et Tournois EPS.');
const file = (root, path) => pathToFileURL(resolve(root,path));
const central = await import(file(centralPath,'src/interop/index.ts'));
const source = file(tournoisPath,'src/').href + '/';
const hooks = registerHooks({resolve(specifier, context, next) {
  if (context.parentURL?.startsWith(source) && specifier.startsWith('.') && !specifier.endsWith('.ts')) {
    return next(specifier+'.ts',context);
  }
  return next(specifier,context);
}});
const tour = await import(file(tournoisPath,'src/integration/tableTennisRecipe.ts'));
hooks.deregister();
function check(label,success,detail='') {
  console.log(success?'OK':'ÉCHEC',label,detail);
  if (!success) process.exitCode = 1;
}
for (const format of ['atp','poules','montante-descendante']) {
  const {operations} = JSON.parse(await readFile(file(centralPath,'fixtures/table-tennis-v1/'+format+'.json')));
  const head = operations.create;
  const journal = new central.EventJournal();
  check(format+' création de référence',journal.append(head).applied);
  const local = readSport(central,head);
  const edit = format === 'atp' ? {field:'rank',id:local.results[0].id,value:2} :
    {field:'score',id:local.games[0].id,value:[11,0]};
  const tt = correctSport(central,head,edit,'auteur-recette','0.2.4');
  check(format+' correction TT',journal.append(tt).applied);
  const received = tour.importTableTennisRecipeJson(central.exportInteropJson(tt));
  const projection = tour.projectTableTennisMeetingToModel(received);
  check(format+' Tournois reprend les données',projection.tournament.id===tt.entityId &&
    isDeepStrictEqual(projection.preservedPayload,tt.payload));
  const reexported = JSON.parse(tour.exportTableTennisRecipeJson(received));
  const fields = [...new Set([...Object.keys(tt),...Object.keys(reexported)])]
    .filter(key => !isDeepStrictEqual(tt[key],reexported[key]));
  check(format+' enveloppe réexportée à l’identique',fields.length===0,fields.join(', '));
  const corrected = tour.correctTableTennisMeeting(received,{...edit,value:format==='atp'?1:[11,4]},'auteur-tournois','recette');
  const returned = central.importInteropJson(tour.exportTableTennisRecipeJson(corrected));
  check(format+' retour Tournois vers TT',returned.ok,returned.errors.join(', '));
  if (returned.ok) {
    check(format+' application centrale',journal.append(returned.value).applied);
    const vue = readSport(central,journal.getCurrent(head.resource,head.entityId));
    const lignes = format === 'atp' ? vue.results : vue.games;
    const valeur = lignes.find(ligne => ligne.id === edit.id)?.details[edit.field];
    check(format+' valeur relue côté TT',vue.id === head.entityId &&
      isDeepStrictEqual(valeur,format === 'atp' ? 1 : [11,4]));
    check(format+' rejeu',journal.append(returned.value).status==='duplicate');
  }
  const schoolClass = {id:'classe-recette',students:[{id:'a',name:'A'},{id:'b',name:'B'}]};
  const tournament = {...projection.tournament,id:'creation-'+format,matches:[]};
  const created = tour.createTableTennisMeetingEnvelope(tournament,schoolClass,{format,authorId:'auteur-tournois',appVersion:'recette'});
  const validation = central.validateEnvelope(created);
  check(format+' création du modèle Tournois',validation.ok,validation.errors.join(', '));
  check(format+' aucun rang attribué sans résultat saisi',
    Object.values(created.payload.results).every(result => !Object.hasOwn(result,'rank')));
  function scoredMeeting(id) {
    const match = {id:id+'-match', tournamentId:id, playerAId:'a', playerBId:'b',
      scoreA:11,scoreB:6,playedAt:'2026-12-01T10:00:00Z'};
    return tour.createTableTennisMeetingEnvelope({...tournament,id,matches:[match]},schoolClass,
      {format,authorId:'auteur-tournois',appVersion:'recette'});
  }
  const first = scoredMeeting(tournament.id);
  const second = scoredMeeting(tournament.id+'-2');
  const firstId = first.entityId+':result:a';
  const secondId = second.entityId+':result:a';
  const both = new central.EventJournal();
  for (const meeting of [first,second]) {
    check(format+' rencontre avec score '+meeting.entityId,both.append(meeting).applied);
  }
  check(format+' identités pour le même élève dans deux rencontres avec scores',
    first.payload.results[firstId]?.studentId === 'a' && second.payload.results[secondId]?.studentId === 'a' &&
    !Object.hasOwn(second.payload.results,firstId));
  const amended = correctSport(central,first,{field:'rank',id:firstId,value:2},'auteur-recette','0.2.4');
  check(format+' correction conserve les deux identités',both.append(amended).applied &&
    both.getCurrent(first.resource,first.entityId).payload.results[firstId].rank === 2 &&
    isDeepStrictEqual(both.getCurrent(second.resource,second.entityId),second));
}
