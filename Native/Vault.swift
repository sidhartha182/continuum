import Foundation
import CryptoKit
import CommonCrypto

enum Vault {
    static func salt()->Data { SymmetricKey(size:.bits128).withUnsafeBytes {Data($0)} }
    static func derive(_ password:String,_ salt:Data)throws->SymmetricKey{
        guard salt.count==16,!password.isEmpty else {throw Failure("Invalid vault credentials.")}
        var bytes=[UInt8](repeating:0,count:32)
        let result=password.withCString { p in
            salt.withUnsafeBytes { s in
                CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2),p,password.utf8.count,s.bindMemory(to:UInt8.self).baseAddress,16,CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256),600000,&bytes,32)
            }
        }
        guard result==kCCSuccess else{throw Failure("Cannot prepare vault.")}
        return SymmetricKey(data:bytes)
    }
    static func seal(_ text:String,_ key:SymmetricKey,_ label:String)throws->String{
        let box=try AES.GCM.seal(Data(text.utf8),using:key,authenticating:Data(label.utf8))
        guard let data=box.combined else{throw Failure("Encryption unavailable.")}
        return data.base64EncodedString()
    }
    static func open(_ text:String,_ key:SymmetricKey,_ label:String)throws->String{
        guard let data=Data(base64Encoded:text),let box=try? AES.GCM.SealedBox(combined:data),
              let clear=try? AES.GCM.open(box,using:key,authenticating:Data(label.utf8)),
              let result=String(data:clear,encoding:.utf8) else{throw Failure("Incorrect password or damaged encrypted data.")}
        return result
    }
    static func archive(_ text:String,_ password:String)throws->String{
        let s=salt()
        return try json(["format":"continuum-aes-1","salt":s.base64EncodedString(),"data":seal(text,derive(password,s),"archive-1")])
    }
    static func unpack(_ a:Object,_ password:String)throws->String{
        try open(a.str("data"),derive(password,Data(base64Encoded:a.str("salt")) ?? Data()),"archive-1")
    }
}
