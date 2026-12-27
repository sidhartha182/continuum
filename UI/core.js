'use strict'
const call=(op,args={})=>window.webkit.messageHandlers.native.postMessage({op,args})
const uid=()=>crypto.randomUUID(),now=()=>new Date().toISOString()
const goodID=s=>typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s)
const categories=['Objective','Fact','Requirement','Decision','Constraint','Preference','Architecture','Completed','Task','Issue','Question','Reference']
const types=[...categories,'Conversation','Handoff']
const providers=['ChatGPT','Claude','Gemini','Codex','Cursor','GitHub Copilot','Antigravity','Document','Other']
const flags=['confirmed','proposed','rejected','archived','alternative','deferred']
const modes=['Coding','Quick','Detailed','Complete','Product strategy','Debugging','Custom']
const destinations=['Codex','Claude','ChatGPT','Gemini','Cursor','Custom AI']
const defaults={energy:'Intelligent',recent:[],shared:'',clear:false,theme:'system',last:'',model:'',provider:'Offline',endpoint:'',shortcut:'Off',rail:224,right:318}
let prefs={...defaults},catalog=[],project=null,records=[],revision=0,selected='',historical=0,compare='',page='home'
let buffer={},working=false
function valid(ok,why='Invalid or unsupported archive.'){if(!ok)throw Error(why)}
function requireText(s,label){valid(typeof s==='string'&&s.trim(),label+' is required.');return s.trim()}
function entity(category,text,props={}){
 return {category,text,name:'',key:'',provider:'Manual',method:'Manual',status:'confirmed',note:'',pinned:false,source:'',created:now(),ref:uid(),...props,id:uid(),date:now()}
}
function initial(name,goal){
 const id=uid(),branch=uid()
 return {id,name:requireText(name,'Project name'),goal,archived:false,seq:0,branch,branches:[{id:branch,name:'main',head:0}],log:[]}
}
const branch=(p=project)=>p.branches.find(b=>b.id===p.branch)
const version=(v,p=project)=>p.log[v-1]
function manifest(v,p=project){
 let map=new Map()
 for(;v;v=version(v,p).parent){
  for(const [k,id] of version(v,p).changes)if(!map.has(k))map.set(k,id)
 }
 return new Map([...map].filter(x=>x[1]))
}
function evolve(p,title,items=[],meta={}){
 let copy={...p,branches:p.branches.map(b=>({...b})),log:p.log.slice()}
 let b=branch(copy)
 let entry={parent:b.head,branch:b.id,date:now(),title,changes:items.map(x=>[x.ref,x.id]),...meta}
 copy.log.push(entry);b.head=copy.log.length
 return copy
}
const stamp=()=>branch().name+' · v'+revision
const matching=ref=>records.find(x=>x.ref===ref)
const active=x=>x.status==='confirmed'
const confirmed=()=>records.filter(x=>active(x)&&categories.includes(x.category))
const conversations=()=>records.filter(x=>x.category==='Conversation'&&active(x))
const proposals=()=>records.filter(x=>['proposed','deferred'].includes(x.status))
const tasks=()=>confirmed().filter(x=>x.category==='Task')
const nextTask=()=>tasks().find(x=>x.pinned)||tasks()[0]||confirmed().find(x=>x.category==='Issue')||confirmed().find(x=>x.category==='Objective')
const normalize=s=>s.toLowerCase().trim().replace(/[.!]+$/,'').replace(/\s+/g,' ')
const normalizedValue=s=>normalize(s).replace(/^(two|five|ten)(?=[ -])/,(k)=>({two:'2',five:'5',ten:'10'})[k]).replace(/^(\d+)[ -]?(minutes?|mins?|seconds?|secs?)$/,(s,n,unit)=>Number(n)*(unit.startsWith('m')?60:1)+'s')
function conflictFor(x){
 if(!x.key)return null
 return confirmed().find(y=>y.ref!==x.ref&&normalize(y.key)===normalize(x.key)&&normalizedValue(y.text)!==normalizedValue(x.text))||null
}
const conflicts=()=>{
 const approved=new Map(confirmed().filter(x=>x.key).map(x=>[normalize(x.key),x]))
 return proposals().filter(x=>{const old=approved.get(normalize(x.key));return old&&normalizedValue(x.text)!==normalizedValue(old.text)})
}
function summary(p,rows){
 return {...(typeof detailsOf==='function'?detailsOf(p):{}),done:rows.filter(x=>active(x)&&x.category==='Completed').length,archived:p.archived,goal:p.goal,versions:p.log.length,count:rows.filter(x=>active(x)&&categories.includes(x.category)).length,tasks:rows.filter(x=>active(x)&&x.category==='Task').length}
}
function compact(x){
 if(!['Conversation','Handoff'].includes(x.category))return x
 const {text,...meta}=x
 return {...meta,length:text.length}
}
async function retrieve(ids,p=project){
 if(!ids.length)return []
 return call('items',{id:p.id,ids})
}
async function full(x){return x.text!==undefined?x:(await retrieve([x.id]))[0]}
async function snapshot(v,p=project){
 const map=manifest(v,p),ids=[...map.values()]
 const out=await call('summary',{id:p.id,ids})
 return out.sort((a,b)=>b.date.localeCompare(a.date))
}
async function refresh(){catalog=await call('list');await call('quickList',{list:catalog.map(({name,id,privateProject,archived})=>({name,id,privateProject:!!privateProject,archived}))})}
function resetView(){
 selected='';historical=0;compare='';buffer={};revision=project?branch().head:0
}
async function leaveVault(id){
 if(project&&project.id!==id&&protectedProject(project.id))await call('forget',{id:project.id})
}
async function openProject(id){
 if(protectedProject(id))await call('unlock',{id})
 const p=await call('load',{id}),rows=await snapshot(branch(p).head,p)
 await leaveVault(id);project=p;records=rows;resetView();await configure({last:p.id,recent:[p.id,...prefs.recent.filter(n=>n!==p.id)].slice(0,30)});page='home'
}
async function persist(p,items=[],all=null,restoreTicket=''){
 let rows=all
 if(!rows){
  const map=new Map(records.map(x=>[x.ref,x]))
  items.forEach(x=>map.set(x.ref,compact(x)))
  rows=[...map.values()]
 }
 rows.sort((a,b)=>b.date.localeCompare(a.date))
 p.seq=await call('save',{project:p,items,restoreTicket,summary:summary(p,rows)})
 await leaveVault(p.id);project=p;records=rows;revision=branch().head
 await refresh()
}
async function create(name,goal,seed=[]){
 let p=initial(name,goal)
 const items=goal?[entity('Objective',goal,{method:'Project setup'}),...seed]:seed
 p=evolve(p,'Project created',items)
 await persist(p,items,items.map(compact));resetView();page='home'
 await configure({last:p.id,recent:[p.id,...prefs.recent.filter(n=>n!==p.id)].slice(0,30)})
}
async function commit(title,items=[],meta={}){
 valid(!project.archived,'Restore this archived project before making changes.')
 await persist(evolve(project,title,items,meta),items)
}
async function configure(changes){
 const next={...prefs,...changes}
 await call('configure',next);prefs=next
}
async function fork(name){
 name=requireText(name,'Branch name')
 valid(!project.branches.some(b=>normalize(b.name)===normalize(name)),'This branch already exists.')
 const b={id:uid(),name,head:revision}
 const p=evolve({...project,branch:b.id,branches:project.branches.concat(b)},'Branched from '+stamp())
 await persist(p);resetView()
}
async function switchBranch(id){
 valid(project.branches.some(b=>b.id===id))
 const p={...project,branch:id}
 await persist(p,[],await snapshot(branch(p).head,p));resetView()
}
async function restore(v){
 const target=manifest(v)
 const removedBy=new Map()
 for(const x of records)if(target.get(x.ref)!==x.id&&active(x)&&categories.includes(x.category))removedBy.set(x.provider,(removedBy.get(x.provider)||0)+1)
 const p=evolve(project,'Restored v'+v,[],{restored:v,reversions:[...removedBy],changes:[...target,...[...manifest(revision).keys()].filter(k=>!target.has(k)).map(k=>[k,null])]})
 await persist(p,[],await snapshot(v));resetView()
}
function validateBackup(data){
 const {project:p,items}=data
 const str=(s,n=100000)=>typeof s==='string'&&s.length<=n&&!s.includes('\0')
 valid(p&&Array.isArray(items)&&Array.isArray(p.branches)&&p.branches.length&&Array.isArray(p.log)&&p.log.length&&str(p.name,240)&&p.name.trim()&&str(p.goal)&&typeof p.archived==='boolean')
 const keys=new Set(p.branches.map(b=>b.id)),entries=new Map(),refs=new Set()
 valid(keys.size===p.branches.length&&keys.has(p.branch))
 for(const b of p.branches)valid(goodID(b.id)&&str(b.name,200)&&Number.isInteger(b.head)&&b.head>0&&b.head<=p.log.length)
 for(const x of items){
  valid(goodID(x.id)&&!entries.has(x.id)&&goodID(x.ref)&&types.includes(x.category)&&flags.includes(x.status)&&typeof x.pinned==='boolean'&&str(x.text,20000000))
  for(const k of ['name','date','created','provider','key','method','source','note'])valid(str(x[k]))
  valid(!isNaN(Date.parse(x.date))&&(!x.source||goodID(x.source)))
  if(x.category==='Handoff')valid(goodID(x.branch)&&Number.isInteger(x.based))
  entries.set(x.id,x.ref);refs.add(x.ref)
 }
 for(const x of items)valid(!x.source||refs.has(x.source))
 p.log.forEach((e,i)=>{
  valid(Number.isInteger(e.parent)&&e.parent>=0&&e.parent<=i&&keys.has(e.branch)&&str(e.title)&&str(e.date)&&Array.isArray(e.changes))
  for(const c of e.changes)valid(Array.isArray(c)&&goodID(c[0])&&(c[1]===null||entries.get(c[1])===c[0]))
 })
}
async function recover(data){
 validateBackup(data)
 const p={...data.project,id:uid(),seq:0,archived:false}
 if(p.meta)p.meta={...detailsOf(p),links:[],globals:false}
 if(catalog.some(x=>x.name===p.name))p.name=p.name.slice(0,210)+' (restored)'
 const ids=new Set(manifest(branch(p).head,p).values())
 await persist(p,data.items,data.items.filter(x=>ids.has(x.id)).map(compact),data.restoreTicket||'')
 resetView();page='home';await configure({last:p.id,recent:[p.id,...prefs.recent.filter(n=>n!==p.id)].slice(0,30)})
}
