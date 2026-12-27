'use strict'
const app=$('#app'),modal=$('dialog')
Object.assign(titles,{toCodex:'Continue with Codex',summary:'Summarize project',latest:'Open latest session',recall:'Find related context',snapshot:'Create context snapshot',proposals:'Find unreviewed memories',widths:'Reset widths'})
let toastTimer
function flash(s){clearTimeout(toastTimer);$('[role=status]').textContent=s;toastTimer=setTimeout(()=>$('[role=status]').textContent='',3500)}
function report(error){
 const s=String(error.message||error).slice(0,320)
 if(modal.open){
  let msg=$('#problem')
  if(!msg){msg=document.createElement('p');msg.id='problem';msg.className='warn';modal.append(msg)}
  msg.textContent=s;msg.scrollIntoView({block:'nearest'})
 }else flash(s)
}
function popup(name,html){
 if(modal.open)modal.close()
 modal.innerHTML='<div class="flex"><h2>'+esc(name)+'</h2>'+push+btn('','close','X','ghost')+'</div>'+html
 modal.showModal();modal.querySelector('input:not([type=checkbox]),textarea')?.focus()
}
const value=id=>$('#'+id)?.value?.trim()||''
function appearance(){
 document.body.classList.toggle('economy',effectiveMode()!=='Intelligent')
 document.body.classList.toggle('dark',prefs.theme==='dark'||prefs.theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)
 for(const k of ['rail','right'])document.documentElement.style.setProperty('--'+k,prefs[k]+'px')
}
function draw(keep=false){
 const prev=document.activeElement
 const focus=prev?.dataset?.do,focusID=prev?.id
 const pos=['nav','article','aside','.work'].map(q=>$(q)?.scrollTop||0)
 appearance()
 const [left,right]=page==='home'?homeView():page==='projects'?studioLibrary():page==='dna'?dna():page==='welcome'?welcome():page==='import'?importView():page==='handoff'?handoffScreen():page==='conflict'?conflictView():page==='timeline'?timelineView():page==='branch'?branchView():page==='recall'?recallView():page==='ai'?analysisView():['settings','data','privacy','help'].includes(page)?settingsView():memoryView()
 const context=has()?'<div class="crumb"><span class="clip">'+esc(project.name)+'</span><span class="sep">/</span><span class="pageName clip">'+titles[page]+'</span></div>'+btn(branch().name.slice(0,15),'branch','GitBranch','ghost hideSmall'):'<b>'+titles[page]+'</b>'
 app.innerHTML=navigation()+'<main><header>'+btn('','sidebar','PanelLeft','ghost')+context+push+btn('','theme',document.body.classList.contains('dark')?'Sun':'Moon','ghost')+(has()?btn('Import','import','Plus')+btn('Continue with AI','handoff','ArrowUpRight','primary'):btn('New project','new','Plus','primary'))+btn('','inspector','PanelRight','ghost')+'</header><div class="work"><article><div class="content">'+left+'</div></article><aside>'+right+'</aside></div><div class="foot"><span class="dot"></span>'+esc(prefs.provider)+' · Local library '+push+(has()?'<span class="clip">'+esc(stamp())+'</span>':'')+I('Check')+' Saved on this Mac</div></main><div class="drag" id="leftGrip"></div><div class="drag" id="rightGrip"></div>'
 if(page==='projects'&&buffer.virtual)wireList()
 if(keep)['nav','article','aside','.work'].forEach((q,i)=>$(q).scrollTop=pos[i])
 if(keep&&focusID)document.getElementById(focusID)?.focus({preventScroll:true})
 else if(focus)Array.from(app.querySelectorAll('button')).find(e=>e.dataset.do===focus)?.focus({preventScroll:true})
}
function go(p){
 valid(!workPages.includes(p)||has(),'Open an active project first.')
 resetView();page=p
 document.body.classList.remove('closeSide')
}
function newForm(edit){
 popup(edit?'Edit project':'New project',field('Project name','projectName',edit?project.name:'')+field('Summary and objective','objective',edit?project.goal:'','area')+
 '<p>Project details are always included in handoffs. Avoid sensitive information.</p>'+actions(btn(edit?'Save details':'Create project',edit?'updateProject':'create','Check','primary'),edit?btn('Data & backups','data','Database'):''))
}
function readImportDraft(){
 if(page==='import'&&$('#sourceText')){
  const entry=buffer.entries?.[buffer.index||0]||buffer
  entry.name=value('sourceName');entry.text=$('#sourceText').value;buffer.provider=value('provider');buffer.plain=$('#plain').checked
 }
}
function selectedData(ref){const x=matching(ref);valid(x,'Record missing on this branch.');return x}
async function act(cmd){
 let [key,id,z]=cmd.split(':'),x=matching(id)
 if(key.startsWith('x'))return studioAction(key,id,z)
 let keep=false
 const form=['create','updateProject','store','ingest','confirmDelete','restore','createBranch','apply','expand','confirmBackup','confirmSample','confirmArchive','confirmRecovery']
 if(!form.includes(key))modal.close()
 if(['home','projects','settings','privacy','help','welcome',...workPages].includes(key)){go(key)}
 else switch(key){
 case 'close':return
 case 'sidebar':document.body.classList.toggle('closeNav');return
 case 'inspector':
  if(innerWidth<=980){document.body.classList.remove('closeSide');$('aside').scrollIntoView()}
  else document.body.classList.toggle('closeSide')
  return
 case 'theme':
  readImportDraft();if(page==='ai')buffer.prompt=value('prompt')
  await configure({theme:document.body.classList.contains('dark')?'light':'dark'});keep=true;break
 case 'quit':await call('quit');return
 case 'search':commands();return
 case 'new':newForm(false);return
 case 'editProject':newForm(true);return
 case 'create':case 'updateProject':{
  const name=requireText(value('projectName'),'Project name'),goal=value('objective')
  valid(name.length<=180&&goal.length<=10000&&!risks(name+' '+goal),'Check name length, summary or sensitive details.')
  if(key==='create')await create(name,goal)
  else{
   const prev=records.find(x=>x.method==='Project setup'&&x.category==='Objective'&&x.text===project.goal)
   const edits=prev&&goal!==project.goal?[entity('Objective',goal,{...prev,text:goal||prev.text,status:goal?prev.status:'archived'})]:[]
   const p=evolve({...project,name,goal},'Project details changed',edits)
   await persist(p,edits)
  }
  modal.close();break
 }
 case 'demo':popup('Create tutorial project?','<p>Orbit is a fictional sample with a conflicting timeout. It stays in your library until deleted.</p>'+btn('Create sample','confirmSample','Orbit','primary'));return
 case 'confirmSample':await create('Orbit · Tutorial','Connect a Mac and Android tablet over Wi-Fi.',demonstration());modal.close();break
 case 'open':await openProject(id);if(project.archived){page='data';buffer.size=await call('size')}break
 case 'data':go('data');buffer.usage=await call('usage');buffer.size=await call('size');break
 case 'archive':popup(project.archived?'Restore project?':'Archive project?', '<p>'+esc(project.name)+' stays in this library with all history.</p>'+btn('Confirm','confirmArchive','Check','primary'));return
 case 'confirmArchive':await persist({...project,archived:!project.archived});modal.close();if(project.archived){await leaveVault('');project=null;records=[];await configure({last:''});go('projects')}else go('home');break
 case 'delete':popup('Delete this project?', '<p>This permanently removes all sources, handoffs and branches from this Mac’s library. Type <b>'+esc(project.name)+'</b> to confirm.</p>'+field('Project name','confirm')+btn('Delete permanently','confirmDelete','','danger'));return
 case 'confirmDelete':
  valid(value('confirm')===project.name,'The name must match exactly.')
  await call('delete',{id:project.id,seq:project.seq});modal.close();project=null;records=[];await refresh();await configure({last:''});go('projects');break
 case 'backup':popup('Export private archive?','<p>Includes full imported text, archived data and historical values. This JSON file is unencrypted and may contain sensitive information. Only save it somewhere private.</p>'+btn('Choose destination','confirmBackup','Download','primary'));return
 case 'confirmBackup':{
  const text=await call('backup',{id:project.id})
  if(await call('write',{name:'Continuum-'+project.id.slice(0,8)+'.json',text}))flash('Full archive saved.')
  modal.close();return
 }
 case 'recover':{
  const input=await call('read',{type:'backup'});if(!input)return
  const data=await call(JSON.parse(input.text).format==='continuum-aes-1'?'openBackup':'unpack',{text:input.text});validateBackup(data)
  buffer.archive=data
  popup('Restore into a new project?',info('Project',data.project.name)+info('Revisions',data.project.log.length)+info('Branches',data.project.branches.length)+(data.restoreTicket?tag('Restored project uses the backup password'):tag('Restores without encryption','amber'))+'<p>Checksum verified. Restore only archives you trust. Existing projects will remain unchanged.</p>'+btn('Restore','confirmRecovery','History','primary'));return
 }
 case 'confirmRecovery':await recover(buffer.archive);modal.close();break
 case 'file':await inputFile(await call('read'));return
 case 'stage':stage();return
 case 'ingest':{
  const {name,text,provider}=buffer.staged
  const count=await ingest(name,text,provider)
  modal.close();flash(count+' proposals · Review before use');break
 }
 case 'proposals':go('memory');buffer.status='Review';break
 case 'source':case 'record':{
  x=selectedData(id)
  if(key==='source'||!['memory','sessions','decisions','exports'].includes(page))go(x.category==='Conversation'?'sessions':x.category==='Handoff'?'exports':'memory')
  selected=id;buffer.status='All';buffer.category='All';keep=true;document.body.classList.remove('closeSide');break
 }
 case 'read':await readItem(selectedData(id));return
 case 'expand':$('#reader').textContent=buffer.read.text;modal.querySelector('[data-do=expand]').remove();return
 case 'add':case 'addtask':case 'from':popup('Add memory',editForm(null,key==='addtask'?'Task':'Fact',id));return
 case 'edit':popup('Edit memory',editForm(selectedData(id)));return
 case 'store':await saveForm(id);break
 case 'moreitems':buffer.take=(buffer.take||90)+90;draw(true);document.querySelectorAll('aside details')[1].open=true;return
 case 'more':buffer.take=(buffer.take||60)+80;keep=true;break
 case 'pin':case 'hide':case 'unhide':case 'task':{
  const old=await full(selectedData(id))
  const item=entity(old.category,old.text,old)
  if(key==='pin')item.pinned=!old.pinned
  if(key==='hide'){item.beforeArchive=old.status;item.status='archived'}
  if(key==='unhide')item.status=conflictFor(item)?'proposed':flags.includes(old.beforeArchive)?old.beforeArchive:'proposed'
  if(key==='task')item.category=old.category==='Task'?'Completed':'Task'
  await commit(({pin:'Pin changed',hide:'Record archived',unhide:'Record restored',task:'Task updated'})[key],[item])
  keep=true;break
 }
 case 'resolve':go('conflict');selected=id;break
 case 'approve':case 'accept':case 'reject':case 'alternative':case 'deferred':
  await resolve(selectedData(id),({approve:'confirmed',reject:'rejected'})[key]||key)
  if(page==='conflict')go(conflicts().length&&key!=='deferred'?'conflict':'home')
  else{selected=proposals()[0]?.ref||id;keep=true}
  flash('Saved in v'+revision);break
 case 'copy':case 'save':case 'instructions':await exportDraft(key);if(modal.open)return;break
 case 'apply':
  valid(buffer.preview===buildDraft(buffer).text,'The draft changed. Review it again.')
  if(await call('append')){await trackExport(buffer.preview,'Instruction file');go('exports');flash('Reviewed addition written.')}
  modal.close();break
 case 'summary':case 'toCodex':go('handoff');initDraft();if(key==='summary'){buffer.mode='Quick';buffer.include=[...presets.Quick]}break
 case 'time':await chooseTime(+id);keep=page==='timeline';document.body.classList.remove('closeSide');break
 case 'past':{
  const snap=buffer.rows||records,item=snap.find(i=>i.id===id)
  valid(item);await readItem(item);modal.querySelector('[data-do^="from:"]')?.remove();return
 }
 case 'morepast':buffer.historyTake=(buffer.historyTake||50)+50;keep=true;break
 case 'snapshot':await commit('Manual snapshot',[],{kind:'snapshot'});go('timeline');break
 case 'restore':popup('Restore v'+historical+'?', '<p>Create a new revision on '+esc(branch().name)+' using the selected context. All later versions remain accessible.</p>'+btn('Restore as new revision','confirmRestore','History','primary'));return
 case 'confirmRestore':await restore(historical);go('timeline');flash('Restored to v'+revision);break
 case 'fork':popup('Branch from '+stamp(),field('New branch','branchName')+btn('Create branch','createBranch','GitBranch','primary'));return
 case 'createBranch':await fork(value('branchName').slice(0,150));modal.close();break
 case 'switch':await switchBranch(id);go('home');break
 case 'compare':compare=id;buffer.rows=await snapshot(project.branches.find(b=>b.id===id).head);break
 case 'merge':await merge();flash('Merged. Competing edits require review.');break
 case 'hit':await searchHit(id,z);return
 case 'locate':await openProject(id);await chooseTime(+z);break

 case 'widths':await configure({rail:224,right:318});break
 case 'key':case 'removeKey':
  if(await call('key',{...modelForm(),action:key==='key'?'save':'remove'}))flash('Keychain updated.')
  return
 case 'models':
  buffer.models=await call('model',{provider:'Ollama',task:'models'})
  if(!buffer.models.length)flash('No installed models returned.')
  break
 case 'configure':{
  const form=modelForm(),shortcut=value('shortcut')
  if(form.provider!=='Offline')requireText(form.model,'Model')
  await call('hotkey',{key:shortcut})
  await configure({...form,theme:value('appearance'),shortcut});flash('Preferences saved.');break
 }
 case 'latest':valid(conversations().length,'Import a conversation first.');await readItem(conversations()[0]);return
 case 'recall':go('recall');break
 case 'findRelated':await related();break
 case 'analyze':await analyze(selectedData(id));break
 case 'ask':{
  const text=redact(requireText(value('prompt'),'Prompt'))
  buffer.prompt=text
  buffer.result=redact(await call('model',{provider:prefs.provider,endpoint:prefs.endpoint,model:prefs.model,text}));break
 }
 case 'propose':{
  const x=buffer.source
  let rows=extract({...x,text:buffer.result})
  if(!rows.length)rows=[entity('Fact',buffer.result.slice(0,16000),{source:x.ref,status:'proposed',provider:x.provider})]
  rows.forEach(item=>{item.method=prefs.provider+' · '+prefs.model;item.note='Model suggestion. Verify against the original source.'})
  await commit('Model suggestions',rows);go('memory');buffer.status='Review';break
 }
 default:throw Error('Unknown action.')
 }
 draw(keep)
 if(['time','record','source'].includes(key)&&innerWidth<=980)$('aside').scrollIntoView()
}
async function run(fn){
 if(working)return
 working=true
 document.body.setAttribute('aria-busy','true')
 const timer=setTimeout(()=>{document.body.classList.add('busy')},240)
 try{await fn()}catch(e){report(e)}
 finally{clearTimeout(timer);document.body.classList.remove('busy');working=false;document.body.removeAttribute('aria-busy')}
}
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-do]')
 if(target&&!target.disabled)run(()=>act(target.dataset.do))
})
document.addEventListener('change',e=>{
 const x=e.target,k=x.id,v=x.value
 if(working)return
 if(x.dataset.task)return run(()=>act('task:'+x.dataset.task))
 if(modal.open)return
 if(k==='entry'){buffer.index=Number(v);buffer.provider=value('provider');buffer.plain=$('#plain').checked}
 else if(k==='statusFilter')buffer.status=v
 else if(k==='categoryFilter')buffer.category=v
 else if(k==='aiProvider'){buffer.ai=v;buffer.models=[]}
 else if(page==='handoff'){
  if(k==='mode'){buffer.include=[...presets[v]];buffer.mode=v;buffer.omit=[]}
  else if(k==='budget')buffer.budget=Math.max(1,Math.min(500000,Math.floor(+v||1)))
  else if(k.startsWith('cat')){buffer.mode='Custom';buffer.include=categories.filter((c,i)=>$('#cat'+i)?.checked)}
  else if(k.startsWith('omit')){const ref=k.slice(4);buffer.omit=x.checked?buffer.omit.filter(r=>r!==ref):buffer.omit.concat(ref)}
  else if(['verbatim','goal','custom','format','dest','evidence','redact'].includes(k))buffer[k]=x.type==='checkbox'?x.checked:v
  else return
 }else return
 const open=Array.from(document.querySelectorAll('aside details')).map(e=>e.open)
 draw(true);document.querySelectorAll('aside details').forEach((d,i)=>d.open=!!open[i])
})
document.addEventListener('keydown',e=>{
 if(!(e.metaKey||e.ctrlKey))return
 const cmd={k:'search',n:'new',i:'import',enter:'handoff'}[e.key.toLowerCase()]
 if(cmd&&!modal.open){e.preventDefault();run(()=>act(cmd))}
})
for(const event of ['dragover','drop'])document.addEventListener(event,e=>{
 e.preventDefault()
 if(event!=='drop'||!has()||modal.open)return
 run(async()=>{
  const files=e.dataTransfer.files
  valid(files.length===1&&files[0].size<=8000000,'Drop one UTF-8 document up to 8 MB.')
  const text=await files[0].text()
  valid(!text.includes('\ufffd'),'Choose a valid UTF-8 text document.')
  await inputFile({text,name:files[0].name})
 })
})
document.addEventListener('pointerdown',e=>{
 if(!e.target.matches('.drag'))return
 const left=e.target.id==='leftGrip',k=left?'rail':'right'
 let width=prefs[k]
 document.body.classList.add('resizing')
 document.onpointermove=event=>{
  width=left?Math.min(285,Math.max(190,event.clientX)):Math.min(400,Math.max(270,innerWidth-event.clientX))
  document.documentElement.style.setProperty('--'+k,width+'px')
 }
 document.onpointerup=()=>{
  document.onpointermove=null;document.onpointerup=null;document.body.classList.remove('resizing')
  run(()=>configure({[k]:width}))
 }
})
matchMedia('(prefers-color-scheme:dark)').onchange=appearance
async function boot(){
 prefs={...defaults,...await call('settings')}
 power=await call('power');libraryState.view=prefs.view||'Grid';await refresh()
 if(catalog.some(p=>p.id===prefs.last&&!p.archived&&!p.protected))await openProject(prefs.last)
 else page=catalog.length?'projects':'welcome'
 draw()
 if(prefs.shortcut!=='Off')await call('hotkey',{key:prefs.shortcut})
}
window.ready=boot().catch(e=>{report(e);if(!app.innerHTML)app.textContent='Could not open the library. '+e.message})

