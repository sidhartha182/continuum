import AppKit
import LocalAuthentication

func askPassword(_ title:String,_ creating:Bool=false)throws->String {
    let a=NSAlert()
    a.messageText=title
    a.informativeText=creating ? "Use at least 12 characters. Save your password safely. Lost passwords cannot be recovered.":"Enter the password for this encrypted content."
    let input=NSSecureTextField(frame:NSRect(x:0,y:0,width:290,height:24))
    let again=NSSecureTextField(frame:input.frame);again.placeholderString="Repeat password"
    let stack=NSStackView(views:creating ? [input,again]:[input]);stack.orientation = .vertical
    stack.frame=NSRect(x:0,y:0,width:290,height:creating ? 60:26)
    input.widthAnchor.constraint(equalToConstant:290).isActive=true
    again.widthAnchor.constraint(equalToConstant:290).isActive=true
    a.accessoryView=stack;a.window.initialFirstResponder=input
    a.addButton(withTitle:"Continue");a.addButton(withTitle:"Cancel")
    guard a.runModal() == .alertFirstButtonReturn else{throw Failure("Cancelled.")}
    if creating && (input.stringValue.count<12 || input.stringValue != again.stringValue){throw Failure("Passwords must match and contain at least 12 characters.")}
    return input.stringValue
}
func folder(_ title:String,_ url:URL?=nil)->URL?{
    let p=NSOpenPanel();p.canChooseDirectories=true;p.canChooseFiles=false;p.prompt=title;p.directoryURL=url
    return p.runModal() == .OK ? p.url:nil
}
func sessions(_ url:URL)->[URL]{
    let keys:[URLResourceKey]=[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey,.contentModificationDateKey]
    guard let files=FileManager.default.enumerator(at:url,includingPropertiesForKeys:keys,options:[.skipsHiddenFiles,.skipsPackageDescendants]) else{return []}
    var out=[(URL,Date)]()
    for case let u as URL in files {
        if files.level>5{files.skipDescendants();continue}
        guard u.pathExtension=="jsonl",let r=try? u.resourceValues(forKeys:Set(keys)),r.isRegularFile==true,r.isSymbolicLink != true,(r.fileSize ?? Int.max)<=8000000 else{continue}
        out.append((u,r.contentModificationDate ?? Date.distantPast))
        if out.count>=5000{break}
    }
    return out.sorted{$0.1>$1.1}.map{$0.0}
}
func gitSummary(_ dir:URL)throws->String{
    guard FileManager.default.fileExists(atPath:dir.appendingPathComponent(".git").path) else{throw Failure("Choose the root of a trusted Git working copy.")}
    func git(_ args:[String])throws->String{
        let p=Process(),pipe=Pipe()
        p.executableURL=URL(fileURLWithPath:"/usr/bin/git")
        p.arguments=["--no-pager","--no-optional-locks","-c","core.fsmonitor=false","-c","core.hooksPath=/dev/null","-c","color.ui=false","-C",dir.path]+args
        p.environment=["PATH":"/usr/bin:/bin","GIT_CONFIG_NOSYSTEM":"1","GIT_CONFIG_GLOBAL":"/dev/null","GIT_TERMINAL_PROMPT":"0","GIT_NO_LAZY_FETCH":"1"]
        p.standardOutput=pipe;p.standardError=FileHandle.nullDevice
        try p.run()
        DispatchQueue.global().asyncAfter(deadline:.now()+15){if p.isRunning{p.terminate()}}
        var data=Data()
        while let d=try pipe.fileHandleForReading.read(upToCount:32768),!d.isEmpty{if data.count<128000{data.append(d)}}
        p.waitUntilExit()
        guard p.terminationStatus==0 else{throw Failure("Git could not read this repository. Check command line tools and folder access.")}
        return String(decoding:data,as:UTF8.self)
    }
    let status=try git(["status","--short","--branch","--ignore-submodules=all"]).split(separator:"\n")
    let commits=(try? git(["log","--no-show-signature","-5","--format=%h %s"])) ?? ""
    var lines=["Fact: Git branch = "+String(status.first ?? "Unknown")]
    for line in status.dropFirst().prefix(50){lines.append("Reference: Changed file "+String(line))}
    for line in commits.split(separator:"\n"){lines.append("Fact: Commit "+String(line.prefix(180)))}
    return lines.joined(separator:"\n")
}
final class QuickPanel:NSPanel{
    override var canBecomeKey:Bool{true}
    override func cancelOperation(_ sender:Any?){orderOut(nil)}
}
extension Desktop {
    func authorize(_ done:@escaping(Bool)->Void){
        let ctx=LAContext()
        ctx.evaluatePolicy(.deviceOwnerAuthentication,localizedReason:"Unlock Continuum on this Mac"){ok,_ in DispatchQueue.main.async{done(ok)}}
    }
    func lockApp(){
        guard !locked else{return}
        locked=true;quick?.orderOut(nil);win.orderOut(nil)
        authorize{[self] ok in
            guard ok else{app.terminate(nil);return}
            locked=false;win.makeKeyAndOrderFront(nil)
        }
    }
    func showPanel(){
        guard !locked else{return}
        let p=QuickPanel(contentRect:NSRect(x:0,y:0,width:480,height:210),styleMask:[.titled,.closable,.utilityWindow],backing:.buffered,defer:false)
        p.title="Continuum   /   Quick actions";p.level = .floating;p.hidesOnDeactivate=true
        let projectMenu=NSPopUpButton(),ai=NSPopUpButton()
        let entries=quickList.filter{$0["archived"] as? Bool != true && $0["privateProject"] as? Bool != true}
        for e in entries{projectMenu.menu?.addItem(withTitle:e.str("name"),action:nil,keyEquivalent:"").representedObject=e.str("id")}
        ai.addItems(withTitles:["Claude","Codex","ChatGPT","Gemini"])
        let go=NSButton(title:"Resume",target:self,action:#selector(panelAction(_:)));go.tag=1;go.keyEquivalent="\r"
        let capture=NSButton(title:"Capture clipboard",target:self,action:#selector(panelAction(_:)));capture.tag=2
        let search=NSButton(title:"Search & commands",target:self,action:#selector(panelAction(_:)))
        let buttons=NSStackView(views:[go,capture,search])
        let stack=NSStackView(views:[NSTextField(labelWithString:"Project and handoff destination"),projectMenu,ai,buttons])
        stack.orientation = .vertical;stack.alignment = .leading;stack.spacing=12
        stack.frame=NSRect(x:22,y:18,width:436,height:172)
        for menu in [projectMenu,ai]{menu.widthAnchor.constraint(equalToConstant:430).isActive=true}
        go.isEnabled = !entries.isEmpty;capture.isEnabled=go.isEnabled
        p.contentView?.addSubview(stack);quick=p;quickProjects=projectMenu;quickAI=ai
        app.activate(ignoringOtherApps:true);p.center();p.makeKeyAndOrderFront(nil)
    }
    @objc func panelAction(_ sender:NSButton){
        guard !locked else{return}
        quick?.orderOut(nil);win.deminiaturize(nil);win.makeKeyAndOrderFront(nil)
        web.callAsyncJavaScript("return quickAction(action,id,ai)",arguments:["action":sender.tag,"id":quickProjects.selectedItem?.representedObject as? String ?? "","ai":quickAI.titleOfSelectedItem ?? "Claude"],in:nil,in:.page){_ in}
    }
}
