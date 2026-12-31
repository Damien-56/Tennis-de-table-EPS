'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'dist');
const files=['index.html','styles.css','app.js','pool-file.js','meeting-file.js','decisions.js','engine.js','model.js','storage.js','meetings.js','pwa.js','catalog.json','manifest.webmanifest','icon.svg','.nojekyll','theme/eps-theme-boot.js','theme/eps-theme.css','theme/tokens.json','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-touch-icon.png','integration/eps-suite.json','integration/eps-common/journal-tennis-v1.mjs','integration/eps-common/journal-durable-lab.mjs','integration/eps-common/meeting-package.mjs','integration/eps-common/package-panel.mjs','integration/eps-common/paquet-eps-v1.mjs','integration/eps-common/transport-v2.mjs'];
const hash=crypto.createHash('sha256');
fs.rmSync(output,{recursive:true,force:true});fs.mkdirSync(output);
for(const file of files){
  const data=fs.readFileSync(path.join(root,file));hash.update(file).update(data);
  fs.mkdirSync(path.dirname(path.join(output,file)),{recursive:true});fs.writeFileSync(path.join(output,file),data);
}
const sourceSW=fs.readFileSync(path.join(root,'sw.js'),'utf8');hash.update(sourceSW);
const buildId=hash.digest('hex').slice(0,16);
fs.writeFileSync(path.join(output,'sw.js'),sourceSW.replace('__BUILD_ID__',buildId));
fs.writeFileSync(path.join(output,'version.json'),JSON.stringify({version:require('../package.json').version,buildId},null,2)+'\n');
console.log(`Build ${require('../package.json').version} (${buildId}) : ${files.length+2} fichiers statiques, sans dépendance distante.`);
