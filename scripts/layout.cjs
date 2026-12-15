const sharp=require('sharp'),fs=require('fs'),path=require('path')
const {chromium}=require('playwright'),S=2.4,W=3840,H=2160
// Sample the rear rim in 41 columns. Ignore local steam or protruding details.
function locate(raw,w,h){
 const pts=[]
 for(let i=0;i<=40;i++){
  const x=Math.min(w-3,Math.max(2,Math.round(w*i/40)))
  let best=0,at=0
  for(let y=Math.round(.30*h);y<=.66*h;y++){
   let z=0
   for(let k=-6;k<9;k++)z+=Math.abs(raw[3*((y-2)*w+x)+k]-raw[3*((y+1)*w+x)+k])
   if(z>best){best=z;at=y}
   if(z>600)break
  }
  if(best>260)pts.push([(i-20)/20,at])
 }
 function fit(a){
  const degree=5, m=Array.from({length:degree},(_,j)=>Array.from({length:degree+1},(_,k)=>a.reduce((v,[x,y])=>v+x**j*(k===degree?y:x**k),0)))
  for(let j=0;j<degree;j++){
   const r=m[j][j];if(Math.abs(r)<1e-9)throw Error('弧线采样不足，请手动指定 rim')
   m[j]=m[j].map(v=>v/r)
   for(let k=0;k<degree;k++)if(k!==j){const f=m[k][j];m[k]=m[k].map((v,i)=>v-f*m[j][i])}
  }
  return m.map(row=>row[degree])
 }
 let poly=fit(pts)
 for(const margin of [.052,.032,.018,.009]){
  const good=pts.filter(([q,y])=>Math.abs(y-poly.reduce((v,r,j)=>v+r*q**j,0))<h*margin)
  if(good.length>=19)poly=fit(good)
 }
 return poly
}

const dim={width:W,height:H,channels:4}
// Separable Lanczos reconstruction at the final raster with one pass per axis.
// Match framing of the approved 900-line film without using a compressed frame.
const lut=new Float64Array(4096*6)
function sinc(t){return t===0?1:Math.sin(t*Math.PI)/(t*Math.PI)}
for(let n=0;n<4096;n++){
 let sum=0
 for(let j=0;j<6;j++){const t=j-2-n/4096;sum+=lut[n*6+j]=sinc(t)*sinc(t/3)}
 for(let j=0;j<6;j++)lut[n*6+j]/=sum
}
const clamp=(t,hi)=>t<0?0:t>hi?hi:t
function upscale(rgb,o){
 const {w,h,poly}=o,lines=new Float32Array(W*h*3),out=new Uint8ClampedArray(W*H*4)
 const tops=new Float64Array(W),lowers=new Float64Array(W),dest=new Float64Array(W)
 for(let x=0;x<W;x++){
  const pos=(x+.5)*w/W-.5,i=Math.floor(pos),a=(4096*(pos-i)|0)*6
  const q=2*(x+.5)/W-1,src=poly.reduce((v,r,j)=>v+r*q**j,0)
  dest[x]=(436.5+100.5*q*q)*S
  tops[x]=src/dest[x]
  lowers[x]=(h-src)/(H-dest[x])*(o.bleed||1)
  const idx=Array.from({length:6},(_,j)=>clamp(i+j-2,w-1)*3)
  for(let y=0;y<h;y++){
   const b=y*w*3,m=(y*W+x)*3
   for(let c=0;c<3;c++){
    let acc=0
    for(let j=0;j<6;j++)acc+=rgb[b+c+idx[j]]*lut[a+j]
    lines[m+c]=acc
   }
  }
 }
 const stride=W*3
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const p=(y+.5<=dest[x]?(y+.5)*tops[x]:dest[x]*tops[x]+(y+.5-dest[x])*lowers[x])-.5
  const z=Math.floor(p),a=(4096*(p-z)|0)*6
  let r=0,g=0,b=0
  for(let j=0;j<6;j++){
   const n=clamp(z+j-2,h-1)*stride+x*3,v=lut[a+j]
   r+=lines[n]*v;g+=lines[n+1]*v;b+=lines[n+2]*v
  }
  const i=(y*W+x)*4;out[i]=r;out[i+1]=g;out[i+2]=b;out[i+3]=255
 }
 return Buffer.from(out.buffer)
}
async function typeset(o){
 const s=2.4,c=document.querySelector('canvas'),ctx=c.getContext('2d')
 ctx.clearRect(0,0,c.width,c.height)
 const cover=o.id===0,cn=cover?73:56,eng=cover?33:27
 const zh='650 '+cn*s+'px "Noto Serif SC","Noto Serif CJK SC","Songti SC","SimSun",serif',en=eng*s+'px "Impact","Oswald","Arial Narrow","Arial",sans-serif'
 await Promise.all([document.fonts.load(zh,o.name),document.fonts.load(en,o.en)])
 const line=(text,y,font,scale,spacing)=>{
  ctx.save();ctx.font=font;ctx.letterSpacing=(spacing*s)+'px';ctx.textAlign='center'
  ctx.fillStyle=o.dark?'#111612':'#fffdf7'
  ctx.shadowColor=o.dark?'rgba(255,255,248,.4)':'rgba(0,0,0,.66)'
  ctx.shadowOffsetY=1.6*s;ctx.shadowOffsetX=.3*s;ctx.shadowBlur=2.8*s
  const t=ctx.measureText(text)
  ctx.translate((800+spacing*.5)*s,y*s-360);ctx.scale(Math.min(scale,3480/t.width),1)
  ctx.fillText(text,0,(t.actualBoundingBoxAscent-t.actualBoundingBoxDescent)/2)
  ctx.restore()
  
 }
 line(o.name.replace('·','\u2005·\u2005'),cover?224:244.6,zh,1,cover?2:.3)
 line(o.en,cover?311:313,en,.95,cover?1.65:.95)
 return c.toDataURL('image/png').split(',')[1]
}
async function prepare(items,folder){
 const b=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})})
 try{
  const p=await b.newPage()
  await p.setContent('<canvas width="3840" height="520"></canvas>')
  const fonts=await p.evaluate(()=>['Noto Serif SC','Impact'].filter(f=>!document.fonts.check('30px "'+f+'"')))
  if(fonts.length)console.warn('核对本机回退字形',fonts)
  for(const item of items){
   const file=path.join(folder,item.id+'.png')
   const [type,{data,info}]=await Promise.all([p.evaluate(typeset,item),sharp(item.path).rotate().toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true})])
   const {width:w,height:h}=info
   if(Math.abs(w/h-16/9)>.06||info.channels!==3||h<240)throw Error('请提供全幅 16:9 无字图 '+item.name)
   let poly=item.rim?item.rim.map(v=>v*h):locate(data,w,h)
   if(poly.length<2||poly.length>6||!poly.every(Number.isFinite))throw Error('检查 rim 参数')
   for(let k=-100;k<=100;k++){
    const y=poly.reduce((v,r,j)=>v+r*(k/100)**j,0)/h
    if(y<.22||y>.82)throw Error('弧线检测异常，需指定 rim '+item.name)
   }
   const tex=upscale(data,{...item,w,h,poly})
   await sharp(tex,{raw:dim}).composite([{input:Buffer.from(type,'base64'),left:0,top:360}]).png({compressionLevel:2}).toFile(file)
   console.log(item.id,item.name,'rim',poly.map(v=>(v/h).toFixed(4)).join(' '))
  }
 }finally{await b.close()}
}
module.exports=prepare

