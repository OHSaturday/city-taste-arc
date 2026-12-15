'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto'),sharp=require('sharp')
const cp=require('child_process'),{once}=require('events'),Arc=require('../assets/engine.js')
const {createCanvas,ImageData}=require('@napi-rs/canvas')
const ff=process.env.FFMPEG_PATH||'ffmpeg'
const read=f=>fs.readFileSync(f,'utf8'),json=f=>JSON.parse(read(f).replace(/^\uFEFF/,''))
const assets=f=>path.join(__dirname,'../assets',f)
const txt=f=>read(assets(f))
const hash=x=>crypto.createHash('sha256').update(x).digest('hex').slice(0,16)
const safe=x=>JSON.stringify(x).replace(/</g,'\\u003c')
const [mode,file,selection,approval]=process.argv.slice(2)
function ok(b,m){if(!b)throw Error(m)}
function audio(pathname){
 const a=cp.spawnSync(ff,['-nostdin','-v','error','-i',pathname,'-t','180','-vn','-ac','2','-ar','48000','-f','s16le','pipe:1'],{maxBuffer:40000000})
 ok(a.status===0&&a.stdout.length,'检查 FFmpeg 和用户提供的音频')
 return a.stdout.toString('base64')
}
async function main(){
 ok(file&&['review','check','render'].includes(mode),'arc.cjs review film.json | check film.json selection.json | render film.json selection.json --approved=HASH')
 const dir=path.dirname(path.resolve(file)),job=json(file)
 ok(job.city&&job.cityEn&&Array.isArray(job.dishes)&&job.dishes.length,'需提供城市和菜单')
 const items=[{...job.opening,name:'舌尖上的'+job.city+'·弧度版',en:'A TASTE OF '+job.cityEn+' · ARC EDITION'},...job.dishes,job.ending]
 const bank=json(assets('foley.json'))
 const frames=items.map((v,id)=>{
  ok(v.name&&v.en&&v.file,'缺菜名、英文或图片 '+id)
  ok(!v.cue||Object.hasOwn(bank,v.cue),'音效名称错误')
  ok(!v.bleed||(v.bleed>=.65&&v.bleed<=1),'bleed 超出范围')
  return {id,name:v.name,en:v.en.toUpperCase(),fx:v.fx||'still',vents:v.vents,cue:v.cue,dark:v.dark===true}
 })
 const sources=items.map(v=>path.resolve(dir,v.file))
 const initial=[[],[],[]]
 job.dishes.forEach((dish,k)=>{ok([0,1,2].includes(dish.group),'group 必须是 0/1/2');initial[dish.group].push(k+1)})
 const bgm=job.audio?audio(path.resolve(dir,job.audio)):''
 const revision=hash(JSON.stringify([job,sources.map(p=>hash(fs.readFileSync(p))),hash(bgm),hash(JSON.stringify(bank)),...['engine.js','effects.js','review.html','playback.js'].map(n=>hash(txt(n))),hash(read(path.join(__dirname,'layout.cjs')))]))
 const cache=path.join(dir,'.arc-'+hash(JSON.stringify([items,hash(read(path.join(__dirname,'layout.cjs'))),sources.map(p=>hash(fs.readFileSync(p)))])))
 const plates=frames.map(f=>path.join(cache,f.id+'.png'))
 const fingerprint=()=>hash(JSON.stringify(plates.map(p=>hash(fs.readFileSync(p)))))
 if(mode==='review'){
  fs.mkdirSync(cache,{recursive:true})
  if(!fs.existsSync(path.join(cache,'digest'))||!plates.every(p=>fs.existsSync(p))||fingerprint()!==read(path.join(cache,'digest'))){
   await require('./layout.cjs')(frames.map((f,i)=>({...f,path:sources[i],rim:items[i].rim,bleed:items[i].bleed})),cache)
   fs.writeFileSync(path.join(cache,'digest'),fingerprint())
  }
  for(const f of frames)f.src='data:image/jpeg;base64,'+(await sharp(plates[f.id]).resize(1600,900).jpeg({quality:90}).toBuffer()).toString('base64')
  const data={frames,revision,initial},lib=txt('engine.js')+'\n'+txt('effects.js')
  const fx='const audioData='+safe({bank,bgm})+';\n'+txt('playback.js')
  const page=txt('review.html').replace('__LIB__',()=>lib).replace('__FX__',()=>fx).replace('__FRAMES__',()=>safe(data))
  const out=path.join(dir,'review-'+revision+'.html')
  fs.writeFileSync(out,page);console.log(out);return
 }
 ok(fs.existsSync(path.join(cache,'digest'))&&fingerprint()===read(path.join(cache,'digest')),'请先生成或更新审片页')
 ok(selection,'请提供当前选图清单')
 const edit=json(selection)
 Arc.validate(edit,revision,frames.length)
 const {shots,total}=Arc.plan(edit,frames.length)
 const code=hash(JSON.stringify([revision,edit,shots,fingerprint()]))
 const summary=shots.map(q=>[q.start/1000,q.ms/1000,q.label,frames[q.id].name].join('  ')).join('\n')
 console.log(summary,'\n时长',total/1000,'秒  审片编号',code)
 if(mode==='check')return
 ok(approval==='--approved='+code,'缺少与当前片单对应的确认编号')
 const out=path.join(dir,'film-'+code+'.mp4')
 ok(!fs.existsSync(out),'同一版成片已存在，请先核对输出')
 const mix=Arc.mix(shots,total,frames,bank,bgm,b=>{const raw=Buffer.from(b,'base64');return new Int16Array(raw.buffer,raw.byteOffset,raw.length/2)})
 const sound=path.join(cache,code+'.pcm')
 fs.writeFileSync(sound,Buffer.from(mix.buffer))
 const proc=cp.spawn(ff,['-nostdin','-loglevel','error','-n','-f','rawvideo','-pix_fmt','rgba','-video_size','3840x2160','-framerate','25','-i','pipe:0','-f','f32le','-ar','48000','-ac','2','-i',sound,'-map','0:v','-map','1:a','-vf','scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p,setsar=1','-color_range','tv','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-crf','14','-preset','medium','-profile:v','high','-force_key_frames',shots.map(q=>q.start/1000).join(','),'-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title='+frames[0].name,out],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 proc.stdin.on('error',e=>console.error(e.message))
 const exit=once(proc,'close')
 const canvas=createCanvas(3840,2160),c=canvas.getContext('2d')
 for(const q of shots){
  const anim=require(assets('effects.js'))(c,createCanvas)
  const img=await sharp(plates[q.id]).ensureAlpha().raw().toBuffer()
  const plate=new ImageData(new Uint8ClampedArray(img.buffer,img.byteOffset,img.length),3840,2160)
  for(let i=0;i<q.ms/40;i++){
   c.resetTransform();c.putImageData(plate,0,0);c.save();c.scale(2.4,2.4)
   anim(frames[q.id],i/25,q.ms/1000);c.restore()
   await new Promise((res,rej)=>proc.stdin.write(canvas.data(),e=>e?rej(e):res()))
  }
 }
 proc.stdin.end();ok((await exit)[0]===0,'FFmpeg 输出失败')
 console.log(out)
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
