import {createRouter} from '../../backend/src/routes'
import {emitAudit,createSeedStore} from '../../backend/src/store'
import {applyDemoSeed} from '../../backend/src/demoSeed'
import {SandboxModelRunner} from '../../backend/src/runners/model'
import {SandboxBoardConnector} from '../../backend/src/connectors/board'
import {listDemoUsers} from '../../backend/src/auth'
import {writeDemoSession} from '../src/lib/session'

const key='100x-public-v1'
const user=listDemoUsers().find(u=>u.isWorkspaceOwner)
const store=JSON.parse(sessionStorage.getItem(key)||'null')||createSeedStore()
const first=!store.demoSeed
if(first){
 applyDemoSeed(store)
 store.boards=store.boards.filter(b=>b.projectId==='MVP')
 store.workItems=store.workItems.filter(w=>w.board.projectId==='MVP')
 store.onboardingByUser[user.id]=store.onboardingByUser['usr-manager-1']
 store.jobs=[];store.auditEvents=[];store.approvals=[];store.notifications=[]
}
const router=createRouter(store,{modelRunner:new SandboxModelRunner(),boardConnector:new SandboxBoardConnector(store)})
const save=()=>sessionStorage.setItem(key,JSON.stringify(store))
const dispatch=(path,init={})=>router.dispatch(new URL(path,location.origin),init,user)
const blocked=()=>Response.json({error:'Demo only. External services and account changes are disabled.'},{status:403})
function requestPath(input){
  if(typeof input==='string')return input
  if(input instanceof URL)return input.pathname+input.search
  if(input && typeof input.url==='string'){
    try{return new URL(input.url,location.origin).pathname+new URL(input.url,location.origin).search}catch{return ''}
  }
  return ''
}
export async function start(){
 writeDemoSession({id:user.id,role:'root',surface:'web',token:'local-sample'})
 if(first){
   const response=await dispatch('/api/v1/work-items/wi-mvp-a/triage',{method:'POST',body:'{"aiFirst":true}'})
   if(!response.ok)throw Error(await response.text())
   save()
 }
 const original=window.fetch.bind(window)
 window.fetch=async(input,init={})=>{
   const raw=requestPath(input)
   if(!raw.startsWith('/api/v1/'))return original(input,init)
   const path=raw.slice(7).split('?')[0]
   const method=(init.method||(typeof input==='object'&&input&&input.method)||'GET').toUpperCase()
   const write=method!=='GET'&&method!=='HEAD'
   if(path==='/public-review' && method==='POST'){
     const body=typeof init.body==='string'?init.body:await (input instanceof Request?input.text():Promise.resolve('{}'))
     const {jobId,decision,text}=JSON.parse(body||'{}')
     const job=store.jobs.find(j=>j.id===jobId)
     const ticket=store.workItems.find(w=>w.lastAiJobId===jobId)
     if(!ticket||job?.state!=='ready_for_human'||job.review||!['approved','rejected'].includes(decision)||!text?.trim())return Response.json({error:'Invalid review'},{status:400})
     job.review={decision,text}
     ticket.aiStatus='none'
     ticket.status=decision==='approved'?'Approved':'Changes requested'
     ticket.updatedAt=new Date().toISOString()
     if(decision==='rejected')ticket.lastTriageDecision=null
     emitAudit(store,{type:'user',id:user.id},'draft.'+decision,{type:'work_item',id:ticket.id},{jobId,workItemId:ticket.id})
     save()
     return Response.json({ok:true})
   }
   if(path==='/auth/logout')return Response.json({ok:true})
   if(path.startsWith('/auth/')&&path!=='/auth/me')return blocked()
   if(path.endsWith('/start')||path.includes('/callback')||path.includes('/oauth'))return blocked()
   if(write){
     const allowed=method==='POST'&&/^\/work-items\/[^/]+\/triage$/.test(path)
     if(!allowed)return blocked()
   }
   const result=await dispatch(raw,init)
   if(write&&result.ok)save()
   return result
 }
}
