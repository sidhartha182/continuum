'use strict'
// Explicit user-supplied data only. Never evaluate markup, code or tool calls.
const secretPattern=/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s]+@[^\s]+|\b(?:npm_|sk-ant-|hf_|glpat-)[a-z0-9_-]{10,}|\b(?:cookie|authorization|x-api-key)\s*:\s*[^\n]+|-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)|\b(?:sk-[\w-]{8,}|gh[pousr]_[\w-]{8,}|github_pat_[\w-]{10,}|AKIA[A-Z0-9]{16}|AIza[\w-]{18,}|xox[baprs]-[\w-]{8,}|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b|\bBearer\s+[a-z0-9._~+\/=-]{6,}|["']?\b(?:api[ _-]?key|secret|password|passwd|access[_ -]?token|auth[_ -]?token|token|client[_ -]?secret)\b["']?\s*[:=]\s*(?:"[^"\n]+"|'[^'\n]+'|[^\s,;]+)/gi
const redact=s=>s.replace(secretPattern,'[REDACTED]')
const risks=s=>(s.match(secretPattern)||[]).length
function contentOf(msg) {
 const raw=msg.content??msg.text??msg.message??msg.parts
 if(typeof raw==='string')return raw
 let parts=Array.isArray(raw)?raw:raw?.parts
 if(!Array.isArray(parts))return ''
 return parts.map(p=>typeof p==='string'?p:typeof p?.text==='string'&&!p.thought&&(!p.type||['text','output_text','input_text'].includes(p.type))?p.text:'').filter(Boolean).join('\n')
}
function thread(obj){
 let messages
 if(obj?.mapping){
  messages=[];let id=obj.current_node;const seen=new Set()
  while(id&&obj.mapping[id]&&!seen.has(id)){seen.add(id);const n=obj.mapping[id];if(n.message)messages.push(n.message);id=n.parent}
  messages.reverse()
 }else messages=obj?.chat_messages||obj?.messages||obj?.turns||(Array.isArray(obj)?obj:[obj])
 if(!Array.isArray(messages))return ''
 return messages.map(m=>{
  if(!m||typeof m!=='object')return ''
  if(m.type==='response_item'&&m.payload?.type!=='message')return ''
  const box=m.payload?.type==='message'?m.payload:m
  if(box.metadata?.is_visually_hidden_from_conversation||['thoughts','reasoning','reasoning_recap','tool_result'].includes(box.content?.content_type))return ''
  const role=box.author?.role||box.role||box.sender||box.request?.author
  if(!['assistant','user','human','model','ai'].includes(String(role).toLowerCase()))return ''
  const content=contentOf(box)
  return content?String(role)+': '+content:''
 }).filter(Boolean).join('\n\n')
}
function parseInput(raw,name,force=false){
 requireText(raw,'Source text')
 valid(!raw.includes('\0')&&new TextEncoder().encode(raw).length<=8000000,'Use plain UTF-8 text up to 8 MB per source.')
 if(force||!(/\.jsonl?$/i.test(name)||/^\s*[\[{]/.test(raw)&&!raw.trim().startsWith('['+' ')))return [{name,text:raw}]
 let value
 try{value=JSON.parse(raw)}catch{
  try{value=raw.split(/\r?\n/).filter(s=>s.trim()).map(l=>JSON.parse(l))}catch{if(!/\.jsonl?$/i.test(name))return [{name,text:raw}];throw Error('Malformed JSON. Review the file or import explicitly as text.')}
 }
 const entries=value?.conversations||(Array.isArray(value)&&value.some(v=>v?.mapping||v?.chat_messages||v?.messages||v?.turns)?value:[value])
 valid(Array.isArray(entries)&&entries.length<=5000,'Choose a smaller set of conversations.')
 const out=entries.map((v,i)=>({name:String(v?.title||v?.name||name||'Conversation '+(i+1)).slice(0,180),text:thread(v)})).filter(v=>v.text)
 valid(out.length,'Unrecognized chat format. Import the selected material as text instead.')
 return out
}
function parseLine(input){
 const s=input.trim().replace(/^(user|assistant|human|model|ai):\s*/i,'').replace(/^[-*#•>]+\s*/,'')
 let category='',key='',text=s
 const box=s.match(/^\[([xX ])\]\s*(.*)$/)
 if(box){category=box[1]===' '?'Task':'Completed';text=box[2]}
 const pair=s.match(/^(goal|objective|fact|need|requirement|decision|constraint|preference|architecture|stack|done|completed|task|todo|next|issue|bug|question|link|reference)s?\s*[:\-–—]\s*(.+)$/i)
 if(pair){
  category=({goal:'Objective',need:'Requirement',stack:'Architecture',done:'Completed',todo:'Task',next:'Task',bug:'Issue',link:'Reference'})[pair[1].toLowerCase()]||pair[1][0].toUpperCase()+pair[1].slice(1).toLowerCase()
  text=pair[2]
 }
 const assignment=text.match(/^([\w][\w /.-]{1,45}?)\s*(?:=|:| is | should be | will be )\s*(.+)$/i)
 if(assignment&&(!category||['Decision','Architecture','Requirement','Constraint','Preference','Fact'].includes(category))){
  category=category||'Decision';key=assignment[1].trim();text=assignment[2]
 }
 const db=text.match(/\b(?:supabase|firebase|sqlite|postgresql|mysql|mongodb)\b/ig)
 if(db&&/database|backend|migrat|switch|use|using|storage/i.test(text)&&!key){key='Database';category=category||'Architecture';text=db.at(-1)}
 const timeout=text.match(/\b(\d+|two|five|ten)\s*[- ]?(minutes?|mins?|seconds?|secs?)\b/i)
 if(timeout&&/pairing|invitation|timeout|expire/i.test(s)&&!key){key='Pairing timeout';category=category||'Decision';text=timeout[0]}
 if(!category&&/^(?:we (?:will|decided|agreed)|use |let.s use )/i.test(text))category='Decision'
 if(!category&&text.endsWith('?'))category='Question'
 if(!category&&/^https?:\/\//i.test(text))category='Reference'
 if(!category||!text.trim())return null
 return {category,key,text:text.trim()}
}
function extract(source){
 let rows=[],seen=new Set(),line=0
 for(const s of source.text.split('\n')){
  line++
  if(s.length>3000)continue
  const v=parseLine(s)
  if(!v)continue
  const key=JSON.stringify(v)
  if(seen.has(key))continue
  seen.add(key)
  rows.push(entity(v.category,v.text,{key:v.key,source:source.ref,provider:source.provider,status:'proposed',method:'Rule match',note:'Line '+line+' · '+s.trim().slice(0,1200)}))
  if(rows.length===100)break
 }
 return rows
}
async function ingest(name,text,provider){
 const digest=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).join('.'):null
 const source=entity('Conversation',text,{name,provider,method:'Imported',digest})
 for(const old of conversations().filter(x=>digest&&x.digest===digest||!x.digest&&x.name===name)){
  if((await full(old)).text===text)throw Error('This source is already on the current branch.')
 }
 const newRows=extract(source)
 await commit('Imported '+name,[source,...newRows])
 selected=newRows[0]?.ref||source.ref
 page=newRows.length?'memory':'sessions'
 buffer={}
 return newRows.length
}
function demonstration(){
 const s=entity('Conversation','User: Keep pairing invitations valid for 5 minutes.\nUser: Support finger and optional stylus input.',{name:'Pairing flow',provider:'ChatGPT',method:'Tutorial'})
 const t=entity('Conversation','Decision: Pairing timeout = 2 minutes\nTask: Verify recovery on a physical tablet.',{name:'Pairing tests',provider:'Codex',method:'Tutorial'})
 return [s,entity('Decision','5 minutes',{key:'Pairing timeout',source:s.ref,provider:s.provider,note:s.text.split('\n')[0]}),entity('Constraint','Keep transfers on the local Wi-Fi network.',{pinned:true}),entity('Architecture','Swift on macOS, Kotlin on Android.'),entity('Requirement','Support touch with or without a stylus.',{source:s.ref}),entity('Completed','Added six-digit device confirmation.'),entity('Task','Test recovery on a physical tablet.'),t,...extract(t).slice(0,1)]
}
async function resolve(x,action){
 const other=conflictFor(x)
 const changes=[]
 let status=action
 if(action==='accept'){
  if(other)changes.push(entity(other.category,other.text,{...other,status:'archived',beforeArchive:'proposed'}))
  status='confirmed'
 }
 if(status==='confirmed'&&other&&action!=='accept')throw Error('Review the conflicting value before confirming.')
 changes.push(entity(x.category,x.text,{...x,status,pinned:status==='confirmed'&&(x.pinned||!!other?.pinned)}))
 await commit((other?'Decision review':'Memory')+' · '+status,changes)
 selected=x.ref
}
