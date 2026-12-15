const Arc=(()=>{
function validate(a,revision,n){
 const ok=(x)=>{if(!x)throw Error('清单与审片版本不符，或没有入选菜品')}
 ok(a?.revision===revision&&typeof a.fast==='boolean'&&Array.isArray(a.groups)&&a.groups.length===3&&a.groups.every(Array.isArray)&&Array.isArray(a.off))
 const ids=a.groups.flat()
 ok(ids.length===n-2&&new Set(ids).size===n-2&&ids.every(i=>Number.isInteger(i)&&i>=1&&i<n-1))
 ok(a.off.length<n-2&&a.off.every(i=>ids.includes(i))&&new Set(a.off).size===a.off.length)
}
function plan(a,n){
 let total=0
 const speeds=a.fast?[640,400,240]:[920,560,320],shots=[]
 function add(id,ms,label){shots.push({id,label,ms,start:total}); total+=ms}
 add(0,1400,'片头')
 a.groups.forEach((g,s)=>g.forEach(i=>{if(!a.off.includes(i))add(i,speeds[s],['前段','中段','后段'][s])}))
 add(n-1,2000,'片尾')
 return {shots,total,speeds}
}
function mix(shots,total,frames,bank,bgm,decode){
 const out=new Float32Array(total*96)
 if(bgm){
  const song=decode(bgm),n=Math.min(song.length,out.length)
  for(let i=0;i<n;i++)out[i]=song[i]/32768*.72*Math.min(1,(n-i)/33600)
 }
 const clips=new Map()
 for(const {id,start} of shots){
  const key=frames[id].cue
  if(!key||!Object.hasOwn(bank,key))continue
  if(!clips.has(key))clips.set(key,decode(bank[key]))
  const pcm=clips.get(key),j=start*96
  for(let i=0;i<pcm.length&&i+j<out.length;i++)out[i+j]+=pcm[i]/32768
 }
 let peak=1
 for(const e of out)peak=Math.max(peak,Math.abs(e))
 if(peak>1)for(let i=0;i<out.length;i++)out[i]/=peak
 return out
}
return {validate,plan,mix}
})()
if(typeof module!=='undefined')module.exports=Arc

