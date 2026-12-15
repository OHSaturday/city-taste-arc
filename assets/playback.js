const soundDesk=(()=>{
 let ac,gain,muted=false,src,clock
 const decode=v=>{const b=Uint8Array.from(atob(v),x=>x.charCodeAt(0));return new Int16Array(b.buffer)}
 function stop(){clock=null;if(src){src.stop();src.disconnect();src=null}}
 function mute(v){muted=v;if(gain)gain.gain.setTargetAtTime(v?0:1,ac.currentTime,.01)}
 function start(shots,ms,total){
  stop()
  try{
   if(!ac){ac=new AudioContext();gain=ac.createGain();gain.connect(ac.destination)}
   if(ac.state!=='running')ac.resume()
   gain.gain.value=muted?0:1
   const data=Arc.mix(shots,total,frames,audioData.bank,audioData.bgm,decode)
   const b=ac.createBuffer(2,data.length/2,48000)
   for(let j=0;j<2;j++){const v=b.getChannelData(j);for(let i=0;i<v.length;i++)v[i]=data[2*i+j]}
   src=ac.createBufferSource();src.buffer=b;src.connect(gain)
   clock={origin:ac.currentTime+.025,ms};src.start(clock.origin,ms/1000)
  }catch{stop();toast('浏览器音频不可用')}
 }
 function position(other){return clock&&ac.state==='running'?clock.ms+Math.max(0,(ac.currentTime-clock.origin)*1000):other}
 return {start,stop,mute,position}
})()
const ctx=$('effect').getContext('2d',{willReadFrequently:true})
const makeCanvas=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c}
const animate=effects(ctx,makeCanvas,1)
function drawFX(id,t,d,active){
 ctx.clearRect(0,0,1600,900)
 if(!active)return
 if(frames[id].fx==='water'){
   let plate=$('ending').querySelector('img')
   if(!plate.naturalWidth)return
   ctx.drawImage(plate,0,0,1600,900)
 }
 animate(frames[id],t,d)
}

