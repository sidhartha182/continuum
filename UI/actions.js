'use strict'
Object.assign(titles,{xclip:'Capture clipboard',xcodex:'Find Codex sessions',xgit:'Git snapshot',xcheckpoint:'End session checkpoint'})
function privacyPanel(){
 return actions(btn(power.lock?'Disable app lock':'Enable app lock','xlocktoggle','Lock'),btn('Lock now','xlock','Lock'))+
 '<p>Use Touch ID or your Mac password at launch. Lock now hides the window until authenticated. This is an interface lock.</p>'+
 (has()?heading(project.name)+(protectedProject(project.id)?tag('Encrypted · unlock with password'):actions(btn('Encrypt project','xprotect','ShieldCheck'),btn('Project privacy','xorganize','Lock'))):'')+
 '<p>Encrypted projects keep their names visible. Content search is unavailable for encrypted records. Protection does not erase existing exports or system backups.</p>'
}
function storagePanel(){
 const usage=buffer.usage||[]
 return '<details><summary>Storage by project</summary><p>Record payloads only. Library size also includes indexes, history and free pages.</p>'+usage.map(([id,count,bytes])=>info(catalog.find(p=>p.id===id)?.name||'Project',count+' records · '+(+bytes/1024).toFixed(1)+' KB')).join('')+'</details>'+
 actions(btn('Compact library','xcompact','Database'),btn('Removal guide','xremove','Trash2'))+
 (project?actions(btn('Encrypted backup','xbackup','ShieldCheck'),has()?btn('History retention','xretention','History'):''):'')
}
function quickAction(action,id,ai){
 run(async()=>{
  valid(!modal.open&&!['import','ai','handoff'].includes(page),'Finish your current draft first.')
  if(!action)return commands()
  valid(catalog.some(x=>x.id===id&&!x.archived&&!x.privateProject),'Open this project from the library.')
  if(project?.id!==id)await openProject(id)
  draw()
  await studioAction(action===1?'xresume':'xclip',ai)
 })
}
async function trimIdle(){
 if(working)return
 if(!modal.open){buffer.read=null;modal.innerHTML='';buffer.relatedItems=null}
 if(effectiveMode()!=='Intelligent'||document.hidden)await call('release')
}
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden)return trimIdle()
 power=await call('power');appearance()
})
function checkpoint(){
 return 'Summarize only this session for '+project.name+' on '+branch().name+'. Use one short line per item. Include verified changes and actual tests. Avoid secrets and raw logs. Reuse previous decision names.\nCompleted: applied change\nReference: relative file path\nDecision: field = agreed value and reason\nFact: test command and result\nIssue: known limitation\nQuestion: unresolved choice\nTask: next action and success criteria\nCurrent focus: '+(nextTask()?.text||project.goal).slice(0,240)
}
function showSessions(start=0){
 const list=sessionsIndex.slice(start,start+40)
 popup('Codex sessions',tag(sessionsIndex.length+' eligible files')+'<p>Newest first. Select one file to review its visible messages. Choose a narrower folder to find older sessions.</p>'+list.map((name,i)=>row(name,'Review before importing','xsession:'+(i+start),'FileText')).join('')+actions(start?btn('Previous','xsessions:'+(start-40)):'',start+40<sessionsIndex.length?btn('Next','xsessions:'+(start+40)):''))
}
function retentionPlan(keep){
 valid(project.branches.length===1,'Keep all history while a project has multiple branches.')
 valid(keep>0&&keep<project.log.length,'No older revisions to trim.')
 const cut=project.log.length-keep,log=project.log.slice(cut).map((e,i)=>({...e,parent:i,restored:undefined,merged:undefined}))
 log[0]={...log[0],changes:[...manifest(cut+1)],title:'Retained baseline'}
 return {...project,log,branches:[{...branch(),head:keep}],trimmed:now()}
}
async function studioAction(k,id,z){
 const m=project?detailsOf(project):{}
 switch(k){
 case 'xpanel':return call('panel')
 case 'xview':libraryState.view=id;libraryState.offset=0;await configure({view:id});break
 case 'xpage':libraryState.offset+=Number(id)*(effectiveMode()==='Ultra Eco'?16:36);break
 case 'xorganize':return popup('Organize '+project.name,metaForm())
 case 'xmeta':{
  for(const key of ['folder','tags'])m[key]=value(key).slice(0,160)
  m.stage=value('stageName');m.icon=value('mark');m.hue=value('hue')
  for(const key of ['star','privateProject','globals'])m[key]=$('#'+key).checked
  await persist({...project,meta:m});break
 }
 case 'xprefs':return popup('Performance & shared preferences',select('Energy mode',['Intelligent','Eco','Ultra Eco'],prefs.energy,'energy')+'<p>Intelligent follows Low Power Mode. Eco disables visual effects and releases idle database cache. Ultra Eco also uses smaller result pages. No periodic scans.</p>'+check('Clear unchanged handoff clipboard after 60 seconds','clear',prefs.clear)+field('Shared preferences · only for opted-in projects','shared',prefs.shared,'area')+'<p>Stored in local settings without encryption. Choose Organize to include these in individual projects.</p>'+btn('Save','xpersist','Check','primary'))
 case 'xpersist':{
  const shared=value('shared')
  valid(!risks(shared)&&shared.length<4001,'Remove secrets or shorten your preferences.')
  await configure({energy:value('energy'),shared,clear:$('#clear').checked});break
 }
 case 'xlocktoggle':if(await call('toggleLock',{enabled:!power.lock}))power=await call('power');break
 case 'xlock':return call('lock')
 case 'xprotect':return popup('Encrypt this project?', '<p>Export a private backup first. This permanently enables password protection for contents, including history. The name remains visible and full-text search is disabled. A lost password cannot be reset.</p>'+btn('Set a password','xencrypt','Lock','primary'))
 case 'xencrypt':await call('protect',{id:project.id,seq:project.seq});project.seq++;await refresh();flash('Project contents encrypted.');break
 case 'xbackup':{
  const text=await call('sealBackup',{id:project.id})
  if(await call('write',{text,name:'Continuum-private.json'}))flash('Encrypted backup saved.')
  return
 }
 case 'xcompact':await call('compact');return act('data')
 case 'xremove':return popup('Remove local data','<p>1. Export each project you want to keep. Verify the backups.</p><p>2. Remove provider keys under Appearance & models. Disable the app lock.</p><p>3. Use Delete project for individual projects. To erase the entire library, quit, then trash ~/Library/Application Support/Continuum in Finder.</p><p>4. Trash Continuum.app and any exported files you no longer need. System backups and preferences can persist.</p>'+actions(btn('Settings','settings'),btn('Quit','quit')))
 case 'xretention':return popup('Trim revision history',info('Current revisions',project.log.length)+select('Keep most recent revisions',['10','30','100','300'],'30','retain')+'<p>Single-branch projects only. Permanently removes older revisions and unused record versions. The first retained revision becomes a baseline. Current sources remain. Export a backup first. Type your project name to confirm.</p>'+field('Project name','trimName')+btn('Trim history','xtrim','','danger'))
 case 'xtrim':{
  valid(value('trimName')===project.name,'Project name must match.')
  const p=retentionPlan(+value('retain'))
  p.seq=await call('save',{project:p,summary:summary(p,records),items:[],prune:true})
  project=p;resetView();await refresh();modal.close();return act('timeline')
 }
 case 'xresume':go('handoff');initDraft();buffer.dest=id;break
 case 'xportable':go('handoff');initDraft();Object.assign(buffer,{mode:'Complete',dest:'Custom AI',custom:'Any assistant',budget:12000,include:[...categories],portable:true});break
 case 'xcheckpoint':return popup('End this session','<p>Paste this request into your current assistant, then import its reply on this branch.</p><pre>'+esc(redact(checkpoint()))+'</pre>'+btn('Snapshot & copy request','xcopycheck','Copy','primary'))
 case 'xcopycheck':await commit('End of session',[],{kind:'snapshot'});await call('copy',{text:redact(checkpoint()),clear:prefs.clear});flash('Checkpoint saved and request copied.');break
 case 'xclip':{
  const t=await call('clipboard');go('import');buffer={name:'Clipboard · '+date(now()),text:t,provider:'Other'};break
 }
 case 'xcodex':{
  const list=await call('discover');if(!list)return
  sessionsIndex=list;return showSessions()
 }
 case 'xsessions':return showSessions(+id)
 case 'xsession':{
  const file=await call('session',{index:+id}),entries=parseInput(file.text,file.name,false)
  go('import');buffer={entries,provider:'Codex',index:0};break
 }
 case 'xgit':case 'xchoosegit':{
  const data=await call('git',{id:project.id,choose:k==='xchoosegit'})
  if(!data)return
  go('import');buffer={name:'Git · '+data.name,text:redact(data.text),provider:'Document',git:true};break
 }
 case 'xlinks':{
  const possible=catalog.filter(x=>x.id!==project.id&&!x.archived&&!x.privateProject)
  return popup('Related projects','<p>Select related workspaces. Import approved records individually as proposals. No automatic sharing.</p>'+possible.map(x=>actions(check(x.name,'rel'+x.id,m.links.includes(x.id)),m.links.includes(x.id)?btn('Browse','xbrowse:'+x.id):'')).join('')+btn('Save links','xsavelinks','Check','primary'))
 }
 case 'xsavelinks':m.links=catalog.filter(x=>$('#rel'+x.id)?.checked).map(x=>x.id);await persist({...project,meta:m});return studioAction('xlinks')
 case 'xbrowse':{
  valid(m.links.includes(id)&&catalog.some(x=>x.id===id&&!x.archived&&!x.privateProject))
  const p=await call('load',{id}),items=(await snapshot(branch(p).head,p)).filter(x=>active(x)&&categories.includes(x.category))
  buffer.relatedItems=items;buffer.relatedName=p.name
  return popup(p.name+' · '+branch(p).name,items.map((x,i)=>row(display(x).slice(0,200),x.category+' · propose in '+project.name,'xshare:'+i,'Plus')).join('')||'<p>No confirmed notes.</p>')
 }
 case 'xshare':{
  const x=buffer.relatedItems[+id]
  await commit('Shared note',[entity(x.category,x.text,{key:x.key,provider:x.provider,status:'proposed',note:'Copied from '+buffer.relatedName,method:'Related project'})]);go('memory');break
 }
 case 'xdiff':{
  const opts=project.log.map((e,i)=>[String(i+1),'v'+(i+1)+' · '+date(e.date)+' · '+e.title.slice(0,50)]).reverse()
  return popup('Compare history',select('From',opts,String(Math.max(1,revision-1)),'before')+select('To',opts,String(revision),'after')+btn('Compare','xcompare','History','primary'))
 }
 case 'xcompare':{
  const a=+value('before'),b=+value('after'),old=new Map((await snapshot(a)).map(x=>[x.ref,x])),fresh=new Map((await snapshot(b)).map(x=>[x.ref,x]))
  const diff=[]
  for(const ref of new Set([...old.keys(),...fresh.keys()])){
   const x=old.get(ref),y=fresh.get(ref)
   const describe=r=>r?esc(r.provider+' · '+r.status+' · '+display(r)):'—'
   if(x?.id!==y?.id)diff.push('<section class="quote">'+tag(x?y?'Changed':'Removed':'Added')+'<p>'+describe(x)+'</p><strong>'+describe(y)+'</strong></section>')
  }
  return popup('v'+a+' → v'+b,info('Changes',diff.length)+diff.join('')+btn('Compare again','xdiff'))
 }
 default:throw Error('Unknown action')
 }
 modal.close();draw()
}
