// Local adapter for the subset of Express used by the in-memory workspace.
// No server, network transport, authentication tokens or external connections.
export function Router(){
 const routes=[]
 const router={use(){}}
 for(const method of ['get','post','patch','put','delete']){
   router[method]=(pattern,...handlers)=>routes.push({method,parts:pattern.split('/'),handlers})
 }
 router.dispatch=async(url,init,user)=>{
   const method=(init.method||'GET').toLowerCase()
   const parts=url.pathname.slice('/api/v1'.length).split('/')
   const route=routes.find(r=>r.method===method&&r.parts.length===parts.length&&
     r.parts.every((p,i)=>p.startsWith(':')||parts[i]===p))
   if(!route)return Response.json({error:'Unavailable in demo'},{status:404})
   const params={}
   route.parts.forEach((p,i)=>{if(p.startsWith(':'))params[p.slice(1)]=decodeURIComponent(parts[i])})
   const req={params,auth:{...user},query:Object.fromEntries(url.searchParams),body:init.body?JSON.parse(init.body):{}}
   let code=200,response
   const res={
     status(n){code=n;return res},
     json(value){response=Response.json(value,{status:code})},
     send(){response=new Response(null,{status:code})}
   }
   for(const handle of route.handlers){
      let next=false
      await handle(req,res,()=>{next=true})
      if(!next) break
   }
   return response??Response.json({error:'Demo action unavailable'},{status:400})
 }
 return router
}
