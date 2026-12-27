'use strict'
async function chooseTime(v){
 valid(version(v))
 const rows=await snapshot(v)
 historical=v;buffer={rows};page='timeline'
}
function timelineView(){
 const v=historical||revision,event=version(v)
 const rows=buffer.rows||records
 const show=project.log.map((e,i)=>({...e,n:i+1})).reverse()
 const at=project.branches.find(b=>b.id===event.branch)
 return [title('Timeline','Select any revision. Restore creates a new head on '+branch().name+'.')+
 actions(btn('Create snapshot','snapshot','Plus','primary'),btn('Compare dates','xdiff','History'))+heat()+
 '<div class="history">'+show.slice(0,buffer.take||70).map(x=>row(x.title,(project.branches.find(b=>b.id===x.branch)?.name||'')+' · '+date(x.date),'time:'+x.n,'',tag('v'+x.n,x.n===v?'':'gray'),x.n===v)).join('')+'</div>'+(show.length>(buffer.take||70)?btn('Show more','more'):''),
 '<h3>'+I('History')+esc(at?.name)+' · v'+v+'</h3>'+info('Based on',event.parent?'v'+event.parent:'First revision')+(event.merged?info('Merged from','v'+Number(event.merged)):'')+info('Records',rows.length)+
 (v===revision?tag('Current','','Check'):btn('Restore as v'+(project.log.length+1),'restore','RotateCcw','primary'))+
 '<p>Includes sources, tasks and decisions. Your project name and summary are library settings.</p>'+rows.slice(0,buffer.historyTake||50).map(x=>row(display(x).slice(0,110),x.category+' · '+x.status,'past:'+x.id,'FileText')).join('')+(rows.length>(buffer.historyTake||50)?btn('Show more records','morepast'):'')]
}
function branchView(){
 const chosen=project.branches.find(b=>b.id===compare)
 const differences=(buffer.rows||[]).filter(x=>categories.includes(x.category)&&active(x)&&matching(x.ref)?.id!==x.id)
 return [title('Branches','Fork the current context to explore a different direction.')+
 btn('New branch','fork','GitBranch','primary')+
 project.branches.map(b=>'<div class="row">'+I('GitBranch')+'<div class="grow">'+esc(b.name)+'<small>v'+b.head+'</small></div>'+(b.id===project.branch?tag('Current'):actions(btn('Compare','compare:'+b.id),btn('Switch','switch:'+b.id)))+'</div>').join('')+
 (chosen?heading('Compare '+chosen.name+' → '+branch().name)+'<p>Choose changed, confirmed records to bring into this branch. Sources follow selected records. Deletions stay on their original branch.</p>'+
 differences.map(x=>'<section class="quote">'+check(x.category+' · '+display(x),'merge'+x.id)+
 '<small>Current · '+esc(display(matching(x.ref)||conflictFor(x)||{name:'New record'}))+'</small></section>').join('')+(differences.length?btn('Merge selected','merge','GitPullRequest','primary'):tag('No incoming changes')):''),
 '<h3>'+I('GitBranch')+' '+esc(branch().name)+'</h3>'+info('Active revision','v'+revision)+info('Confirmed',confirmed().length)+info('Open tasks',tasks().length)+hr+'<p>Switching changes the visible sources, history head and next handoff. Merge conflicts enter review.</p>'+btn('Continue with AI','handoff','Send','primary')]
}
async function merge(){
 const picks=buffer.rows.filter(x=>$('#merge'+x.id)?.checked)
 valid(picks.length,'Choose at least one change.')
 const next=[],sources=new Set(records.map(x=>x.ref))
 for(const x of picks){
  if(x.source&&!sources.has(x.source)){
   const src=buffer.rows.find(s=>s.ref===x.source)
   if(src){next.push(await full(src));sources.add(src.ref)}
  }
  const old=matching(x.ref)
  if(old||conflictFor(x)){
   next.push(entity(x.category,x.text,{...x,ref:uid(),key:x.key||old?.key||'',status:'proposed',note:'Branch review · '+x.note}))
  }else next.push(x)
 }
 const other=project.branches.find(b=>b.id===compare)
 const changes=next.map(x=>[x.ref,x.id])
 const p=evolve(project,'Merged '+other.name,[],{merged:other.head,changes})
 const merged=new Map(records.map(x=>[x.ref,x]))
 next.forEach(x=>merged.set(x.ref,compact(x)))
 await persist(p,next.filter(x=>!buffer.rows.some(y=>y.id===x.id)),[...merged.values()])
 resetView();page='memory'
}
function commands(){
 if(modal.open||working&&document.body.classList.contains('busy'))return
 popup('Search & commands','<input id="query" placeholder="Find a project, decision or command…" aria-label="Search"><div class="grid">'+select('Scope',[['','All projects'],...catalog.map(x=>[x.id,x.name])],project?.id||'','scope')+
 select('Category',['Any',...types],'Any','filterType')+select('Source',['Any','Manual',...providers],'Any','filterProvider')+field('From date','since','','date')+'</div><div id="results"></div>')
 const q=$('#query');q.focus()
 let token=0,timer,results=null
 const search=async()=>{
  const n=++token,s=q.value.trim(),scope=value('scope'),type=value('filterType'),provider=value('filterProvider'),since=value('since')
  const choices=['new','projects','settings',...(has()?['xclip','xcodex','xgit','xcheckpoint','dna','import','handoff','toCodex','proposals','conflict','snapshot','branch','timeline','sessions','tasks','decisions','home','exports','summary','latest','recall']:[])]
  let html=choices.filter(k=>!s||(titles[k]||k).toLowerCase().includes(s.toLowerCase())).map(k=>row(titles[k]||k,'',k,'ArrowRight')).join('')
  if(s){
   html+=catalog.filter(p=>(!scope&&!p.privateProject||p.id===scope)&&normalize(p.name+' '+p.goal).includes(normalize(s))).map(p=>row(p.name,'Project','open:'+p.id,'Orbit')).join('')
   results=await call('search',{id:scope,q:s})
   if(n!==token||!$('#results'))return
   for(const [id,key,snippet,category,src,dateISO] of results){
    if(type!=='Any'&&type!==category||provider!=='Any'&&provider!==src||since&&dateISO.slice(0,10)<since)continue
    const p=catalog.find(x=>x.id===id);if(!p||!scope&&p.privateProject)continue
    html+=row(redact(snippet).slice(0,160),p.name+' · '+category+' · '+src+' · '+date(dateISO),'hit:'+id+':'+key,'Search')
   }
  }
  if(n===token&&$('#results')&&q===$('#query'))$('#results').innerHTML=html||'<p>No matches. Try a shorter term.</p>'
 }
 modal.oninput=()=>{if(!$('#query'))return;clearTimeout(timer);timer=setTimeout(()=>search().catch(report),155)}
 modal.onclose=()=>{clearTimeout(timer);modal.oninput=null}
 q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);search().then(()=>$('#results button')?.click()).catch(report)}}
 search().catch(report)
}
async function searchHit(id,key){
 const p=await call('load',{id}),item=(await retrieve([key],p))[0]
 valid(item,'Could not open this search result.')
 const v=p.log.findIndex(e=>e.changes.some(c=>c[1]===key))+1
 popup(p.name+' · v'+v,tag(item.category)+ ' '+tag(item.status,'gray')+'<p>'+esc(item.provider)+' · '+date(item.date)+'</p><pre>'+esc(item.text.slice(0,50000))+'</pre>'+
 (!p.archived?btn('Open this version','locate:'+id+':'+v,'History','primary'):'<p>Restore this archived project to inspect its history.</p>'))
}
