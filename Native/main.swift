import AppKit
import WebKit
import Carbon.HIToolbox
import UniformTypeIdentifiers

let brand="Continuum"
let testing=ProcessInfo.processInfo.environment["CONTINUUM_QA"]=="1"
let app=NSApplication.shared
final class Desktop:NSObject,NSApplicationDelegate,WKScriptMessageHandlerWithReply,WKNavigationDelegate {
    var win:NSWindow!,web:WKWebView!,store:Store!
    let queue=DispatchQueue(label:"continuum.database",qos:.userInitiated)
    let models=Models()
    var pending:(URL,Data?,String)?
    var quick:QuickPanel?,quickProjects:NSPopUpButton!,quickAI:NSPopUpButton!
    var quickList=[Object](),locked=false,logs=[URL](),repos=[String:URL]()
    var hot:EventHotKeyRef?
    func applicationDidFinishLaunching(_ notification:Notification){
        do{
            let root=testing ? FileManager.default.temporaryDirectory.appendingPathComponent("Continuum-QA-"+UUID().uuidString) : try FileManager.default.url(for:.applicationSupportDirectory,in:.userDomainMask,appropriateFor:nil,create:true).appendingPathComponent(brand)
            store=try Store(root.appendingPathComponent("library.sqlite"))
            if testing{fputs("Test storage: "+root.path+"\n",stderr)}
        }catch{NSAlert(error:error).runModal();app.terminate(nil);return}
        if !testing && UserDefaults.standard.bool(forKey:"appLock"){
            locked=true
            authorize{[self] ok in
                guard ok else{app.terminate(nil);return}
                locked=false;start()
            }
        }else{start()}
    }
    func start(){
        NotificationCenter.default.addObserver(self,selector:#selector(powerChanged),name:.NSProcessInfoPowerStateDidChange,object:nil)
        let menu=NSMenu()
        func group(_ title:String)->NSMenu{
            let m=NSMenu(title:title);let entry=NSMenuItem();entry.submenu=m;menu.addItem(entry);return m
        }
        let main=group(brand)
        main.addItem(withTitle:"About "+brand,action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)),keyEquivalent:"")
        main.addItem(withTitle:"Hide "+brand,action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        main.addItem(withTitle:"Quit "+brand,action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let edit=group("Edit")
        for (title,cmd,key) in [("Undo","undo:","z"),("Redo","redo:","Z"),("Cut","cut:","x"),("Copy","copy:","c"),("Paste","paste:","v"),("Select All","selectAll:","a")]{edit.addItem(withTitle:title,action:Selector(cmd),keyEquivalent:key)}
        let window=group("Window")
        window.addItem(withTitle:"Minimize",action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        window.addItem(withTitle:"Close",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w");app.mainMenu=menu
        let cfg=WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:"native")
        let size=NSScreen.main?.visibleFrame.size ?? NSSize(width:1200,height:800)
        win=NSWindow(contentRect:NSRect(x:0,y:0,width:min(1390,size.width-30),height:min(915,size.height-70)),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        win.title=brand+(testing ? " • Isolated test":"")
        win.minSize=NSSize(width:740,height:590);win.center()
        if !testing{win.setFrameAutosaveName("ContinuumMain")}
        web=WKWebView(frame:win.contentView!.bounds,configuration:cfg)
        web.navigationDelegate=self;win.contentView=web;web.allowsMagnification=true
        let root=Bundle.main.resourceURL!.appendingPathComponent("UI")
        web.loadFileURL(root.appendingPathComponent("index.html"),allowingReadAccessTo:root)
        win.makeKeyAndOrderFront(nil);app.activate(ignoringOtherApps:true)
        var event=EventTypeSpec(eventClass:OSType(kEventClassKeyboard),eventKind:UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(),{_,_,ptr in
            guard let ptr=ptr else{return noErr}
            let client=Unmanaged<Desktop>.fromOpaque(ptr).takeUnretainedValue()
            client.showPanel();return noErr
        },1,&event,Unmanaged.passUnretained(self).toOpaque(),nil)
    }
    @objc func powerChanged(){
        DispatchQueue.main.async{[weak self] in
            self?.web?.evaluateJavaScript("call('power').then(v=>{power=v;appearance()})")
        }
    }
    func applicationDidResignActive(_ notification:Notification){
        quick?.orderOut(nil)
        if let web=web {web.evaluateJavaScript("window.trimIdle?.()")}
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        decisionHandler(action.request.url?.isFileURL == true && action.request.url?.standardizedFileURL.path==Bundle.main.resourceURL!.appendingPathComponent("UI/index.html").standardizedFileURL.path ? .allow:.cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){webView.reload()}
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        #if QA
        if testing {runQA(self)}
        #endif
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage,replyHandler reply:@escaping(Any?,String?)->Void){
        guard message.frameInfo.isMainFrame,let body=message.body as? Object else{reply(nil,"Invalid message");return}
        let a=body.obj("args"),op=body.str("op")
        do{
            switch op{
            #if QA
            case "capture":
                let name=a.str("name")
                guard testing,["Workspace","Conflict","Handoff","Grid","Board","DNA"].contains(name),let dir=ProcessInfo.processInfo.environment["QA_SCREENSHOTS"] else{reply(false,nil);return}
                web.takeSnapshot(with:nil){image,_ in
                    if let data=image?.tiffRepresentation{
                        try? NSBitmapImageRep(data:data)?.representation(using:.png,properties:[:])?.write(to:URL(fileURLWithPath:dir).appendingPathComponent(name+".png"))
                    }
                    reply(true,nil)
                }
            #endif
            case "quickList":quickList=a["list"] as? [Object] ?? [];reply(true,nil)
            case "panel":showPanel();reply(true,nil)
            case "power":reply(["low":ProcessInfo.processInfo.isLowPowerModeEnabled,"lock":UserDefaults.standard.bool(forKey:"appLock")],nil)
            case "toggleLock":
                authorize{ok in
                    if ok{UserDefaults.standard.set(a["enabled"] as? Bool == true,forKey:"appLock")}
                    reply(ok,nil)
                }
            case "lock":reply(true,nil);lockApp()
            case "clipboard":
                guard let t=NSPasteboard.general.string(forType:.string),t.utf8.count<=8000000 else{throw Failure("Copy text up to 8 MB first.")}
                reply(t,nil)
            case "discover":
                guard let root=folder("Find Codex sessions",FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".codex/sessions")) else{reply(false,nil);return}
                queue.async{[self] in
                    let found=sessions(root)
                    DispatchQueue.main.async{[self] in logs=found;reply(found.map{$0.lastPathComponent},nil)}
                }
            case "session":
                let i=a.num("index")
                guard logs.indices.contains(i),let d=try readRegular(logs[i],8000000),let t=String(data:d,encoding:.utf8) else{throw Failure("Session unavailable.")}
                reply(["name":logs[i].lastPathComponent,"text":t],nil)
            case "git":
                let id=a.str("id")
                if repos[id]==nil || a["choose"] as? Bool == true{
                    guard let url=folder("Read trusted Git repository") else{reply(false,nil);return}
                    repos[id]=url
                }
                let dir=repos[id]!
                queue.async{
                    do{let t=try gitSummary(dir);DispatchQueue.main.async{reply(["name":dir.lastPathComponent,"text":t],nil)}}
                    catch{DispatchQueue.main.async{reply(nil,error.localizedDescription)}}
                }
            case "unlock","protect","sealBackup","openBackup":
                let creating=op=="protect" || op=="sealBackup"
                let password=try askPassword(creating ? "Set encryption password":"Unlock encrypted content",creating)
                queue.async{[self] in
                    do{
                        var result:Any=true
                        let id=a.str("id")
                        switch op{
                        case "unlock":try store.unlock(id,password)
                        case "protect":try store.protect(id,a.num("seq"),password)
                        case "sealBackup":result=try Vault.archive(store.perform("backup",a) as! String,password)
                        default:
                            var payload=try store.perform("unpack",["text":Vault.unpack(parse(a.str("text")),password)]) as! Object
                            payload["restoreTicket"]=try store.prepareRestore(password)
                            result=payload
                        }
                        let value=result
                        DispatchQueue.main.async{reply(value,nil)}
                    }catch{DispatchQueue.main.async{reply(nil,error.localizedDescription)}}
                }
            case "quit":reply(true,nil);app.terminate(nil)
            case "hotkey":
                if let h=hot{UnregisterEventHotKey(h);hot=nil}
                if let k=["K":kVK_ANSI_K,"J":kVK_ANSI_J,"Space":kVK_Space][a.str("key")]{
                    guard RegisterEventHotKey(UInt32(k),UInt32(controlKey|optionKey),EventHotKeyID(signature:0x434f4e54,id:7),GetApplicationEventTarget(),0,&hot)==noErr else{throw Failure("Global shortcut unavailable. Choose another.")}
                }
                reply(true,nil)
            case "copy":
                NSPasteboard.general.clearContents()
                reply(NSPasteboard.general.setString(a.str("text"),forType:.string),nil)
                if a["clear"] as? Bool == true{
                    let count=NSPasteboard.general.changeCount
                    DispatchQueue.main.asyncAfter(deadline:.now()+60){
                        if NSPasteboard.general.changeCount==count{NSPasteboard.general.clearContents()}
                    }
                }
            case "key":reply(try models.manage(a),nil)
            case "model":try models.ask(a,reply:reply)
            case "read":
                let panel=NSOpenPanel()
                panel.canChooseDirectories=false;panel.allowsMultipleSelection=false
                panel.allowedContentTypes=["md","markdown","txt","json","jsonl","log","yaml","yml","rst","csv","toml","swift","ts","js","py","kt","html"].compactMap{UTType(filenameExtension:$0)}
                if panel.runModal() != .OK || panel.url==nil{reply(false,nil);return}
                let url=panel.url!
                let maxBytes=a.str("type")=="backup" ? 250_000_000:8_000_000
                guard let d=try readRegular(url,maxBytes),let text=String(data:d,encoding:.utf8),!text.contains("\0") else {throw Failure("Choose a UTF-8 text file.")}
                reply(["name":url.lastPathComponent,"text":text],nil)
            case "write":
                let panel=NSSavePanel();panel.nameFieldStringValue=URL(fileURLWithPath:a.str("name")).lastPathComponent
                guard panel.runModal() == .OK,let url=panel.url else {reply(false,nil);return}
                guard ["md","txt","json"].contains(url.pathExtension.lowercased()),!["agents.md","claude.md"].contains(url.lastPathComponent.lowercased()) else {throw Failure("Choose .md, .txt or .json. For instructions use Review project file.")}
                try Data(a.str("text").utf8).write(to:url,options:.atomic);reply(true,nil)
            case "inspect":
                pending=nil
                let name=a.str("file")
                guard ["AGENTS.md","CLAUDE.md"].contains(name) else{throw Failure("Unsupported instructions.")}
                let panel=NSOpenPanel();panel.canChooseDirectories=true;panel.canChooseFiles=false;panel.prompt="Review folder"
                guard panel.runModal() == .OK,let dir=panel.url else {reply(false,nil);return}
                let url=dir.appendingPathComponent(name),old=try readRegular(url,1_000_000)
                guard let text=String(data:old ?? Data(),encoding:.utf8) else{throw Failure("Existing file is not UTF-8.")}
                let addition="\n\n<!-- Continuum handoff -->\n"+a.str("text")+"\n"
                pending=(url,old,text+addition)
                reply(["path":url.path,"previous":text,"addition":addition],nil)
            case "append":
                guard let (url,old,new)=pending else {throw Failure("Review the changes first.")}
                pending=nil
                let alert=NSAlert();alert.messageText="Apply the reviewed addition to \(url.lastPathComponent)?";alert.informativeText=url.path
                alert.addButton(withTitle:"Cancel");alert.addButton(withTitle:"Apply")
                guard alert.runModal() == .alertSecondButtonReturn else {reply(false,nil);return}
                try appendReviewed(url,old,new)
                reply(true,nil)
            default:
                queue.async{[self] in
                    do{let result=try store.perform(op,a);DispatchQueue.main.async{reply(result,nil)}}
                    catch{DispatchQueue.main.async{reply(nil,error.localizedDescription)}}
                }
            }
        }catch{reply(nil,error.localizedDescription)}
    }
}
let desktop=Desktop()
app.setActivationPolicy(.regular)
app.delegate=desktop
app.run()
