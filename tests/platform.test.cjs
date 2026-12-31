const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(require('node:path').resolve(__dirname,'..',file),'utf8');
test('Galaxie EPS: theme boot precedes CSS, exact tokens, storage isolation, memory fallback',()=>{
  const html=read('index.html');assert.ok(html.indexOf('eps-theme-boot.js')<html.indexOf('eps-theme.css'));
  const tokens=JSON.parse(read('theme/tokens.json'));assert.equal(tokens.contract,'eps.theme');assert.equal(tokens.version,'1.0.0');
  const values=new Map(),attrs=new Map([['data-eps-app','tennis-de-table-eps']]),listeners={};let fail=false;
  const w={localStorage:{getItem:k=>{if(fail)throw Error();return values.get(k)},setItem:(k,v)=>{if(fail)throw Error();values.set(k,v)}},addEventListener:(n,f)=>listeners[n]=f};
  const root={style:{},getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v)};
  vm.runInNewContext(read('theme/eps-theme-boot.js'),{window:w,document:{documentElement:root,querySelector:()=>({setAttribute(){}})}});
  assert.equal(w.EPSTheme.get(),'light');w.EPSTheme.set('dark');assert.equal(values.get('eps.theme.v1.tennis-de-table-eps'),'dark');
  values.set('eps.theme.v1.tennis-de-table-eps','light');listeners.storage({key:'eps.theme.v1.tennis-de-table-eps'});assert.equal(w.EPSTheme.get(),'light');
  fail=true;assert.equal(w.EPSTheme.set('dark'),true);assert.equal(w.EPSTheme.isPersistent(),false);
});
test('PWA manifest, local paths, PNG sizes, isolated scope and disabled EPS Suite',()=>{
  const manifest=JSON.parse(read('manifest.webmanifest'));assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');assert.equal(manifest.display,'standalone');
  for(const size of [192,512]){const icon=manifest.icons.find(i=>i.sizes===`${size}x${size}`&&i.purpose==='any');assert.ok(icon);const png=fs.readFileSync(require('node:path').resolve(__dirname,'..',icon.src));assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);}
  const config=JSON.parse(read('integration/eps-suite.json'));assert.equal(config.enabled,false);assert.equal(config.relayEnabled,false);assert.equal(config.automaticPublication,false);
  assert.doesNotMatch((read('app.js')+read('pwa.js')).replaceAll('https://eps-lab.invalid','LAB-ORIGIN'),/127\.0\.0\.1:8766|https:\/\//);
});
