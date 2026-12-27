'use strict'
const stages=['Ideas','Building','Testing','Shipped'],hues=['Pine','Lagoon','Amber','Iris','Slate']
const iconNames=['Orbit','Waypoints','Layers','Activity','GitBranch','FileText','Send','ShieldCheck']
let power={low:false,lock:false},sessionsIndex=[],libraryState={view:'Grid',query:'',filter:'All',sort:'Recent',offset:0}
const effectiveMode=()=>prefs.energy==='Intelligent'&&power.low?'Eco':prefs.energy
const protectedProject=id=>catalog.some(x=>x.id===id&&x.protected)
function detailsOf(p){
 const v=p.meta||{},str=k=>typeof v[k]==='string'?v[k].slice(0,160):''
 return {stage:stages.includes(v.stage)?v.stage:'Building',icon:iconNames.includes(v.icon)?v.icon:'Orbit',hue:hues.includes(v.hue)?v.hue:hues[p.id.charCodeAt(0)%5],folder:str('folder'),tags:str('tags'),star:!!v.star,privateProject:!!v.privateProject,globals:!!v.globals,links:Array.isArray(v.links)?v.links.filter(goodID):[],order:Number(v.order)||0}
}
function metaForm(){
 const m=detailsOf(project)
 return '<div class="grid">'+select('Stage',stages,m.stage,'stageName')+select('Cover',hues,m.hue,'hue')+select('Icon',iconNames,m.icon,'mark')+field('Collection','folder',m.folder)+'</div>'+field('Tags · comma separated','tags',m.tags)+check('Pin to favourites','star',m.star)+check('Hide in global search and quick actions','privateProject',m.privateProject||protectedProject(project.id),protectedProject(project.id))+check('Include shared preferences in handoffs','globals',m.globals)+'<p>Shared preferences are visible in Settings. Linked notes are copied only after review.</p>'+btn('Save organization','xmeta','Check','primary')
}
function heat(){
 const counts=new Map()
 for(const e of project.log){const n=e.date.slice(0,10);counts.set(n,(counts.get(n)||0)+1)}
 return '<div class="heat">'+Array.from({length:112},(_,i)=>{
  const day=new Date(Date.now()-(111-i)*86400000).toISOString().slice(0,10),n=counts.get(day)||0
  return '<span title="'+day+' · '+n+' changes" style="opacity:'+(n?Math.min(1,.28+n*.14):.08)+'"></span>'
 }).join('')+'</div><small>16 weeks · revisions per day · UTC</small>'
}
function studioLibrary(){
 const l=libraryState,folders=new Set(),duplicates=new Map()
 for(const p of catalog){if(p.folder)folders.add(p.folder);const k=normalize(p.name);duplicates.set(k,(duplicates.get(k)||0)+1)}
 const stage=p=>p.archived?'Archived':p.stage||'Building'
 const all=catalog.filter(p=>(l.filter==='All'||l.filter==='Favourites'&&p.star||l.filter===stage(p)||l.filter==='Folder / '+p.folder||l.filter==='Duplicate names'&&duplicates.get(normalize(p.name))>1)&&normalize([p.name,p.folder,p.tags,p.goal].join(' ')).includes(normalize(l.query)))
 const recents=p=>(prefs.recent||[]).includes(p.id)?100-(prefs.recent||[]).indexOf(p.id):0
 all.sort((a,b)=>Number(!!b.star)-Number(!!a.star)||(l.sort==='Name'?a.name.localeCompare(b.name):l.sort==='Manual'?(a.order||-Number(a.updated))-(b.order||-Number(b.updated)):l.sort==='Recent'?recents(b)-recents(a):0)||b.updated-a.updated)
 const limit=effectiveMode()==='Ultra Eco'?16:36
 l.offset=Math.min(l.offset,Math.max(0,Math.ceil(all.length/limit)-1)*limit)
 const virtual=l.view==='List'&&all.length>limit
 const slice=all.slice(l.offset,l.offset+limit)
 const card=p=>{
  const count=p.tasks+(p.done||0),progress=count?Math.round(100*p.done/count)||0:0
  const chip=p.protected?'Encrypted':p.archived?'Restore':stage(p)
  return '<button draggable="'+(!p.protected&&!p.archived)+'" data-card="'+p.id+'" data-do="open:'+p.id+'" class="projectTile '+(hues.includes(p.hue)?p.hue:'Pine')+'"><span class="tileTop">'+I(p.icon||'Orbit')+push+tag(chip,'gray')+'</span><strong>'+esc((p.star?'★ ':'')+p.name)+'</strong><small>'+esc([p.folder,p.tags].filter(Boolean).join(' · ')||date(+p.updated))+'</small><progress value="'+progress+'" max="100"></progress><small>'+esc(p.protected?'Unlock to view':p.tasks+' open · '+(p.done||0)+' done · '+p.count+' notes')+'</small></button>'
 }
 if(virtual)buffer.virtual={all,card,limit}
 else delete buffer.virtual
 const tiles=virtual?'<div id="longList" tabindex="0" aria-label="Project list"><div style="height:'+all.length*92+'px;position:relative"><div class="tileSet List" id="visibleRows">'+all.slice(0,limit).map(card).join('')+'</div></div></div>':l.view==='Board'?'<div class="lanes">'+[...stages,'Archived'].map(k=>'<section data-stage="'+k+'"><h4>'+k+' · '+all.filter(x=>stage(x)===k).length+'</h4>'+slice.filter(p=>stage(p)===k).map(card).join('')+'</section>').join('')+'</div>':'<div class="tileSet '+l.view+'">'+slice.map(card).join('')+'</div>'
 const count=catalog.filter(x=>x.archived).length
 return [title('Projects','Your local library · '+(catalog.length-count)+' active · '+count+' archived')+
 '<div class="tabbar">'+['Grid','List','Board'].map(k=>btn(k,'xview:'+k,'',l.view===k?'active':'')).join('')+push+btn('New project','new','Plus','primary')+'</div>'+
 field('Find by project, collection or tag','projectQuery',l.query)+
 '<div class="grid">'+select('Filter',['All','Favourites',...stages,'Archived','Duplicate names',...[...folders].map(n=>'Folder / '+n)],l.filter,'libFilter')+select('Sort',['Recent','Updated','Name','Manual'],l.sort,'libSort')+'</div>'+
 (all.length?tiles:blank('No projects here','Try a different filter or create a workspace.','New project','new'))+
 (virtual?tag(all.length+' projects','gray'):actions(l.offset?btn('Previous','xpage:-1'):'',tag(all.length?(l.offset+1)+'–'+Math.min(l.offset+limit,all.length)+' of '+all.length:'0 projects','gray'),l.offset+limit<all.length?btn('Next','xpage:1'):'')),
 '<h3>Library tools</h3>'+btn('Quick actions','xpanel','Search','wide')+btn('Restore backup','recover','Import','wide')+btn('Try Orbit tutorial','demo','Orbit','wide')+hr+
 '<p>Open a project and choose Organize to set a cover, tags, collection and favourite.</p><p>Drag a card onto another to reorder. In Board, drop into a stage. Archive from Data & backups.</p>'+
 heading('Recently opened')+(prefs.recent||[]).map(id=>catalog.find(x=>x.id===id&&!x.archived&&!x.privateProject)).filter(Boolean).slice(0,6).map(p=>row(p.name,p.tasks+' tasks','open:'+p.id,p.icon||'Orbit')).join('')]
}
function dna(){
 const m=confirmed(),done=m.filter(x=>x.category==='Completed').length,total=tasks().length+done
 const old=m.filter(x=>Date.now()-Date.parse(x.date)>90*86400000)
 const by=new Map(),reverted=new Map()
 for(const e of project.log)if(Array.isArray(e.reversions))for(const pair of e.reversions){
  if(Array.isArray(pair)&&typeof pair[0]==='string'&&Number.isSafeInteger(pair[1]))reverted.set(pair[0],(reverted.get(pair[0])||0)+pair[1])
 }
 for(const x of records){
  if(!active(x)&&x.status!=='archived')continue
  const src=x.provider||'Manual',a=by.get(src)||{done:0,decisions:0,issues:0,retired:0,tokens:0}
  if(x.status==='archived')a.retired++
  else if(x.category==='Completed')a.done++
  else if(x.category==='Decision')a.decisions++
  else if(x.category==='Issue')a.issues++
  if(x.category==='Conversation')a.tokens+=Math.ceil((x.length||0)/3.6)
  by.set(src,a)
 }
 const gap=['Requirement','Architecture','Reference','Decision'].filter(k=>!m.some(x=>x.category===k))
 return [title('Project DNA',project.name+' · '+stamp())+
 '<div class="cover">'+art()+'<div class="cap">Suggested next step</div><h2>'+esc(conflicts().length?'Resolve '+conflicts()[0].key:display(nextTask()||{text:'Capture a checkpoint'}))+'</h2><p>'+done+' of '+total+' tracked tasks complete · '+esc(conversations()[0]?.provider||'No assistant yet')+'</p></div>'+
 actions(btn('Resume in Claude','xresume:Claude','Send','primary'),btn('Codex','xresume:Codex'),btn('ChatGPT','xresume:ChatGPT'),btn('Gemini','xresume:Gemini'))+
 heading('Activity','Compare revisions','xdiff')+heat()+
 ['Architecture','Requirement','Decision','Constraint','Preference','Reference'].map(c=>{const list=m.filter(x=>x.category===c);return list.length?heading(c)+list.slice(0,8).map(memoryRow).join(''):''}).join('')+
 heading('Assistant comparison')+'<p>Based on recorded sources. Reverted counts confirmed records replaced by timeline restores. Input tokens are estimates.</p>'+
 [...by].map(([k,a])=>row(k,a.done+' completed · '+a.decisions+' decisions · '+a.issues+' issues · '+a.retired+' archived · '+(reverted.get(k)||0)+' reverted · ~'+a.tokens+' input tokens','sessions','MessagesSquare')).join(''),
 health()+hr+heading('Documentation gaps')+'<p>'+esc(gap.join(' · ')||'Core areas covered')+'</p>'+heading('Review after 90 days')+(old.slice(0,12).map(memoryRow).join('')||tag('No stale records'))]
}
function refreshLibrary(){
 if(page!=='projects')return
 const q=$('#projectQuery'),pos=q?.selectionStart
 draw(true)
 if(pos!=null)$('#projectQuery')?.setSelectionRange(pos,pos)
}
let searchDelay,dragID=''
document.addEventListener('input',e=>{
 if(e.target.id==='projectQuery'){libraryState.query=e.target.value;libraryState.offset=0;clearTimeout(searchDelay);searchDelay=setTimeout(refreshLibrary,120)}
})
document.addEventListener('change',e=>{
 if(['libFilter','libSort'].includes(e.target.id)){libraryState[e.target.id==='libSort'?'sort':'filter']=e.target.value;libraryState.offset=0;refreshLibrary()}
})
document.addEventListener('dragstart',e=>{
 dragID=e.target.closest('[data-card]')?.dataset.card||''
 if(dragID)e.dataTransfer.setData('text/plain',dragID)
})
document.addEventListener('dragend',()=>dragID='')
document.addEventListener('drop',e=>{
 if(!dragID||page!=='projects')return
 e.preventDefault();e.stopImmediatePropagation()
 const id=dragID,stage=e.target.closest('[data-stage]')?.dataset.stage,other=e.target.closest('[data-card]')?.dataset.card
 dragID=''
 run(async()=>{
  valid(stages.includes(stage)||!stage&&other&&other!==id,'Drop onto another card or active stage.')
  valid(!protectedProject(id))
  const p=await call('load',{id}),m=detailsOf(p)
  if(stage)m.stage=stage
  else{
   const order=[...document.querySelectorAll('[data-card]')].map(x=>catalog.find(c=>c.id===x.dataset.card)).filter(x=>x.id!==id)
   const idx=order.findIndex(x=>x.id===other)
   const next=order[idx].order||-Number(order[idx].updated)
   m.order=idx?((order[idx-1].order||-Number(order[idx-1].updated))+next)/2:next-1
   libraryState.sort='Manual'
  }
  const rows=await snapshot(branch(p).head,p),updated={...p,meta:m}
  updated.seq=await call('save',{project:updated,items:[],summary:summary(updated,rows)})
  if(project?.id===id)project=updated
  await refresh();draw(true)
 })
},true)
function wireList(){
 const box=$('#longList'),rows=$('#visibleRows'),{all,card,limit}=buffer.virtual
 let prev=0
 box.onscroll=()=>{
  const first=Math.min(all.length-limit,Math.max(0,Math.floor(box.scrollTop/92)-4))
  if(first===prev)return
  prev=first
  rows.style.top=first*92+'px'
  rows.innerHTML=all.slice(first,first+limit).map(card).join('')
 }
}
