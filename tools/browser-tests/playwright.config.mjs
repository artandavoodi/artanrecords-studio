import {defineConfig,devices} from '@playwright/test';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const port=Number(process.env.STUDIO_TEST_PORT||9038);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid Studio test port');
const origin=process.env.STUDIO_TEST_URL||'http://127.0.0.1:'+port;
export default defineConfig({
  testDir:'.',testMatch:'*.spec.mjs',fullyParallel:true,workers:2,timeout:30000,
  expect:{timeout:10000},
  use:{baseURL:origin,reducedMotion:'reduce',trace:'retain-on-failure'},
  // CI serves only its immutable checkout on loopback; local previews stay independent.
  webServer:process.env.CI&&!process.env.STUDIO_TEST_URL?{command:`node tools/browser-tests/server.mjs ${port}`,cwd:root,url:origin,reuseExistingServer:false}:undefined,
  projects:[
    {name:'chromium-desktop',use:{...devices['Desktop Chrome']}},
    {name:'webkit-desktop',use:{...devices['Desktop Safari']}},
    {name:'chromium-tablet',use:{browserName:'chromium',viewport:{width:820,height:1180}}},
    {name:'webkit-tablet',use:{browserName:'webkit',viewport:{width:820,height:1180}}},
    {name:'chromium-mobile',use:{...devices['Pixel 5']}},
    {name:'webkit-mobile',use:{...devices['iPhone 13']}}
  ]
});
