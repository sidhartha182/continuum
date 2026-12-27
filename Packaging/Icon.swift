import AppKit
let size=1024
let img=NSImage(size:NSSize(width:size,height:size))
img.lockFocus()
let box=NSRect(x:66,y:66,width:892,height:892)
let mask=NSBezierPath(roundedRect:box,xRadius:207,yRadius:207)
NSGradient(colors:[NSColor(srgbRed:0.08,green:0.19,blue:0.24,alpha:1),NSColor(srgbRed:0.09,green:0.47,blue:0.40,alpha:1)])!.draw(in:mask,angle:52)
mask.addClip()
func point(_ x:CGFloat,_ y:CGFloat)->CGPoint{CGPoint(x:x,y:y)}
func curve(_ pts:[CGPoint],_ color:NSColor,_ width:CGFloat){
 let p=NSBezierPath();p.move(to:pts[0])
 for i in stride(from:1,to:pts.count,by:3){p.curve(to:pts[i+2],controlPoint1:pts[i],controlPoint2:pts[i+1])}
 p.lineWidth=width;p.lineCapStyle = .round;color.setStroke();p.stroke()
}
let cream=NSColor(srgbRed:0.99,green:0.97,blue:0.85,alpha:1)
let mint=NSColor(srgbRed:0.49,green:0.93,blue:0.8,alpha:1)
for i in 0..<17{
 let v=CGFloat(i*17)
 curve([point(-10,230+v),point(310,490+v),point(490,-190+v),point(1100,260+v)],mint.withAlphaComponent(0.12),4)
}
curve([point(510,512),point(615,689),point(813,730),point(813,512),point(813,302),point(629,306),point(510,512)],mint,72)
curve([point(510,512),point(405,335),point(211,294),point(211,512),point(211,722),point(391,718),point(510,512)],cream,72)
for x in [211,813]{
 let hole=NSBezierPath(ovalIn:NSRect(x:x-66,y:446,width:132,height:132))
 cream.setFill();hole.fill();NSColor(srgbRed:0.06,green:0.31,blue:0.29,alpha:1).setFill()
 NSBezierPath(ovalIn:NSRect(x:x-31,y:481,width:62,height:62)).fill()
}
img.unlockFocus()
try NSBitmapImageRep(data:img.tiffRepresentation!)!.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"build/icon.png"))
