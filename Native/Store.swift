import Foundation
import SQLite3
import CryptoKit

typealias Object = [String:Any]
struct Failure: LocalizedError {
    let errorDescription: String?
    init(_ message:String){ errorDescription = message }
}
func json(_ x:Any) throws -> String {
    guard JSONSerialization.isValidJSONObject(x) else {throw Failure("Invalid record.")}
    return String(decoding:try JSONSerialization.data(withJSONObject:x,options:[.sortedKeys,.withoutEscapingSlashes]),as:UTF8.self)
}
func parse(_ s:String) throws -> Object {
    guard let x = try JSONSerialization.jsonObject(with:Data(s.utf8)) as? Object else {throw Failure("Expected a project object.")}
    return x
}
func hash(_ data:Data)->String {SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()}
extension Dictionary where Key==String,Value==Any {
    func str(_ k:String)->String {self[k] as? String ?? ""}
    func num(_ k:String)->Int {self[k] as? Int ?? 0}
    func obj(_ k:String)->Object {self[k] as? Object ?? [:]}
}
final class Store {
    private var recovery:(String,Data,SymmetricKey)?
    func prepareRestore(_ password:String)throws->String{
        let token=UUID().uuidString,s=Vault.salt()
        recovery=(token,s,try Vault.derive(password,s))
        return token
    }
    var keys=[String:SymmetricKey]()
    private var db:OpaquePointer?
    private let transient = unsafeBitCast(-1,to:sqlite3_destructor_type.self)
    let url:URL
    init(_ path:URL)throws{
        url=path
        try FileManager.default.createDirectory(at:path.deletingLastPathComponent(),withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        guard sqlite3_open_v2(path.path,&db,SQLITE_OPEN_READWRITE|SQLITE_OPEN_CREATE|SQLITE_OPEN_FULLMUTEX,nil)==SQLITE_OK else {throw Failure("Cannot open local storage.")}
        sqlite3_busy_timeout(db,3000)
        try exec("PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA cache_size=-2048;")
        let v=try query("PRAGMA user_version")[0][0]
        guard v=="0" || v=="1" || v=="2" else {throw Failure("This database needs a newer version of Continuum.")}
        if v=="0" {
            try exec("""
            BEGIN IMMEDIATE;
            PRAGMA auto_vacuum=INCREMENTAL;
            CREATE TABLE project(id TEXT PRIMARY KEY,name TEXT NOT NULL,summary TEXT NOT NULL,body TEXT NOT NULL,seq INTEGER NOT NULL,updated INTEGER NOT NULL);
            CREATE TABLE item(row INTEGER PRIMARY KEY,project TEXT REFERENCES project(id) ON DELETE CASCADE,id TEXT NOT NULL,body TEXT NOT NULL,UNIQUE(project,id));
            CREATE VIRTUAL TABLE search USING fts5(content,tokenize='unicode61');
            CREATE TRIGGER itemdelete AFTER DELETE ON item BEGIN DELETE FROM search WHERE rowid=old.row; END;
            CREATE TABLE settings(id INTEGER PRIMARY KEY,body TEXT NOT NULL);
            PRAGMA user_version=1;
            COMMIT;
            """)
        }
        if v != "2" {
            try exec("""
            BEGIN IMMEDIATE;
            CREATE TABLE vault(project TEXT PRIMARY KEY REFERENCES project(id) ON DELETE CASCADE,salt TEXT NOT NULL);
            CREATE TABLE packed(row INTEGER PRIMARY KEY REFERENCES item(row) ON DELETE CASCADE,data TEXT NOT NULL);
            PRAGMA user_version=2;
            COMMIT;
            """)
        }
    }
    func salt(_ id:String)throws->Data?{
        try query("SELECT salt FROM vault WHERE project=?",[id]).first.flatMap{Data(base64Encoded:$0[0])}
    }
    func unlock(_ id:String,_ password:String)throws{
        guard let s=try salt(id),let text=try query("SELECT body FROM project WHERE id=?",[id]).first?.first else{throw Failure("No vault found.")}
        let key=try Vault.derive(password,s)
        _=try Vault.open(text,key,id)
        keys[id]=key
    }
    func protect(_ id:String,_ seq:Int,_ password:String)throws{
        guard password.count>=12 else{throw Failure("Use at least 12 characters.")}
        let s=Vault.salt(),key=try Vault.derive(password,s)
        try exec("BEGIN IMMEDIATE")
        do{
            guard try salt(id)==nil,let p=try query("SELECT body,summary FROM project WHERE id=? AND seq=?",[id,String(seq)]).first else{throw Failure("Reopen this project first.")}
            try query("INSERT INTO vault VALUES(?,?)",[id,s.base64EncodedString()])
            let meta=try parse(p[1])
            try query("UPDATE project SET body=?,summary=?,seq=seq+1 WHERE id=?",[try Vault.seal(p[0],key,id),try lockedSummary(meta),id])
            for r in try query("SELECT row,id FROM item WHERE project=?",[id]){
                let body=try query("SELECT body FROM item WHERE row=?",[r[0]])[0][0]
                try query("UPDATE item SET body=? WHERE row=?",[try Vault.seal(body,key,id+r[1]),r[0]])
                if let packed=try query("SELECT data FROM packed WHERE row=?",[r[0]]).first {
                    try query("UPDATE packed SET data=? WHERE row=?",[try Vault.seal(packed[0],key,"packed"+id+r[1]),r[0]])
                }
                try query("DELETE FROM search WHERE rowid=?",[r[0]])
            }
            try exec("INSERT INTO search(search) VALUES('optimize'); COMMIT")
            keys[id]=key
        }catch{try? exec("ROLLBACK");throw error}
    }
    func lockedSummary(_ m:Object)throws->String{
        try json(["privateProject":true,"protected":true,"goal":"","archived":m["archived"] as? Bool ?? false,"tasks":0,"count":0] as Object)
    }
    func projectKey(_ id:String)throws->SymmetricKey?{
        guard try salt(id) != nil else{return nil}
        guard let k=keys[id] else{throw Failure("Open the encrypted project first.")}
        return k
    }
    func decodeItems(_ rows:[[String]],_ id:String,_ full:Bool)throws->[Object]{
        let key=try projectKey(id)
        return try rows.map { row in
            var x=try parse(key.map{try Vault.open(row[1],$0,id+row[0])} ?? row[1])
            if full && x["packed"] as? Bool == true {
                let encoded=try key.map{try Vault.open(row[2],$0,"packed"+id+row[0])} ?? row[2]
                guard let compressed=Data(base64Encoded:encoded) else{throw Failure("Invalid compressed text.")}
                x["text"]=String(decoding:try (compressed as NSData).decompressed(using:.lzfse) as Data,as:UTF8.self)
                x.removeValue(forKey:"packed")
            }else if !full && ["Conversation","Handoff"].contains(x.str("category")),let t=x.removeValue(forKey:"text") as? String{x["length"]=t.utf16.count}
            return x
        }
    }
    deinit{sqlite3_close(db)}
    private func exec(_ sql:String)throws{
        guard sqlite3_exec(db,sql,nil,nil,nil)==SQLITE_OK else {throw Failure("Storage operation failed. Check disk space and permissions.")}
    }
    @discardableResult func query(_ sql:String,_ args:[String]=[])throws->[[String]]{
        var q:OpaquePointer?
        guard sqlite3_prepare_v2(db,sql,-1,&q,nil)==SQLITE_OK else{throw Failure("Cannot prepare local query.")}
        defer {sqlite3_finalize(q)}
        for (i,value) in args.enumerated(){
            sqlite3_bind_text(q,Int32(i+1),value,-1,transient)
        }
        var rows=[[String]]()
        while true{
            switch sqlite3_step(q){
            case SQLITE_ROW: rows.append((0..<sqlite3_column_count(q)).map{String(cString:sqlite3_column_text(q,$0))})
            case SQLITE_DONE: return rows
            default: throw Failure("Cannot update local data. Please check the file or search term.")
            }
        }
    }
    func save(_ a:Object)throws ->Int{
        let p=a.obj("project"),id=p.str("id"),seq=p.num("seq")
        guard UUID(uuidString:id) != nil,!p.str("name").isEmpty else{throw Failure("A project needs a name.")}
        let token=a.str("restoreTicket")
        var fresh:Data?
        var key=try projectKey(id)
        if !token.isEmpty {
            guard seq==0,key==nil,let (ticket,s,k)=recovery,ticket==token else{throw Failure("Reopen the encrypted backup first.")}
            fresh=s;key=k
        }
        let data=try json(p)
        guard data.utf8.count<16_000_000 else{throw Failure("Project history limit reached. Export a backup before continuing.")}
        try exec("BEGIN IMMEDIATE")
        do {
            let prev=try query("SELECT seq FROM project WHERE id=?",[id]).first?.first
            guard prev==String(seq) || (prev==nil && seq==0) else {throw Failure("Project changed elsewhere. Reopen it before editing.")}
            try query("INSERT INTO project VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,summary=excluded.summary,body=excluded.body,seq=excluded.seq,updated=excluded.updated",[id,p.str("name"),try key == nil ? json(a.obj("summary")) : lockedSummary(a.obj("summary")),try key.map{try Vault.seal(data,$0,id)} ?? data,String(seq+1),String(Int(Date().timeIntervalSince1970*1000))])
            if let s=fresh {try query("INSERT INTO vault VALUES(?,?)",[id,s.base64EncodedString()])}
            if a["prune"] as? Bool == true {
                let keep=Set((p["log"] as? [Object] ?? []).flatMap{ ($0["changes"] as? [[Any]] ?? []).compactMap{$0.last as? String} })
                guard !keep.isEmpty else{throw Failure("Cannot prune an empty history.")}
                for r in try query("SELECT id FROM item WHERE project=?",[id]) where !keep.contains(r[0]){
                    try query("DELETE FROM item WHERE project=? AND id=?",[id,r[0]])
                }
            }
            for e in a["items"] as? [Object] ?? [] {
                var stub=e,packed:String?
                stub.removeValue(forKey:"packed")
                let text=e.str("text")
                if ["Conversation","Handoff"].contains(e.str("category")),text.utf8.count>1024{
                    let encoded=try (Data(text.utf8) as NSData).compressed(using:.lzfse).base64EncodedString()
                    if encoded.utf8.count<text.utf8.count {
                        packed=encoded;stub["packed"]=true;stub["length"]=text.utf16.count;stub.removeValue(forKey:"text")
                    }
                }
                let itemID=e.str("id"),body=try json(stub)
                guard UUID(uuidString:itemID) != nil,body.utf8.count<24_000_000 else{throw Failure("Record too large or invalid.")}
                try query("INSERT INTO item(project,id,body) VALUES(?,?,?)",[id,itemID,try key.map{try Vault.seal(body,$0,id+itemID)} ?? body])
                let row=sqlite3_last_insert_rowid(db)
                if let v=packed {try query("INSERT INTO packed VALUES(?,?)",[String(row),try key.map{try Vault.seal(v,$0,"packed"+id+itemID)} ?? v])}
                if key != nil {continue}
                try query("INSERT INTO search(rowid,content) VALUES(?,?)",[String(row),["name","text","key","category","provider","note"].map{e.str($0)}.joined(separator:" ")])
            }
            try exec("COMMIT")
            if fresh != nil{keys[id]=key;recovery=nil}
            return seq+1
        } catch {try? exec("ROLLBACK");throw error}
    }
    func load(_ id:String)throws->Object {
        guard let row=try query("SELECT body,seq FROM project WHERE id=?",[id]).first else {throw Failure("Project no longer exists.")}
        var p=try parse(projectKey(id).map{try Vault.open(row[0],$0,id)} ?? row[0]);p["seq"]=Int(row[1]);return p
    }
    func perform(_ op:String,_ a:Object)throws ->Any{
        let id=a.str("id")
        switch op {
        case "list":return try query("SELECT id,name,summary,updated FROM project ORDER BY updated DESC").map{row -> Object in
            var o=try parse(row[2]);o["id"]=row[0];o["name"]=row[1];o["updated"]=row[3];return o
        }
        case "settings":return try parse(query("SELECT body FROM settings WHERE id=1").first?.first ?? "{}")
        case "configure":try query("INSERT OR REPLACE INTO settings VALUES(1,?)",[try json(a)]);return true
        case "save":return try save(a)
        case "load":return try load(id)
        case "items","summary":
            let ids=a["ids"] as? [String] ?? []
            var out=[Object]()
            for start in stride(from:0,to:ids.count,by:350){
                let group=Array(ids[start..<min(start+350,ids.count)])
                let qs=Array(repeating:"?",count:group.count).joined(separator:",")
                let col=op=="summary" ? "''" : "coalesce((SELECT data FROM packed WHERE packed.row=item.row),'')"
                out += try decodeItems(query("SELECT id,body,\(col) FROM item WHERE project=? AND id IN (\(qs))",[id]+group),id,op=="items")
            }
            return out
        case "delete":
            try query("DELETE FROM project WHERE id=? AND seq=?",[id,String(a.num("seq"))])
            guard sqlite3_changes(db)>0 else {throw Failure("Stale project. Reopen it first.")}
            keys.removeValue(forKey:id)
            try? exec("PRAGMA incremental_vacuum(512)")
            return true
        case "forget":keys.removeValue(forKey:id);return true
        case "release":try exec("PRAGMA shrink_memory");return true
        case "usage":return try query("SELECT project,count(*),sum(length(cast(body as blob))+coalesce((SELECT length(data) FROM packed WHERE packed.row=item.row),0)) FROM item GROUP BY project")
        case "compact":try exec("INSERT INTO search(search) VALUES('optimize'); VACUUM; PRAGMA shrink_memory");return true
        case "size":return (try? url.resourceValues(forKeys:[.fileSizeKey]).fileSize) ?? 0
        case "search":
            let terms=a.str("q").split(whereSeparator:{$0.isWhitespace}).prefix(10).map{"\""+$0.replacingOccurrences(of:"\"",with:"\"\"")+"\"*"}
            guard !terms.isEmpty else{return [] as [String]}
            let scope=id.isEmpty ? " AND project IN (SELECT id FROM project WHERE coalesce(json_extract(summary,'$.privateProject'),0)=0)" : " AND project=?"
            let args=[terms.joined(separator:" AND ")]+(id.isEmpty ? []:[id])
            let rows=try query("SELECT project,item.id,snippet(search,0,'','', ' … ',15), json_extract(body,'$.category'), coalesce(json_extract(body,'$.provider'),''), json_extract(body,'$.date') FROM search JOIN item ON item.row=search.rowid WHERE search MATCH ?"+scope+" ORDER BY rank LIMIT 250",args)
            return rows
        case "backup":
            let p=try load(id)
            let entries=try decodeItems(query("SELECT id,body,coalesce((SELECT data FROM packed WHERE packed.row=item.row),'') FROM item WHERE project=?",[id]),id,true)
            let payload=try json(["project":p,"items":entries] as Object)
            guard payload.utf8.count < 90_000_000 else {throw Failure("Archive exceeds the 90 MB portable export limit.")}
            return try json(["format":"continuum-1","payload":payload,"sha256":hash(Data(payload.utf8))])
        case "unpack":
            let archive=try parse(a.str("text")),payload=archive.str("payload")
            guard archive.str("format")=="continuum-1",hash(Data(payload.utf8))==archive.str("sha256") else {throw Failure("Backup format or checksum is invalid.")}
            return try parse(payload)
        default:throw Failure("Unsupported storage operation.")
        }
    }
}
