import Foundation
@main struct StorageTests{
 static func main()throws{
  let fm=FileManager.default
  let dir=fm.temporaryDirectory.appendingPathComponent("Continuum-check-\(UUID().uuidString)")
  defer{try? fm.removeItem(at:dir)}
  let file=dir.appendingPathComponent("library.sqlite")
  let db=try Store(file)
  let first=UUID().uuidString,second=UUID().uuidString
  func write(_ id:String,_ seq:Int,_ items:[Object])throws{
    _=try db.save(["project":["id":id,"name":"Synthetic","seq":seq] as Object,"items":items,"summary":Object()])
  }
  func record(_ n:Int)->Object{
    ["id":UUID().uuidString,"name":"Sample \(n)","text":"Cedar \(n) private sample","category":"Fact","provider":"Other","date":"2025-01-01"]
  }
  try write(first,0,[record(0)])
  try write(second,0,[])
  let start=Date()
  try write(first,1,(1...10000).map(record))
  print("10,000 inserts:",Date().timeIntervalSince(start))
  let s=Date()
  let rows=try db.perform("search",["id":first,"q":"Cedar 9987"]) as! [[String]]
  precondition(rows.count==1)
  print("Search seconds:",Date().timeIntervalSince(s))
  let other=try db.perform("search",["id":second,"q":"Cedar"]) as! [[String]]
  precondition(other.isEmpty)
  let dup=record(12)
  do{try write(first,2,[dup,dup]);fatalError("duplicate accepted")}catch{}
  let verify=try Store(file)
  let p=try verify.load(first)
  precondition(p.num("seq")==2)
  let fileName=dir.appendingPathComponent("AGENTS.md")
  try appendReviewed(fileName,nil,"alpha")
  let old=try readRegular(fileName,100)
  try appendReviewed(fileName,old,"alpha and beta")
  do{try appendReviewed(fileName,old,"incorrect");fatalError("Stale diff")}catch{}
  let data=try readRegular(fileName,100)
  precondition(data==Data("alpha and beta".utf8))
  let link=dir.appendingPathComponent("link")
  try fm.createSymbolicLink(at:link,withDestinationURL:fileName)
  do{_=try readRegular(link,100);fatalError("Symlink followed")}catch{}
  do{_=try readRegular(fileName,2);fatalError("Oversized file")}catch{}
  let secret=UUID().uuidString
  let uid=UUID().uuidString
  let pass=UUID().uuidString
  let message=String(repeating:"sample private meadow ",count:3500)
  let entry:Object=["id":uid,"text":message,"category":"Conversation","provider":"Claude","date":"2026-01-01"]
  try write(secret,0,[entry])
  let query:Object=["id":secret,"ids":[uid]]
  let packed=try db.query("SELECT length(data) FROM packed")
  precondition(Int(packed[0][0])!<message.utf8.count)
  let snap=try db.perform("summary",query) as! [Object]
  precondition(snap[0]["text"]==nil)
  try db.protect(secret,1,pass)
  let check=try Store(file)
  do{_=try check.load(secret);fatalError("Locked record opened")}catch{}
  do{try check.unlock(secret,"wrong");fatalError("Wrong password")}catch{}
  try check.unlock(secret,pass)
  let hidden=try check.perform("search",["q":"meadow"]) as! [[String]]
  precondition(hidden.isEmpty)
  let restored=try check.perform("items",query) as! [Object]
  precondition(restored.first?.str("text")==message)
  let changes=record(2)
  try write(secret,2,[changes])
  let archived=try check.perform("backup",["id":secret]) as! String
  let envelope=try Vault.archive(archived,pass)
  precondition(!envelope.contains("meadow"))
  let decoded=try Vault.unpack(parse(envelope),pass)
  precondition(decoded==archived)
  do{_=try Vault.unpack(parse(envelope),"wrong");fatalError("Backup password")}catch{}
  _=try check.perform("compact",[:])
  let bytes=try Data(contentsOf:file)
  precondition(bytes.range(of:Data("meadow".utf8))==nil)
  print("PASS compression, encryption, locked reopen, wrong passwords, private search, encrypted backup and compaction")
  let freshID=UUID().uuidString
  let ticket=try check.prepareRestore(pass)
  _=try check.save(["project":["id":freshID,"name":"Encrypted copy","seq":0] as Object,"items":[entry],"summary":Object(),"restoreTicket":ticket])
  let fresh=try Store(file)
  do{_=try fresh.load(freshID);fatalError("Unprotected restore")}catch{}
  try fresh.unlock(freshID,pass)
  let afterRestore=try fresh.perform("items",["id":freshID,"ids":[uid]]) as! [Object]
  precondition(afterRestore[0].str("text")==message)
  let legacyPath=dir.appendingPathComponent("old.sqlite")
  let legacy=try Store(legacyPath)
  let legacyID=UUID().uuidString
  _=try legacy.save(["project":["id":legacyID,"name":"Legacy","seq":0] as Object,"items":[record(0)],"summary":Object()])
  try legacy.query("DROP TABLE packed");try legacy.query("DROP TABLE vault");try legacy.query("PRAGMA user_version=1")
  let migrated=try Store(legacyPath)
  let oldProject=try migrated.load(legacyID)
  let oldMatches=try migrated.perform("search",["q":"Cedar"]) as! [[String]]
  precondition(oldProject.str("name")=="Legacy" && oldMatches.count==1)
  print("PASS encrypted restore without plaintext insert and schema 1 migration")
  let url=Models()
  for name in Models.allowed{
   let endpoint=try url.endpoint(["provider":name,"model":"sample","endpoint":"https://example.invalid/v1/chat/completions"])
   precondition(name=="Ollama" ? endpoint.host=="127.0.0.1":endpoint.scheme=="https")
  }
  for bad in ["http://example.invalid","https://user:password@example.invalid","https://example.invalid/?key=sample"]{
    do{_=try url.endpoint(["provider":"Compatible","endpoint":bad]);fatalError("Invalid endpoint")}catch{}
  }
  print("PASS storage, permissions boundary, file safety, provider endpoints")
 }
}
