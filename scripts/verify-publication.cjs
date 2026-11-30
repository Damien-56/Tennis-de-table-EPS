const assert=require('node:assert/strict');
(async()=>{
  const base=new URL(process.env.TT_BASE_URL);
  assert.equal(base.protocol,'https:');
  const version=await fetch(new URL('version.json',base),{cache:'no-store'});
  assert.equal(version.status,200);
  const data=await version.json();assert.equal(data.buildId,process.env.TT_EXPECTED_BUILD);
  for(const file of['','manifest.webmanifest','sw.js','catalog.json','icons/icon-192.png','icons/icon-512.png']){
    const response=await fetch(new URL(file,base));assert.equal(response.status,200,`${file}: HTTP ${response.status}`);
  }
  console.log(`Publication HTTPS vérifiée : ${base.href}, build ${data.buildId}`);
})().catch(e=>{console.error(e);process.exitCode=1;});
