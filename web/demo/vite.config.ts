import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {fileURLToPath} from 'node:url'
const path=(name:string)=>fileURLToPath(new URL(name,import.meta.url))
export default defineConfig({
 root:path('../'),
 plugins:[react(),tailwind(),{name:'public-entry',transformIndexHtml:{order:'pre',handler:html=>html.replace('/src/main.tsx','/demo/entry.js')}}],
 define:{'process.env':{},'import.meta.env.VITE_PUBLIC_DEMO':'true'},
 resolve:{alias:{
   '@shared':path('../../shared'),'@':path('../'),
   'express':path('router.js'),'node:crypto':path('hash.ts'),
   ...Object.fromEntries(['./persist','./federatedOidc','./mcp/credentials','./mcp/providerOAuth','./mcp/atlassianOAuth','./mcp/gateway'].map(key=>[key,path('offline.ts')]))
 }},
 build:{outDir:path('dist'),emptyOutDir:true}
})
