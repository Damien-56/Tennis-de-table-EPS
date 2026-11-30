const {defineConfig,devices}=require('@playwright/test');
module.exports=defineConfig({
  testDir:'./tests/e2e',timeout:30000,fullyParallel:true,
  forbidOnly:!!process.env.CI,retries:0,workers:process.env.CI?2:3,
  reporter:[['list'],['json',{outputFile:'test-results/e2e.json'}]],
  use:{baseURL:process.env.TT_BASE_URL||'http://127.0.0.1:4173/Tennis-de-table-EPS/',
    trace:'retain-on-failure',screenshot:'only-on-failure',
    launchOptions:process.env.TT_CHROMIUM_PATH?{executablePath:process.env.TT_CHROMIUM_PATH,args:['--no-sandbox']}:{}},
  projects:[
    {name:'desktop-chromium',use:{...devices['Desktop Chrome']}},
    {name:'smartphone-chromium',testIgnore:'**/lifecycle.spec.cjs',use:{...devices['Pixel 7']}},
    {name:'tablet-chromium',testIgnore:'**/lifecycle.spec.cjs',use:{viewport:{width:820,height:1180},isMobile:true,hasTouch:true}}
  ],
  webServer:process.env.TT_BASE_URL?undefined:{command:'node scripts/serve.cjs',url:'http://127.0.0.1:4173/Tennis-de-table-EPS/',reuseExistingServer:!process.env.CI}
});
