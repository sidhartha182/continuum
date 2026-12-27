const {readFileSync}=require('node:fs')
const assert=require('node:assert/strict')
let checks=0
function expect(cond,msg){assert(cond,msg);checks++}
function rejects(fn){assert.throws(fn);checks++}
const code=['core','ingest','handoff'].map(f=>readFileSync('UI/'+f+'.js','utf8')).join('\n')
new Function('expect','rejects',code+'\n('+tests.toString()+')()')(expect,rejects)
function tests(){
 const transcript={title:'Thread',current_node:'c',mapping:{a:{message:{author:{role:'user'},content:{parts:['Hello']}}},b:{parent:'a',message:{author:{role:'assistant'},content:{parts:['discarded']}}},c:{parent:'a',message:{author:{role:'assistant'},content:{parts:['Response']}}}}}
 const read=v=>parseInput(JSON.stringify(v),'test.json')[0].text
 expect(read([transcript])==='user: Hello\n\nassistant: Response','Active mapping')
 expect(read([{chat_messages:[{sender:'human',text:'Message'}]}])==='human: Message','Claude')
 expect(read([{role:'model',parts:[{text:'msg'}]}])==='model: msg','Gemini')
 const line=JSON.stringify({type:'response_item',payload:{type:'message',role:'assistant',content:[{type:'output_text',text:'done'}]}})
 expect(parseInput(line+'\n'+line,'a.jsonl')[0].text==='assistant: done\n\nassistant: done','JSONL')
 rejects(()=>parseInput('{"unknown":[]}','a.json'))
 rejects(()=>parseInput('bad JSON','a.json'))
 rejects(()=>parseInput('','a.md'))
 rejects(()=>parseInput('\0not text','a.txt'))
 for(const s of ['password="test pass"','api_key: samplevalueonly','ghp_'+'EXAMPLE123456789','sk-'+'test-key-only-123456','Bearer faketoken','-----BEGIN '+'PRIVATE KEY-----\nsample\n-----END PRIVATE KEY-----']){
   expect(!risks(redact(s))&&redact(s).includes('REDACTED'),'Secret detection')
 }
 expect(parseLine('Task: email me').category==='Task','Task')
 expect(parseLine('- [x] Shipped').category==='Completed','Done')
 expect(parseLine('User: Decision: Database = SQLite').key==='Database','field key')
 expect(parseLine('We migrated from Firebase to Supabase.').text==='Supabase','migration')
 expect(parseLine('Architecture: Swift').category==='Architecture','Architecture')
 project=initial('Test','Verify')
 records=[entity('Constraint','Always preserve me',{pinned:true}),entity('Decision','Firebase',{key:'database'}),entity('Decision','Supabase',{key:'Database',status:'proposed'}),entity('Question','Missing?'),entity('Issue','X'.repeat(10000)),entity('Reference','api_key=demo01')]
 project=evolve(project,'first',records)
 revision=1
 expect(conflicts().length===1,'Conflict')
 expect(manifest(1).size===6,'Manifest')
 validateBackup({project,items:records})
 rejects(()=>validateBackup({project:{...project,log:[{...project.log[0],parent:1}]},items:records}))
 rejects(()=>validateBackup({project,items:[]}))
 initDraft()
 for(const mode of modes)for(const format of ['JSON','Text','Markdown']){
  const draft={...buffer,mode,format,budget:1000,include:presets[mode]}
  const out=buildDraft(draft)
  if(format==='JSON')JSON.parse(out.text)
  expect(out.text.includes('Always preserve me')&&!out.text.includes('Supabase')&&!out.text.includes('demo01')&&out.tokens<=1000,'Budget and private inputs')
 }
 for(const secret of ['postgresql://example:dummy@localhost/sample','glpat-fakeexampletoken','Cookie: demo=fake'])expect(!risks(redact(secret))&&!redact(secret).includes('fake'),'Expanded masking')
 records.push(entity('Constraint','Always preserve me'))
 expect(buildDraft(buffer).repeated===1,'Eliminate exact repeats')
 expect(buildDraft({...buffer,verbatim:true}).repeated===0,'Keep exact repeats')
 expect(buildDraft({...buffer,budget:10}).blocked,'Unsafe truncation prevented')
 expect(buildDraft({...buffer,redact:false}).blocked,'Exposed key blocked')
}
console.log(checks+' logic checks passed')
