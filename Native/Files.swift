import Foundation
func readRegular(_ url:URL,_ max:Int)throws->Data?{
    if !FileManager.default.fileExists(atPath:url.path){return nil}
    let meta=try url.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
    guard meta.isRegularFile==true,meta.isSymbolicLink != true,(meta.fileSize ?? Int.max)<=max else{throw Failure("Choose a regular file smaller than \(max/1_000_000) MB.")}
    return try Data(contentsOf:url)
}
func appendReviewed(_ url:URL,_ old:Data?,_ new:String)throws {
    guard try readRegular(url,1_000_000)==old else{throw Failure("The file changed. Review a new diff.")}
    if let d=old{try d.write(to:url.appendingPathExtension("continuum-"+UUID().uuidString+".bak"),options:.withoutOverwriting)}
    try Data(new.utf8).write(to:url,options:old==nil ? .withoutOverwriting:.atomic)
}
