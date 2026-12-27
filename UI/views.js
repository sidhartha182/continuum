'use strict'
const $=s=>document.querySelector(s)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const I=n=>icons[n]||''
const push='<div class="grow"></div>',hr='<hr>'
const titles={dna:'Project DNA',home:'Overview',projects:'Projects',import:'Import',memory:'Memory',decisions:'Decisions',conflict:'Review changes',timeline:'Timeline',branch:'Branches',handoff:'Continue with AI',settings:'Settings',privacy:'Privacy',data:'Data & backups',tasks:'Tasks',welcome:'Welcome',search:'Search & commands',sessions:'Conversations',theme:'Switch appearance',sidebar:'Toggle sidebar',inspector:'Toggle inspector',close:'Close',new:'New project',exports:'Handoffs',help:'User guide',ai:'Model review',editProject:'Edit project'}
const btn=(label,cmd,icon='',c='')=>`<button class="${c}" data-do="${esc(cmd)}" title="${esc(titles[cmd]||label||cmd)}" aria-label="${esc(label||titles[cmd]||cmd)}">${I(icon)}${esc(label)}</button>`
const box=(n,c='')=>'<div class="iconbox '+c+'">'+I(n)+'</div>'
const tag=(s,c='',i='')=>'<span class="tag '+c+'">'+I(i)+esc(s)+'</span>'
const row=(text,desc,cmd,i='',trail='',chosen=false)=>`<button class="row ${chosen?'selected':''}" data-do="${esc(cmd)}">${i?box(i):''}<div class="grow">${esc(text)}<small>${esc(desc)}</small></div>${trail||I('ChevronRight')}</button>`
const link=(text,cmd)=>btn(text,cmd,'','link')
const heading=(name,text='',cmd='')=>'<div class="heading flex"><h3>'+esc(name)+'</h3>'+push+(text?link(text,cmd):'')+'</div>'
const title=(n,d='')=>'<div class="title"><h1>'+esc(n)+'</h1>'+(d?'<p>'+esc(d)+'</p>':'')+'</div>'
const info=(a,b)=>'<div class="row"><span class="sub">'+esc(a)+'</span>'+push+'<strong>'+esc(b)+'</strong></div>'
const field=(label,id,val='',type='text')=>`<label class="field"><small>${esc(label)}</small>${type==='area'?'<textarea id="'+id+'" rows="5">'+esc(val)+'</textarea>':'<input autocomplete="off" id="'+id+'" type="'+type+'" value="'+esc(val)+'">'}</label>`
const check=(label,id,on=false,disabled=false)=>`<label><input type="checkbox" id="${id}" ${on?'checked':''} ${disabled?'disabled':''}>${esc(label)}</label>`
const select=(label,options,value,id)=>`<label class="field"><small>${esc(label)}</small><select id="${id}">${options.map(v=>{let [k,n]=Array.isArray(v)?v:[v,v];return '<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(n)+'</option>'}).join('')}</select></label>`
const date=s=>new Date(s).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
const blank=(name,desc,action,cmd)=>'<div class="blank"><h3>'+esc(name)+'</h3><p>'+esc(desc)+'</p>'+(cmd?btn(action,cmd,'Plus'):'')+'</div>'
const actions=(...list)=>'<div class="actions">'+list.join('')+'</div>'
const warn=(html)=>'<div class="notice">'+html+'</div>'
const has=()=>project&&!project.archived
const workPages=['dna','home','sessions','memory','tasks','decisions','timeline','branch','exports','import','handoff','conflict']
const tabs=()=>'<div class="tabbar">'+['home','memory','decisions','tasks','timeline'].map(k=>btn(titles[k],k,'',k===page?'active':'')).join('')+'</div>'
function navigation(){
 const nav=(id,i,name=titles[id],badge='')=>`<button data-do="${id}" class="${id===page?'chosen':''}">${I(i)}<span class="clip">${esc(name)}</span>${badge}</button>`
 return '<nav><div class="logo">'+I('Waypoints')+'Continuum'+push+btn('','sidebar','PanelLeft','ghost')+'</div>'+
 nav('search','Search','Search',push+'<kbd>⌘ K</kbd>')+nav('projects','PanelsTopLeft','All projects')+nav('xpanel','Waypoints','Quick actions')+
 (has()?'<div class="cap">Current project</div>'+nav('home','Orbit',project.name)+nav('dna','Activity')+nav('sessions','MessagesSquare')+nav('memory','Layers',undefined,proposals().length?push+tag(proposals().length,'amber'):'')+nav('decisions','GitPullRequest')+nav('tasks','ListChecks',undefined,push+tag(tasks().length,'gray'))+nav('timeline','History')+nav('branch','GitBranch')+nav('exports','Send')+(conversations().length?'<div class="cap">Recent sessions</div>'+conversations().slice(0,3).map(x=>nav('source:'+x.ref,'FileText',x.name)).join(''):''):'')+
 push+hr+nav('help','CircleHelp')+nav('settings','Settings')+'</nav>'
}
function health(){
 const c=conflicts(),h=handoffRows()[0],open=proposals().length
 const missing=['Objective','Requirement','Decision','Architecture'].filter(k=>!confirmed().some(x=>x.category===k))
 const outdated=confirmed().filter(x=>Date.now()-Date.parse(x.date)>90*86400000)
 return '<h3>'+I('Activity')+' Context health</h3>'+
 (c.length?warn('<h4 class="warn">'+I('TriangleAlert')+c.length+' to resolve</h4><p>'+esc(c[0].key)+' · '+esc(conflictFor(c[0]).text.slice(0,95))+' → '+esc(c[0].text.slice(0,95))+'</p>'+link('Compare sources →','conflict')):tag('No open conflicts','','Check'))+
 '<div class="cap">Before you continue</div>'+info('Unreviewed',open)+info('Open tasks',tasks().length)+info('Pinned',confirmed().filter(x=>x.pinned).length)+info('Older than 90 days',outdated.length)+
 (missing.length?'<p>Missing · '+missing.join(', ')+'</p>':tag('Four core areas covered'))+
 (open?link('Review proposals →','proposals'):'')+hr+'<h3>'+I('Send')+' Last handoff</h3>'+
 (h?'<b>'+esc(h.name)+'</b><p>'+date(h.date)+' · '+(stale(h)?'Context has changed. Rebuild before sharing.':'Current')+'</p>'+link('Inspect history →','exports'):'<p>No exports on this branch yet.</p>'+link('Build a handoff →','handoff'))+hr+
 link('Find related context →','recall')+hr+'<div class="flex green">'+I('ShieldCheck')+'<b>Local storage</b></div><p>'+(prefs.provider==='Offline'?'Offline mode. No API required.':'Model requests run only when you ask.')+'</p>'
}
function taskRows(rows){
 return rows.map(x=>'<div class="row"><input type="checkbox" aria-label="Toggle completion" data-task="'+x.ref+'" '+(x.category==='Completed'?'checked':'')+'><button style="white-space:normal;text-align:left" class="ghost" data-do="record:'+x.ref+'">'+esc(display(x).slice(0,165))+'</button>'+push+(x.pinned?I('Pin'):'')+'</div>').join('')
}
function homeView(){
 const n=nextTask(),c=conflicts()[0],recent=records.filter(x=>x.category==='Conversation'||active(x)&&x.category!=='Handoff')
 return ['<div class="flex">'+box('Orbit','navy')+'<h1>'+esc(project.name)+'</h1>'+btn('','editProject','Pencil','ghost')+push+'<small>v'+revision+' · '+date(version(revision).date)+'</small></div>'+tabs()+
 '<div class="cover">'+art()+'<div class="cap">Where you left off</div><h2>'+esc(c?'Review '+c.key:n?display(n):'Build your first memory')+'</h2><p>'+esc(c?'Two sources disagree. Compare the evidence before you continue.':project.goal&&project.goal!==n?.text?project.goal:version(revision).title)+'</p></div>'+
 actions(btn('Organize','xorganize','Layers'),btn('Git snapshot','xgit','GitBranch'),btn('Related projects','xlinks','Waypoints'),btn('Checkpoint','xcheckpoint','History'),btn('Context file','xportable','FileText'))+
 heading('Up next','All tasks →','tasks')+(c?row('Resolve '+c.key,c.provider+' · '+date(c.date),'conflict','GitPullRequest',tag('Review','amber')):'')+
 (taskRows(tasks().slice(0,3))||(!records.length?blank('Start with one conversation','Paste text or drop a file. You choose what becomes memory.','Import','import'):link('Add a task','addtask')))+
 heading('Recent context','View timeline →','timeline')+recent.slice(0,5).map(memoryRow).join(''),health()]
}
function library(){
 const projects=catalog.map(x=>row(x.name,(x.archived?'Archived · ':'')+x.count+' memories · '+x.tasks+' open tasks · '+date(+x.updated),'open:'+x.id,'Orbit',x.archived?tag('Restore','gray'):I('ChevronRight'))).join('')
 return [title('Projects','Private to this Mac. Each project keeps its own sources and versions.')+btn('New project','new','Plus','primary')+projects+(catalog.length?'':blank('No projects yet','Bring in a project archive or begin with an empty workspace.','Restore backup','recover')),
 '<h3>Your library</h3>'+info('Active',catalog.filter(x=>!x.archived).length)+info('Archived',catalog.filter(x=>x.archived).length)+hr+btn('Restore backup','recover','Import','wide')+btn('Try Orbit tutorial','demo','Orbit','wide')+'<p>Creates a separate fictional project.</p>']
}
function welcome(){
 return [title('Switch your AI. Keep your context.')+'<div class="cover heroSmall">'+art()+'<div class="cap">Welcome to Continuum</div><h2>Pick up where you left off.</h2><p>Turn past conversations into a brief you can take to any assistant.</p></div>'+btn('Create a project','new','Plus','primary')+row('Try the Orbit walkthrough','Explore a fictional conflict and export a coding handoff.','demo','Orbit')+row('Restore a project','Import a Continuum JSON archive.','recover','Import'),
 '<h3>'+I('ShieldCheck')+' Yours by default</h3><p>Projects are stored locally. No account or API key is needed. You decide what goes into a handoff.</p>'+hr+info('1','Import a conversation')+info('2','Review evidence')+info('3','Continue with AI')+hr+link('Learn how it works →','help')]
}
function importView(){
 const source=buffer.entries?.[buffer.index||0]
 return [title('Import conversation','Select a source or paste an excerpt. Nothing is accepted automatically.')+
 actions(btn('Capture clipboard','xclip','Copy'),btn('Find Codex sessions','xcodex','Search'),btn('Git snapshot','xgit','GitBranch'),buffer.git?btn('Change folder','xchoosegit'):'')+
 '<div class="drop" id="drop">'+I('FileInput')+'<h3 style="justify-content:center">Drop a text file here</h3><p>Plain text, Markdown, JSON, JSONL or documentation · up to 8 MB</p>'+btn('Choose a file','file','','wide')+'</div>'+
 (source?select('Conversation',buffer.entries.map((x,i)=>[String(i),x.name]),String(buffer.index||0),'entry'):'')+
 field('Title','sourceName',source?.name||buffer.name||'')+field('Source text','sourceText',source?.text||buffer.text||'','area')+
 '<div id="scan"></div>'+actions(btn('Review import','stage','ArrowRight','primary'),btn('Paste a different source','import')),
 '<h3>Source details</h3>'+select('Provider',providers,buffer.provider||'ChatGPT','provider')+check('Read file as plain text','plain',!!buffer.plain)+info('Project',project.name)+info('Branch',branch().name)+hr+
 '<h4>Suggested format</h4><pre>Decision: Database = SQLite\nConstraint: Work offline\nTask: Test reconnection</pre><p>Use the same field name to catch a changed decision later. Rules suggest up to 100 short lines per import. Accepted messages only are shown for supported JSON. Review the text for missing branches or attachments.</p><p>For long exports, choose one thread at a time. You can also import a selected file as plain text.</p>']
}
function memoryRow(x){
 return row(display(x).slice(0,140),x.category+' · '+x.provider+' · '+date(x.date),'record:'+x.ref,x.pinned?'Pin':x.category==='Conversation'?'MessagesSquare':'FileText',x.status!=='confirmed'?tag(x.status,'amber'):x.category==='Handoff'&&stale(x)?tag('Outdated','amber'):I('ChevronRight'),selected===x.ref)
}
