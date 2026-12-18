// Run with Node 24 and the path to a read-only Communication EPS checkout.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { correctSport, readSport } from '../integration/recipe/meeting.mjs';

if (!process.argv[2]) throw Error('Indiquer le dossier de Communication EPS.');
const root = resolve(process.argv[2]);
const api = await import(pathToFileURL(resolve(root,'src/interop/index.ts')));
const {version} = JSON.parse(await readFile(new URL('../package.json',import.meta.url)));
const fixture = async name => JSON.parse(await readFile(resolve(root,'fixtures/table-tennis-v1',name+'.json')));
const roundTrip = envelope => {
  const parsed = api.importInteropJson(api.exportInteropJson(envelope));
  assert.equal(parsed.ok,true);
  assert.deepEqual(parsed.value,envelope);
  return parsed.value;
};
for (const name of ['atp','poules','montante-descendante']) {
  const {operations,scenarios} = await fixture(name);
  for (const [label,steps] of Object.entries(scenarios)) {
    const journal = new api.EventJournal();
    for (const [key,status] of steps) {
      const envelope = roundTrip(operations[key]);
      assert.equal(journal.append(envelope).status,status,label+' / '+key);
    }
    console.log(name, label, 'OK');
  }
  const journal = new api.EventJournal();
  const head = operations.create;
  assert.equal(journal.append(head).applied,true);
  const sport = readSport(api,head);
  assert.equal(sport.id,head.entityId);
  let edit;
  if (name === 'atp') {
    assert.equal(sport.games.length,0);
    const line = sport.results[0];
    assert.equal(Object.hasOwn(line.details,'score'),false);
    edit = {field:'rank',id:line.id,value:2};
    const projection = roundTrip(await fixture('result'));
    assert.equal(journal.append(projection).applied,true);
    assert.throws(() => readSport(api,projection));
  } else {
    const match = sport.games[0];
    edit = {field:'score',id:match.id,value:[11,0]};
  }
  const before = structuredClone(head);
  const correction = roundTrip(correctSport(api,head,edit,'auteur-fictif',version));
  assert.deepEqual(head,before);
  assert.equal(journal.append(correction).applied,true);
  assert.equal(journal.append(correction).status,'duplicate');
  const current = journal.getCurrent(head.resource,head.entityId);
  const expected = structuredClone(head.payload);
  expected.parentOperation = head.eventId;
  expected.authorId = 'auteur-fictif';
  if (edit.field === 'rank') expected.results[edit.id].rank = edit.value;
  else expected.matches[edit.id].score = edit.value;
  assert.deepEqual(current.payload,expected);
  console.log(name,'correction TT et rejeu JSON OK');
}
