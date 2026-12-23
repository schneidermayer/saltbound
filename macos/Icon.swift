import AppKit

let folder = URL(fileURLWithPath:CommandLine.arguments[1])
for size in [16,32,128,256,512] {
    for scale in [1,2] {
        let dim = size*scale
        let image = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:dim,pixelsHigh:dim,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        let context=NSGraphicsContext(bitmapImageRep:image)!
        NSGraphicsContext.current=context
        context.cgContext.scaleBy(x:CGFloat(dim)/1024,y:CGFloat(dim)/1024)
        let bounds=NSRect(x:53,y:53,width:918,height:918)
        let tile=NSBezierPath(roundedRect:bounds,xRadius:213,yRadius:213)
        let dark=NSColor(srgbRed:0.034,green:0.061,blue:0.09,alpha:1)
        let teal=NSColor(srgbRed:0.11,green:0.37,blue:0.38,alpha:1)
        let gold=NSColor(srgbRed:0.93,green:0.69,blue:0.32,alpha:1)
        let light=NSColor(srgbRed:1,green:0.97,blue:0.76,alpha:1)
        NSGradient(starting:dark,ending:teal)!.draw(in:tile,angle:65)
        gold.setStroke()
        tile.lineWidth=12
        tile.stroke()
        func polygon(_ points:[(CGFloat,CGFloat)])->NSBezierPath{
            let path=NSBezierPath()
            for (i,p) in points.enumerated(){
                if i==0{path.move(to:.init(x:p.0,y:p.1))}else{path.line(to:.init(x:p.0,y:p.1))}
            }
            path.close()
            return path
        }
        let diamond=polygon([(512,130),(838,512),(512,894),(186,512)])
        diamond.lineWidth=21;diamond.stroke()
        for radius:CGFloat in [156,220]{
            let circle=NSBezierPath(ovalIn:NSRect(x:512-radius,y:512-radius,width:radius*2,height:radius*2))
            circle.lineWidth=11
            circle.stroke()
        }
        let star=polygon([(512,106),(572,450),(906,512),(572,574),(512,918),(452,574),(118,512),(452,450)])
        NSGradient(starting:gold,ending:light)!.draw(in:star,angle:90)
        dark.setFill()
        polygon([(512,435),(566,512),(512,589),(458,512)]).fill()
        NSGraphicsContext.restoreGraphicsState()
        let name="icon_\(size)x\(size)"+(scale==1 ? "" : "@2x")+".png"
        try image.representation(using:.png,properties:[:])!.write(to:folder.appendingPathComponent(name))
    }
}
