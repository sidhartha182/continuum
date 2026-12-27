let log=[]
try{
 await window.ready
 const ok=(v,k)=>{if(!v)throw Error('Failure: '+k);log.push('✓ '+k)}
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 async function click(k){
  const e=document.querySelector('[data-do="'+k+'"]')
  if(!e)throw Error('Missing control '+k+', '+document.body.innerText.slice(-200))
  e.click();while(working)await wait(15)
  if(document.querySelector('#problem'))throw Error(document.querySelector('#problem').innerText)
 }
 const set=(id,v)=>{document.getElementById(id).value=v}
 ok(page==='welcome','First run')
 await click('new');set('projectName','Lighthouse');set('objective','Build offline');await click('create')
 const first=project.id
 await click('import')
 set('sourceName','Architecture discussion')
 set('sourceText','User: Decision: Database = Firebase\nConstraint: Local storage\nTask: verify backup\nAPI_KEY=DEMO_VALUE_12345\n<script>throw Error("untrusted")</script>')
 await click('stage')
 ok(!modal.innerText.includes('DEMO_VALUE_12345'),'Import masked')
 await click('ingest')
 ok(proposals().length===3,'Rule extraction')
 for(let x of proposals())await resolve(x,'confirmed')
 const before=revision
 const c=conversations()[0]
 ok((await full(c)).text.includes('<script>'),'Round trip inert markup')
 await ingest('Change','Decision: Database = Supabase','Claude')
 ok(conflicts().length===1&&confirmed().some(x=>x.text==='Firebase'),'Proposal does not overwrite')
 await act('conflict');await click('accept:'+selected)
 ok(confirmed().some(x=>x.text==='Supabase')&&!confirmed().some(x=>x.text==='Firebase'),'Resolve')
 await act('handoff')
 ok(buildDraft(buffer).text.includes('Supabase')&&!buildDraft(buffer).text.includes('Firebase'),'Current context only')
 await trackExport(buildDraft(buffer).text,'Synthetic test')
 ok(!stale(handoffRows()[0]),'Fresh export')
 const main=project.branch
 await fork('Experimental')
 await commit('Test',[entity('Decision','Native only',{key:'Shell'})])
 const exp=project.branch
 await switchBranch(main)
 ok(!records.some(x=>x.text==='Native only'),'Branch isolation')
 await act('branch');await act('compare:'+exp)
 const checkMerge=document.querySelector('[id^=merge]');checkMerge.checked=true
 await act('merge')
 ok(confirmed().some(x=>x.text==='Native only'),'Selective merge')
 ok(stale(handoffRows()[0]),'Stale export')
 await restore(before)
 ok(confirmed().some(x=>x.text==='Firebase')&&project.log.length>before,'Non-destructive restore')
 const searchRows=await call('search',{id:first,q:'Supabase'})
 ok(searchRows.length>0,'FTS5 includes history')
 let data=await call('backup',{id:first})
 let backup=await call('unpack',{text:data})
 let failure=false
 try{await call('unpack',{text:data.replace('Firebase','Replaced')})}catch(e){failure=true}
 ok(failure,'Corrupt archive refused')
 await recover(backup)
 ok(project.id!==first&&conversations().length===1&&project.branches.length===2,'Restore into fresh ID')
 await openProject(project.id)
 ok(confirmed().some(x=>x.text==='Firebase'),'Reopen branch')
 await call('delete',{id:project.id,seq:project.seq})
 ok(!(await call('search',{id:project.id,q:'Firebase'})).length,'Search purge')
 await openProject(first)
 await call('delete',{id:project.id,seq:project.seq})
 await create('Orbit','Connect a Mac and Android tablet over Wi-Fi.',demonstration())
 ok(catalog.length===1,'Project list isolation')
 for(const to of ['light','dark']){
  await configure({theme:to})
  for(const k of ['home','memory','sessions','tasks','decisions','timeline','branch','conflict','handoff','exports','projects','data','settings','privacy','help','import']){
   await act(k)
   ok(document.querySelector('article').innerText.length>10,to+' '+k)
  }
 }
 await act('search');ok(modal.open,'Palette');modal.close()
 await act('home')
 await act('recall');set('intent','local Wi-Fi');await click('findRelated')
 ok(buffer.related.length>0,'Offline relevant records')
 await act('memory');await click('add')
 set('body','Review lifetimes');set('category','Task');await click('store:')
 const task=matching(selected);ok(task.category==='Task','Manual creation')
 await act('pin:'+task.ref);ok(matching(task.ref).pinned,'Pin')
 await act('task:'+task.ref);ok(matching(task.ref).category==='Completed','Completed')
 await act('edit:'+task.ref);set('body','Edited task');await click('store:'+task.ref)
 ok(matching(task.ref).text==='Edited task','Edited')
 await act('hide:'+task.ref);ok(!active(matching(task.ref)),'Archive record')
 await act('unhide:'+task.ref);ok(active(matching(task.ref)),'Restore record')
 await act('reject:'+conflicts()[0].ref)
 ok(!conflicts().length,'Keep existing')
 await ingest('Pairing note','Decision: Pairing timeout = 15 seconds','Claude')
 await act('alternative:'+conflicts()[0].ref)
 ok(records.some(x=>x.status==='alternative'),'Alternative')
 await ingest('Source','Decision: Pairing timeout = 10 minutes','Gemini')
 await act('deferred:'+conflicts()[0].ref)
 ok(conflicts()[0].status==='deferred','Deferred conflict')
 await act('branch');await fork('Study')
 const extra=project.branch
 await switchBranch(project.branches[0].id)
 await act('projects');await act('archive');await click('confirmArchive')
 ok(catalog[0].archived&&!project,'Archive')
 await act('open:'+catalog[0].id);await act('archive');await click('confirmArchive')
 ok(!project.archived&&project.branches.some(b=>b.id===extra),'Restore library item')
 await act('settings')
 await act('configure')
 ok((await call('settings')).theme==='dark','Preferences persist')
 let refused=false
 try{await call('save',{project:{...project,seq:0},items:[],summary:{}})}catch{refused=true}
 ok(refused,'Concurrent write refused')
 await act('data');ok(buffer.size>0,'Read library size')
 const large='User: testing a lengthy history.\n'.repeat(10000)
 await ingest('Large file',large,'Other')
 await openProject(project.id)
 ok(!conversations()[0].text&&(await full(conversations()[0])).text===large,'10k lines on demand')
 await act('delete');set('confirm',project.name);await click('confirmDelete')
 ok(!catalog.length,'Delete library item')
 await create('Orbit','Connect a Mac and Android tablet over Wi-Fi.',demonstration())
 await act('home');clearTimeout(toastTimer);document.querySelector('[role=status]').textContent='';await wait(260)
 async function shot(name){
   await wait(260)
   await call('capture',{name})
 }
 await configure({theme:'light'});await act('home');await shot('Workspace')
 await act('conflict');await shot('Conflict')
 await act('accept:'+selected);clearTimeout(toastTimer);document.querySelector('[role=status]').textContent='';await configure({theme:'dark'})
 await act('handoff');await shot('Handoff')
 await act('home');await wait(650)
 await configure({theme:'light'})
 const demoId=project.id
 await act('home');await act('xorganize')
 set('tags','Tablet, Mac');set('folder','Studio');$('#star').checked=true;$('#globals').checked=true;await act('xmeta')
 ok(catalog[0].star&&catalog[0].folder==='Studio','Project metadata')
 await act('xprefs');set('energy','Ultra Eco');set('shared','Preserve tablet layout');await act('xpersist')
 ok(document.body.classList.contains('economy'),'Ultra Eco')
 await act('xresume:Claude')
 ok(buildDraft(buffer).text.includes('Preserve tablet layout')&&buffer.dest==='Claude','Opted in preferences')
 await act('xportable');ok(buffer.portable&&buffer.mode==='Complete','Universal context')
 await act('dna');ok(document.querySelectorAll('.heat span').length===112,'Activity weeks')
 await shot('DNA')
 await act('xcheckpoint');ok(modal.innerText.includes('Completed:'),'Session prompt');modal.close()
 await act('xdiff');await act('xcompare');ok(modal.innerText.includes('Changes'),'Timeline comparison');modal.close()
 await act('data');ok(buffer.usage.length,'Storage dashboard')
 await act('privacy');ok(document.body.innerText.includes('Encrypt project'),'Privacy controls')
 await configure({energy:'Intelligent'})
 const fake=[]
 for(let [i,n] of ['Northwind','Ink Reader','Daylight','Pocket Studio','Quiet Timer','Continuum','Mochi'].entries()){
  await create(n,'Sample project '+n,[entity('Task','Review layout'),entity('Completed','Confirm design')])
  await persist({...project,meta:{stage:stages[i%4],icon:iconNames[i],hue:hues[i%5],folder:'Studio',privateProject:i===0}})
  fake.push(project.id)
 }
 let hits=await call('search',{q:'Northwind'})
 ok(!hits.length,'Private project absent from global FTS')
 await openProject(demoId);await act('projects')
 await act('xview:Grid');ok(document.querySelectorAll('[data-card]').length===8,'Grid');await shot('Grid')
 await act('xview:Board');ok(document.querySelectorAll('.lanes section').length===5,'Board');await shot('Board')
 await act('xview:List');ok(document.querySelector('.List'),'List')
 const realCatalog=catalog
 catalog=Array.from({length:420},(_,i)=>({...realCatalog[0],name:'Sample '+i,id:uid(),star:false}))
 draw()
 ok($('#longList')&&document.querySelectorAll('[data-card]').length===36,'Bounded list rendering')
 $('#longList').scrollTop=25000;$('#longList').onscroll()
 ok($('#visibleRows').innerText.includes('Sample 280'),'Scroll large library')
 catalog=realCatalog
 libraryState.query='Mochi';draw();ok(document.querySelectorAll('[data-card]').length===1,'Filter by name');libraryState.query=''
 await act('xview:Grid');await act('xlinks')
 ok(!modal.innerText.includes('Northwind'),'Private project excluded from relationships')
 $('#rel'+fake[1]).checked=true;await act('xsavelinks');await act('xbrowse:'+fake[1]);await act('xshare:0')
 ok(proposals().some(x=>x.method==='Related project'),'Explicit cross-project review')
 for(let id of fake){const p=await call('load',{id});await call('delete',{id,seq:p.seq})}
 await refresh()
 for(let i=0;i<12;i++)await commit('Test '+i,[entity('Fact','Synthetic '+i)])
 const beforeTrim=records.length
 await act('xretention');set('retain','10');set('trimName',project.name);await act('xtrim')
 await openProject(demoId);ok(records.length===beforeTrim&&project.log.length===10,'Prune keeps active records')
 validateBackup(await call('unpack',{text:await call('backup',{id:demoId})}))
 await configure({theme:'dark'});await act('home')
 return 'PASS '+log.length+' checks\n'+log.join('\n')
}catch(e){return log.join('\n')+'\n'+e.message+'\n'+e.stack+'\n'+document.body.innerText.slice(-250)}
