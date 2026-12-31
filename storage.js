'use strict';
const TTStore = (() => {
  const databaseName = 'tennis-de-table-eps';
  const legacyKey = 'tt-eps.test.v1';
  let connection;
  function open() {
    if (connection) return Promise.resolve(connection);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('app');
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Fermer les autres onglets Tennis de table EPS puis réessayer.'));
      request.onsuccess = () => {
        connection = request.result;
        connection.onversionchange = () => { connection.close(); connection = null; };
        resolve(connection);
      };
    });
  }
  async function read() {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('app', 'readonly');
      const req = tx.objectStore('app').get('state');
      tx.oncomplete = () => resolve(req.result || null);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Lecture interrompue'));
    });
  }
  const legacyRaw=()=>localStorage.getItem(legacyKey);
  async function legacyDigest(raw){
    const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(raw)));
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
  }
  async function write(data, expectedRevision) {
    const db=await open(),legacy=legacyRaw(),digest=await legacyDigest(legacy);
    const saved=await new Promise((resolve,reject)=>{

      const tx = db.transaction('app', 'readwrite');
      const store = tx.objectStore('app');
      const request = store.get('state');
      let record, error;
      request.onsuccess = () => {
        const actual = request.result?.revision ?? 0;
        if (expectedRevision !== actual) {
          error = new Error('Données modifiées dans un autre onglet. Recharger avant de poursuivre.'); tx.abort(); return;
        }
        try{
          if(legacyRaw()!==legacy||request.result?.schemaVersion===3&&request.result.legacyDigest!==digest)
            throw Error("Ancienne version Tennis modifiée. Rapprochement nécessaire.");
          if(request.result)assertSharedHistory(request.result.data,data);
          record={schemaVersion:3,legacyDigest:digest,revision:actual+1,savedAt:new Date().toISOString(),data};
          store.put(record,'state');
        }catch(e){error=e;tx.abort();}
      };
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(error || tx.error);
      tx.onabort = () => reject(error || tx.error || new Error('Enregistrement interrompu'));
    });
    const observed=await read();
    if(JSON.stringify(observed)!==JSON.stringify(saved)||legacyRaw()!==legacy)throw Error("Enregistrement non confirmé. Conservez votre sauvegarde.");
    return saved;
  }
  async function load(catalog) {
    const record = await read();
    if (record) {
      assert([2,3].includes(record.schemaVersion),'Version de stockage inconnue');
      if(record.schemaVersion===3&&record.legacyDigest!==await legacyDigest(legacyRaw()))throw Error("Ancienne version Tennis modifiée. Rapprochement nécessaire.");
      const data=validateDatabase(record.data,catalog);
      if(record.schemaVersion===2||(record.data.draft&&record.data.draft.id===undefined)){
        return write(data, record.revision);
      }
      return record;
    }
    const legacy=legacyRaw();
    const data = legacy!==null ? parseBackup({ schemaVersion: 1, ...JSON.parse(legacy) }, catalog) : emptyDatabase();
    // Keep the original legacy bytes untouched, even after successful migration.
    return write(data, 0);
  }
  return { load, write, read, databaseName };
})();
