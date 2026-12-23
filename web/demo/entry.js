import { start } from './workspace.js'
start().then(()=>import('../src/main.tsx')).catch(()=>{
  document.getElementById('root').textContent='Could not load the sample workspace. Enable browser storage and refresh.'
})
