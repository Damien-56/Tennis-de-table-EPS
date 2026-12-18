const {test,expect,chromium}=require('@playwright/test');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),http=require('node:http');

test('data survives fully closing and reopening a persistent browser',async({},info)=>{
  const profile=await fs.mkdtemp(path.join(os.tmpdir(),'tt-eps-profile-'));
  const options={headless:true,...(process.env.TT_CHROMIUM_PATH?{executablePath:process.env.TT_CHROMIUM_PATH}:{})};
  let context;
  try{
    context=await chromium.launchPersistentContext(profile,options);let page=await context.newPage();
    const base=info.project.use.baseURL;await page.goto(base);await expect(page.getByRole('heading',{name:'Élèves',exact:true})).toBeVisible();
    await page.getByRole('textbox',{name:'Nom et prénom'}).fill('Reprise Démo');await page.getByRole('button',{name:'Ajouter un élève',exact:true}).click();await expect(page.locator('.list li')).toHaveCount(1);
    await page.getByRole('button',{name:'Sombre',exact:true}).click();await context.close();context=null;
    context=await chromium.launchPersistentContext(profile,options);page=await context.newPage();await page.goto(base);
    await expect(page.locator('#active-students .student-name')).toHaveText(['Reprise Démo']);await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  }finally{await context?.close();await fs.rm(profile,{recursive:true,force:true});}
});

test('explicit service worker update retains data and leaves foreign caches untouched',async({browser},info)=>{
  let version='first';const root=path.resolve('dist');
  const server=http.createServer(async(req,res)=>{
    const name=new URL(req.url,'http://local').pathname.replace('/Tennis-de-table-EPS/','')||'index.html';
    try{
      let data=await fs.readFile(path.join(root,name));
      if(name==='sw.js')data=Buffer.from(data.toString().replace(/\d+\.\d+\.\d+-[a-f0-9]{16}/,`0.0.0-${version}`));
      if(name==='index.html')data=Buffer.from(data.toString().replace('<body ',`<body data-build-marker="${version}" `));
      const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
      res.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream','Cache-Control':name==='sw.js'?'no-store':'public, max-age=3600'});res.end(data);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const context=await browser.newContext();
  try{
    const page=await context.newPage(),base=`http://127.0.0.1:${server.address().port}/Tennis-de-table-EPS/`;
    await page.goto(base);await expect(page.locator('#offline-ready')).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-build-marker','first');
    await page.getByRole('button',{name:'Ajouter quatre élèves fictifs'}).click();await expect(page.locator('.list li')).toHaveCount(4);
    page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Supprimer · Lou Démo',exact:true}).click();await expect(page.locator('#active-students > li')).toHaveCount(3);
    await page.getByRole('button',{name:'Sombre',exact:true}).click();
    await page.evaluate(()=>caches.open('other-galaxy-app-test').then(c=>c.put('./foreign',new Response('keep'))));
    version='second';await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
    await expect(page.locator('#update')).toBeVisible();
    // A new worker must wait for the user's explicit update action.
    expect(await page.evaluate(async()=>[...(await caches.keys())].some(k=>k.endsWith('first')))).toBe(true);
    await page.getByRole('button',{name:'Mettre à jour',exact:true}).click();
    await expect(page.locator('body')).toHaveAttribute('data-build-marker','second');
    await expect(page.locator('#update')).toBeHidden();await expect(page.locator('#active-students > li')).toHaveCount(3);await expect(page.locator('#removed-students summary')).toContainText('(1)');
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await expect.poll(()=>page.evaluate(async()=>caches.keys())).not.toContainEqual(expect.stringMatching(/first$/));
    expect(await page.evaluate(()=>caches.has('other-galaxy-app-test'))).toBe(true);
    await context.setOffline(true);await page.reload();await expect(page.locator('#active-students > li')).toHaveCount(3);await expect(page.locator('#removed-students summary')).toContainText('(1)');
  }finally{await context.close();await new Promise(resolve=>server.close(resolve));}
});


test('recipe correction survives offline browser closure and a lost acknowledgement', async ({},info) => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(),'tt-recipe-'));
  const options = {headless:true,...(process.env.TT_CHROMIUM_PATH ? {executablePath:process.env.TT_CHROMIUM_PATH} : {})};
  const source = await fs.readFile(path.resolve('integration/recipe/offline.mjs'),'utf8');
  const operation = require('../fixtures/recipe-offline-correction.json');
  let context;
  async function open(offline) {
    context = await chromium.launchPersistentContext(profile,options);
    await context.addInitScript({content:source.replace('export async function openRecipeOutbox','window.openRecipeOutbox = async function')});
    const page = await context.newPage();
    await context.setOffline(offline);
    await page.goto(info.project.use.baseURL);
    await expect(page.locator('#offline-ready')).toBeVisible();
    await page.evaluate(async () => { window.recipe = await openRecipeOutbox(location.href); });
    return page;
  }
  try {
    let page = await open(false);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.evaluate(op => recipe.saveCorrection(op),operation);
    await expect(page.evaluate(op => recipe.saveCorrection({...op,eventId:'concurrent'}),operation)).rejects.toThrow();
    await context.close();
    page = await open(true);
    expect(await page.evaluate(() => recipe.pending())).toEqual([operation]);
    expect(await page.evaluate(id => recipe.readEdit(id),operation.eventId)).toEqual(operation);
    // Stub only the transport boundary; keep the two delivery attempts for comparison.
    const deliveries = [];
    await page.exposeFunction('deliver',op => {
      deliveries.push(op);
      if (deliveries.length === 1) throw Error('Accusé perdu');
      return {record:{envelope:op},duplicate:true};
    });
    await context.setOffline(false);
    await expect(page.evaluate(() => recipe.flush(deliver))).rejects.toThrow(/Accusé perdu/);
    await page.evaluate(() => recipe.flush(deliver));
    await page.evaluate(() => recipe.flush(deliver));
    expect(deliveries).toEqual([operation,operation]);
    await context.close();
    page = await open(true);
    expect(await page.evaluate(() => recipe.pending())).toEqual([]);
    expect(await page.evaluate(id => recipe.readEdit(id),operation.eventId)).toEqual(operation);
  } finally { await context?.close(); await fs.rm(profile,{recursive:true,force:true}); }
});
