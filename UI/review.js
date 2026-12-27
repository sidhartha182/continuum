'use strict'
function inspect(x){
 if(!x)return health()
 const source=matching(x.source),special=['Conversation','Handoff'].includes(x.category),candidate=['proposed','deferred'].includes(x.status)
 const at=project.log.findIndex(e=>e.changes.some(c=>c[1]===x.id))+1
 return '<h3>'+I('ScanText')+' Record inspector</h3>'+tag(x.category)+ ' '+tag(x.status,active(x)?'gray':'amber')+
 '<div class="quote">'+esc(display(x))+'</div>'+
 (special?actions(btn('Read','read:'+x.ref,'FileText','primary'),x.category==='Conversation'?btn('Add memory','from:'+x.ref,'Plus'):btn('Build new','handoff')):'')+
 (x.category==='Conversation'&&prefs.provider!=='Offline'?btn('Analyze with model','analyze:'+x.ref,'Waypoints','wide'):'')+
 (candidate?actions(conflictFor(x)?btn('Resolve','resolve:'+x.ref,'GitPullRequest','primary'):btn('Approve','approve:'+x.ref,'Check','primary'),btn('Reject','reject:'+x.ref)):'')+
 (!special?actions(btn('Edit','edit:'+x.ref,'Pencil'),active(x)?btn(x.pinned?'Unpin':'Pin','pin:'+x.ref,'Pin'):''):'')+
 (x.status!=='archived'?btn('Archive record','hide:'+x.ref,'','wide'):btn('Restore record','unhide:'+x.ref,'','wide'))+
 hr+info('Added',date(x.created))+info('Updated',date(x.date))+info('Version','v'+at)+info('Method',x.method)+(x.method==='Rule match'?info('Evidence',x.key?'Named field':'Line pattern'):'')+info('Origin',x.provider)+
 (source?row(source.name,'Inspect original text','read:'+source.ref,'FileText'):'')+
 (x.note?'<div class="quote">'+esc(x.note)+'</div>':'')+
 (x.category==='Handoff'?'<p>Based on v'+x.based+' · '+(stale(x)?'Branch or context changed':'Current')+'</p>':'')
}
function memoryView(){
 const special=page==='sessions'?'Conversation':page==='exports'?'Handoff':null
 let rows=special?records.filter(x=>x.category===special):records.filter(x=>categories.includes(x.category))
 if(page==='decisions')rows=rows.filter(x=>x.key||x.category==='Decision')
 if(page==='tasks')rows=rows.filter(x=>['Completed','Task'].includes(x.category))
 const state=buffer.status||'Active'
 if(state==='Active')rows=rows.filter(x=>!['archived','rejected'].includes(x.status))
 else if(state==='Review')rows=rows.filter(x=>['proposed','deferred'].includes(x.status))
 else if(state!=='All')rows=rows.filter(x=>x.status===state)
 if(buffer.category&&buffer.category!=='All')rows=rows.filter(x=>x.category===buffer.category)
 if(!rows.some(x=>x.ref===selected))selected=rows[0]?.ref||''
 const count=buffer.take||(effectiveMode()==='Ultra Eco'?24:60)
 const more=rows.length>count?btn('Show more','more','','wide'):''
 return [title(titles[page],special==='Conversation'?'Select a source to read it or create linked memories.':special?'Each handoff records its source revision.':'Review each proposal. Only confirmed items enter the next handoff.')+
 actions(btn(special==='Conversation'?'Import':special?'Build handoff':page==='tasks'?'Add task':'Add memory',special==='Conversation'?'import':special?'handoff':page==='tasks'?'addtask':'add','Plus','primary'),!special&&conflicts().length?btn('Resolve '+conflicts().length,'conflict','GitPullRequest'):'')+
 '<div class="grid">'+select('Status',['Active','Review','All',...flags],state,'statusFilter')+(!special?select('Category',['All',...categories],buffer.category||'All','categoryFilter'):'')+'</div>'+
 (page==='tasks'&&state==='Active'?taskRows(rows.slice(0,count).filter(active))+rows.slice(0,count).filter(x=>!active(x)).map(memoryRow).join(''):rows.slice(0,count).map(memoryRow).join(''))+more+
 (!rows.length?blank('No matching records','Change the filters or import a new conversation.','Import','import'):'')+
 (page==='decisions'?heading('Earlier decisions','All versions','timeline')+project.log.map((e,i)=>[e,i+1]).reverse().filter(([e])=>/decision|conflict/i.test(e.title)).slice(0,12).map(([e,n])=>row(e.title,date(e.date),'time:'+n,'History')).join(''):''),
 inspect(matching(selected))]
}
function editForm(x,cat,source){
 return field('Content','body',x?.text||'','area')+select('Category',categories,x?.category||cat||'Fact','category')+
 field('Decision field · same name for competing values','key',x?.key||'')+
 select('Status',flags,x?.status||'confirmed','status')+check('Pin in every handoff','pinned',x?.pinned)+
 field('Evidence or rationale','note',x?.note||'','area')+
 select('Linked source',[['','Manual entry'],...records.filter(r=>r.category==='Conversation').map(r=>[r.ref,r.name])],x?.source||source||'','evidence')+
 '<div id="scan"></div>'+btn('Save record','store:'+(x?.ref||''),'Check','primary')
}
async function saveForm(ref){
 const x=matching(ref),src=matching(value('evidence'))
 const text=requireText(value('body'),'Content'),key=value('key'),note=value('note')
 valid(text.length<=20000&&key.length<160&&note.length<=10000,'Keep memory under 20,000 characters and field names under 160.')
 valid(!risks(text+' '+key+' '+note),'Remove or mask possible credentials before saving.')
 const e=entity(value('category'),text,{...(x||{}),source:src?.ref||'',provider:src?.provider||'Manual',method:'Manual',status:value('status'),key,note,pinned:$('#pinned').checked})
 e.category=value('category');e.text=text
 if(active(e)&&conflictFor(e))e.status='proposed'
 await commit(e.category+' · '+(key||'Record saved'),[e])
 selected=e.ref;buffer={status:'All'}
 page=conflictFor(e)&&proposals().includes(e)?'conflict':'memory'
 modal.close()
}
function conflictView(){
 const rows=conflicts(),candidate=rows.find(r=>r.ref===selected)||rows[0]
 if(!candidate)return [title('Review changes')+blank('No open conflicts','Compare records by giving both the same decision field.','Open memory','memory'),health()]
 const old=conflictFor(candidate)
 selected=candidate.ref
 return [title('Which value should we use?',candidate.key+' · '+stamp())+
 [old,candidate].map((x,i)=>'<section class="quote"><div class="flex">'+tag(i?'Proposed':'Confirmed',i?'amber':'')+push+'<small>'+esc(x.provider)+' · '+date(x.date)+'</small></div><h2>'+esc(x.text)+'</h2><p>'+esc(x.note)+'</p>'+(matching(x.source)?link(matching(x.source).name+' →','read:'+x.source):link('Inspect record →','record:'+x.ref))+'</section>').join('')+
 heading('Resolve this decision')+
 actions(btn('Accept new','accept:'+selected,'Check','primary'),btn('Keep existing','reject:'+selected),btn('Keep as alternative','alternative:'+selected),btn('Leave unresolved','deferred:'+selected))+
 '<p>Accepting archives the earlier value. Deferring keeps the current value and includes an uncertainty warning.</p>',
 '<h3>Potential impact</h3><p>Review related records and prior exports. Continuum does not rewrite your files.</p>'+
 confirmed().filter(x=>x.ref!==old.ref&&[old.text,old.key].some(k=>k&&normalize(display(x)).includes(normalize(k)))).slice(0,6).map(memoryRow).join('')+
 info('Previous exports',handoffRows().length)+hr+heading('Open conflicts')+rows.map(x=>row(x.key,x.provider,'resolve:'+x.ref,'GitPullRequest','',x.ref===selected)).join('')]
}
async function readItem(x){
 const entry=await full(x);buffer.read=entry
 const text=entry.text
 popup(entry.name||entry.category,'<p>'+esc(entry.provider)+' · '+date(entry.date)+' · '+text.length.toLocaleString()+' characters</p><pre id="reader">'+esc(text.slice(0,50000))+'</pre>'+actions(text.length>50000?btn('Load full text','expand'):'',entry.category==='Conversation'?btn('Add linked memory','from:'+entry.ref,'Plus','primary'):''))
}
async function inputFile(file){
 if(!file)return
 const plain=$('#plain')?.checked,provider=value('provider')||'Document'
 const entries=parseInput(file.text,file.name,plain)
 buffer={entries,provider,plain,index:0};page='import';draw()
}
function stage(){
 const name=requireText(value('sourceName'),'Source title').slice(0,180),text=value('sourceText')
 valid(!risks(name),'Remove credentials from the source name.')
 const parsed=parseInput(text,name,$('#plain').checked||!!buffer.entries)
 if(parsed.length>1){buffer={entries:parsed,provider:value('provider'),index:0};draw();return}
 const safe=redact(parsed[0].text)
 valid(safe.trim(),'No message text found.')
 buffer.staged={name,text:safe,provider:value('provider')}
 const candidates=extract(entity('Conversation',safe))
 popup('Review import',info('Source',name)+info('Proposed records',candidates.length)+info('Potential secrets masked',risks(parsed[0].text))+
 '<p>Only the text below is saved. Review for sensitive data the scanner might miss. No proposal is approved automatically.</p><pre>'+esc(safe)+'</pre>'+btn('Import into '+project.name,'ingest','Import','primary'))
}
