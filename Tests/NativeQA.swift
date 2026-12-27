import AppKit
import WebKit
@MainActor func runQA(_ d:Desktop){
    guard testing else {return}
    let script=try! String(contentsOf:Bundle.main.url(forResource:"integration",withExtension:"js")!,encoding:.utf8)
    let root=d.store.url.deletingLastPathComponent()
    func finish(_ code:Int32){
        if root.lastPathComponent.hasPrefix("Continuum-QA-"){try? FileManager.default.removeItem(at:root)}
        exit(code)
    }
    do{
        let dir=root.appendingPathComponent("fixture")
        try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
        try Data("sample".utf8).write(to:dir.appendingPathComponent("sample.jsonl"))
        try Data("not a session".utf8).write(to:dir.appendingPathComponent("ignore.txt"))
        guard sessions(dir).count==1 else{throw Failure("Discovery")}
        let process=Process()
        process.executableURL=URL(fileURLWithPath:"/usr/bin/git")
        process.arguments=["init","-q",dir.path]
        try process.run();process.waitUntilExit()
        let summary=try gitSummary(dir)
        guard summary.contains("Git branch"),summary.contains("sample.jsonl") else{throw Failure("Git")}
        print("PASS synthetic Codex discovery and Git working tree")
    }catch{print(error);finish(1);return}
    DispatchQueue.main.asyncAfter(deadline:.now()+50){print("Test timeout");finish(2)}
    d.web.callAsyncJavaScript(script,arguments:[:],in:nil,in:.page){result in
        switch result{
        case .failure(let err):print("WEB ERROR",err, (err as NSError).userInfo);finish(1)
        case .success(let a):
            let result=String(describing:a)
            print(result)
            if !result.contains("PASS"){finish(1);return}
            let other=try! Store(d.store.url)
            let count=try! other.query("SELECT COUNT(*) FROM project")[0][0]
            let integrity=try! other.query("PRAGMA integrity_check")[0][0]
            print("SQLite reopen:",count,"projects • integrity:",integrity)
            guard integrity=="ok",count=="1" else{finish(1);return}
            if let path=ProcessInfo.processInfo.environment["QA_IMAGE"] {
                d.web.takeSnapshot(with:nil){image,_ in
                    if let data=image?.tiffRepresentation{try? NSBitmapImageRep(data:data)?.representation(using:.png,properties:[:])?.write(to:URL(fileURLWithPath:path))}
                    finish(0)
                }
            }else{finish(0)}
        }
    }
}
