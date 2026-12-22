import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:5188'
export default defineConfig({
  testMatch: '**/tests/*.spec.ts',
  webServer: { command: 'npm run dev', url: baseURL, timeout: 15000 },
  use: { baseURL },
  projects: [
    {name:'desktop', use:{viewport:{width:1280,height:800}}},
    {name:'tablet', use:{viewport:{width:768,height:1024}, hasTouch:true, deviceScaleFactor:2}},
    // Safari's engine, for iPads and iPhones. It draws slowly on test machines.
    {name:'safari', timeout:60000, use:{browserName:'webkit', viewport:{width:768,height:1024}, hasTouch:true, deviceScaleFactor:2}}
  ]
})
