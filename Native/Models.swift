import AppKit
import Security

final class Models:NSObject,URLSessionTaskDelegate,@unchecked Sendable {
    static let allowed=["Ollama","OpenAI","Anthropic","Gemini","Compatible"]
    let service="local.continuum.providers"
    func endpoint(_ a:Object)throws->URL {
        let provider=a.str("provider"),model=a.str("model")
        switch provider {
        case "Ollama":return URL(string:"http://127.0.0.1:11434/api/"+(a.str("task")=="models" ? "tags":"chat"))!
        case "OpenAI":return URL(string:"https://api.openai.com/v1/chat/completions")!
        case "Anthropic":return URL(string:"https://api.anthropic.com/v1/messages")!
        case "Gemini":
            guard !model.isEmpty,model.range(of:"^[A-Za-z0-9._-]+$",options:.regularExpression) != nil else {throw Failure("Use a plain Gemini model ID.")}
            return URL(string:"https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent")!
        case "Compatible":
            guard let u=URL(string:a.str("endpoint")),u.scheme=="https",u.host != nil,u.password==nil,u.user==nil,u.query==nil,u.fragment==nil else {throw Failure("Use a complete HTTPS chat completions URL without credentials or query parameters.")}
            return u
        default:throw Failure("Choose a model provider.")
        }
    }
    func identity(_ a:Object)throws->Object {
        let provider=a.str("provider")
        guard Self.allowed.dropFirst().contains(provider) else{throw Failure("Invalid account.")}
        let account = provider=="Compatible" ? try endpoint(a).absoluteString : provider
        return [kSecClass as String:kSecClassGenericPassword,kSecAttrService as String:service,kSecAttrAccount as String:account]
    }
    @MainActor func manage(_ a:Object)throws->Bool {
        let q=try identity(a)
        let panel=NSAlert()
        panel.informativeText="Account • "+(q[kSecAttrAccount as String] as? String ?? "")
        if a.str("action")=="remove" {
            panel.messageText="Remove this API key from Keychain?"
            panel.addButton(withTitle:"Cancel");panel.addButton(withTitle:"Remove")
            guard panel.runModal() == .alertSecondButtonReturn else{return false}
            let status=SecItemDelete(q as CFDictionary)
            guard status==errSecSuccess || status==errSecItemNotFound else{throw Failure("Keychain denied access.")}
            return true
        }
        panel.messageText="Save API key in macOS Keychain"
        let field=NSSecureTextField(frame:NSRect(x:0,y:0,width:340,height:26))
        panel.accessoryView=field;panel.window.initialFirstResponder=field
        panel.addButton(withTitle:"Save");panel.addButton(withTitle:"Cancel")
        guard panel.runModal() == .alertFirstButtonReturn,!field.stringValue.isEmpty else{return false}
        let change=[kSecValueData as String:Data(field.stringValue.utf8)]
        var status=SecItemUpdate(q as CFDictionary,change as CFDictionary)
        if status==errSecItemNotFound{status=SecItemAdd(q.merging(change){_,b in b} as CFDictionary,nil)}
        guard status==errSecSuccess else{throw Failure("Could not save credential.")}
        return true
    }
    func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping (URLRequest?)->Void){completionHandler(nil)}
    @MainActor func ask(_ a:Object,reply:@escaping (Any?,String?)->Void)throws{
        let url=try endpoint(a),provider=a.str("provider"),text=a.str("text"),model=a.str("model")
        let local=provider=="Ollama",list=a.str("task")=="models" && local
        var req=URLRequest(url:url,timeoutInterval:local ? 120:60)
        if !list{
            guard !model.isEmpty,!text.isEmpty,text.utf8.count<96000 else{throw Failure("Choose a model and limit the selection to 96 KB.")}
            if !local {
                let alert=NSAlert();alert.messageText="Send this content to \(url.host ?? provider)?"
                alert.informativeText="Model • "+model+"\nYour provider may charge for this request. Only approve after reviewing the full prompt."
                let scroll=NSScrollView(frame:NSRect(x:0,y:0,width:460,height:250))
                let preview=NSTextView(frame:scroll.bounds);preview.string=text;preview.isEditable=false;preview.isVerticallyResizable=true
                scroll.hasVerticalScroller=true;scroll.documentView=preview;alert.accessoryView=scroll
                alert.addButton(withTitle:"Cancel");alert.addButton(withTitle:"Send once")
                guard alert.runModal() == .alertSecondButtonReturn else {reply(nil,"Cancelled.");return}
                var q=try identity(a);q[kSecReturnData as String]=true
                var item:CFTypeRef?
                guard SecItemCopyMatching(q as CFDictionary,&item)==errSecSuccess,let data=item as? Data,let key=String(data:data,encoding:.utf8) else{throw Failure("Save an API key in Settings first.")}
                if provider=="Anthropic"{req.setValue(key,forHTTPHeaderField:"x-api-key");req.setValue("2023-06-01",forHTTPHeaderField:"anthropic-version")}
                else if provider=="Gemini"{req.setValue(key,forHTTPHeaderField:"x-goog-api-key")}
                else{req.setValue("Bearer "+key,forHTTPHeaderField:"Authorization")}
            }
            var body:Object=["model":model,"messages":[["role":"user","content":text]],"stream":false]
            if provider=="Anthropic"{body["max_tokens"]=2048}
            if provider=="Gemini"{body=["contents":[["parts":[["text":text]]]]]}
            req.httpMethod="POST";req.httpBody=try JSONSerialization.data(withJSONObject:body)
            req.setValue("application/json",forHTTPHeaderField:"Content-Type")
        }
        let c=URLSessionConfiguration.ephemeral;c.urlCredentialStorage=nil;c.httpCookieStorage=nil;c.urlCache=nil
        let session=URLSession(configuration:c,delegate:self,delegateQueue:.main)
        session.dataTask(with:req){data,response,error in
            defer{session.finishTasksAndInvalidate()}
            let status=(response as? HTTPURLResponse)?.statusCode ?? 0
            guard error==nil,(200..<300).contains(status),let data=data,data.count<4_000_000,let result=try? JSONSerialization.jsonObject(with:data) as? Object else{
                reply(nil,"\(provider) unavailable (HTTP \(status)). Check the endpoint, runtime, model and credentials.");return
            }
            if list{reply((result["models"] as? [Object] ?? []).map{$0.str("name")},nil);return}
            var output=result.obj("message").str("content")
            if provider=="Gemini"{output=(((result["candidates"] as? [Object])?.first?.obj("content")["parts"] as? [Object])?.first?.str("text")) ?? ""}
            else if provider=="Anthropic"{output=(result["content"] as? [Object])?.first?.str("text") ?? ""}
            else if !local{output=(result["choices"] as? [Object])?.first?.obj("message").str("content") ?? ""}
            if output.isEmpty{reply(nil,"No text in the response.")}else{reply(output,nil)}
        }.resume()
    }
}
