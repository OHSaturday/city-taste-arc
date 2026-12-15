'use strict'
function effects(c,createCanvas,R=2.4){
/* Transparent, time-addressable steam. No frame history is used when seeking. */
var drawVapor = (() => {
  const W=180, H=248, field=new Float32Array(256*256);
  let seed=0x16b41d, scratch, paint, rgba;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2147483648-1);
  const smooth=z=>z*z*(3-2*z);
  const sat=z=>z<0?0:z>1?1:z;
  // Periodic turbulence at several scales, interpolated again at render time.
  for(let n=4,amp=.94;n<=128;n*=2,amp*=.56){
    const grid=Float32Array.from({length:n*n},random);
    for(let j=0;j<256;j++){
      const y=j*n/256, i=y|0, v=smooth(y-i), a=i*n, b=((i+1)&(n-1))*n;
      for(let k=0;k<256;k++){
        const x=k*n/256, l=x|0, r=(l+1)&(n-1), u=smooth(x-l);
        const top=grid[a+l]+u*(grid[a+r]-grid[a+l]);
        const bot=grid[b+l]+u*(grid[b+r]-grid[b+l]);
        field[(j<<8)+k]+=amp*(top+v*(bot-top));
      }
    }
  }
  function sample(x,y){
    const i=Math.floor(x), j=Math.floor(y), f=x-i, g=y-j;
    const a=(j&255)<<8,b=((j+1)&255)<<8,l=i&255,r=(i+1)&255;
    const t=field[a+l]+f*(field[a+r]-field[a+l]);
    const d=field[b+l]+f*(field[b+r]-field[b+l]);
    return t+g*(d-t);
  }
  function plume(x,y,w,h,s,t){
    const pixels=rgba.data;
    const p=(x*.471+y*.282+w*1.51)%256, q=(x*.888-y*.165+h*.17)%256;
    const tick=t*(43+6*Math.sin(p));
    for(let row=0;row<H;row++){
      const v=1-(row+.5)/H, age=v*(1.18-.18*v);
      const rise=age*174-tick, drift=sample(p+tick*.13,q+rise*.83);
      const center=(.085+.25*v)*drift + .18*v*Math.cos(q+v*2+t*.91);
      const width=.185+.30*v, dx=(.076+.24*v);
      const fade=smooth(sat(v*8))*smooth(sat((1-v)*1.76))*(1-.27*v);
      const flux=fade*s*(.88+.32*sample(37+p,rise*.92+q-61));
      let older=0, last=0;
      for(let col=0;col<W;col++){
        const u=(col+.5)*(2/W)-1, z=u-center;
        const a=p+z*103, b=q+rise;
        const curl=sample(a-tick*.20,b*.70+16);
        const roll=sample(b*.78+72,a*.83+63+tick*.09);
        const wave=sample(a*1.56-26*roll+29,b*1.07+25*curl-tick*.1);
        const cloud=sample(a*1.8+31*curl+105,b*.86-19*roll+12);
        const offset=z+dx*(curl+.42*wave), r=offset/width;
        const core=sat(1-.75*r*r);
        const filament=1/(1+32*(r+.41*roll)*(r+.41*roll));
        const edge=1/(1+61*(r-.53+.34*cloud)*(r-.53+.34*cloud));
        const mist=sat(.60+cloud*.43+roll*.25+wave*.13);
        const density=flux*mist*(.39*core*core+.60*filament+.33*edge);
        const light=Math.max(0,density-older);
        const alpha=(density*72+light*48)*smooth(sat((1-Math.abs(u))*5));
        const idx=(row*W+col)*4;
        pixels[idx]=255;pixels[idx+1]=237+16*light;pixels[idx+2]=218+33*light;
        pixels[idx+3]=alpha;
        older=last;last=density;
      }
    }
    paint.putImageData(rgba,0,0);
  }
  return function drawVapor(ctx,t,vents){
    if(!vents || !vents.length)return;
    if(!scratch){
      scratch=createCanvas(W,H);
      paint=scratch.getContext('2d');rgba=paint.createImageData(W,H);
    }
    ctx.save();
    try{
      ctx.imageSmoothingEnabled=true;
      for(const [x,y,w,h,s=1] of vents){
        if(!(w>0&&h>0&&s>0))continue;
        plume(x,y,w,h,s,t);
        ctx.drawImage(scratch,x-w,y-h,w*2,h);
      }
    }finally{ctx.restore()}
  };
})();

const drawTea = (() => {
  const CX=1203,CY=744,tilt=.202,pi=Math.PI
  const square=n=>n*n, gauss=x=>Math.exp(-x*x)
  const sat=x=>x<0?0:x>1?1:x
  const smooth=x=>{x=sat(x);return x*x*(3-2*x)}
  const X=500,Y=498,W=1100*R,H=900*R-Math.floor(498*R),U=Math.floor(X*R),V=Math.floor(Y*R)
  let surface,pixels,frame,plate
  const shape=new Float32Array(1800),slopes=new Float32Array(1800)
  function init(){
    const cvs=createCanvas(W,H);surface=cvs.getContext("2d");plate=c.getImageData(U,V,W,H).data
    frame=surface.createImageData(W,H);pixels=frame.data
  }
  // Damped radial capillary-gravity waves emitted by the first impact,
  // the collapse of the cavity and the smaller returning bead.
  function wave(r,t,mag){
    if(t<0)return 0
    const crest=32+t*492,span=38+109*t,d=(r-crest)/span
    return mag*smooth(t*17)*Math.exp(-1.35*t)*(
      12.2*gauss(d)*Math.cos(d*(2.4+2*t)-.56)
      +5.7*gauss((r-38-t*333)/(50+72*t))*Math.cos((r-38-t*333)/18)
      +2.6*gauss((r-25-231*t)/(42+t*82))*Math.sin((r-22-231*t)/13))
  }
  function heights(t){
    const rise=gauss((t-.295)/.115)*smooth((t-.128)*7)
    const high=78*rise+16*gauss((t-.57)/.115)+25*gauss((t-.865)/.1)
    for(let r=0;r<shape.length;r++){
      const axis=high*(.72*gauss(r/(10.8+5*(1-rise)))+.28*gauss(r/34))
      const crater=-36*gauss((t-.08)/.075)*gauss(r/(18+t*91))
      const crown=22*gauss((t-.091)/.062)*gauss((r-22-t*288)/14)
      shape[r]=axis+crater+crown+wave(r,t,1)+wave(r,t-.315,.47)+wave(r,t-.695,.43)
    }
    for(let i=1;i<1799;i++)slopes[i]=(shape[i+1]-shape[i-1])*.5
    slopes[0]=0
  }
  function bead(c,x,y,r,stretch,alpha=1){
    c.save()
    c.globalAlpha*=alpha;c.translate(x,y);c.scale(r,r*stretch)
    const g=c.createRadialGradient(.14,.34,.04,0,0,1.04)
    ;[[0,'#fff9bf'],[.15,'#ffc245'],[.4,'#ff8706'],[.67,'#b54905'],[.87,'#733101'],[.96,'#ed8815'],[1,'#fff7d8']].forEach(([p,k])=>g.addColorStop(p,k))
    c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,2*pi);c.fill();c.clip()
    const layer=c.createLinearGradient(0,-1,0,1)
    ;[[0,'#fff3c488'],[.13,'#ffc97c35'],[.4,'#682000af'],[.51,'#45140b72'],[.6,'#ffad2133'],[.85,'#fff68674'],[1,'#ff670034']].forEach(([p,k])=>layer.addColorStop(p,k))
    c.fillStyle=layer;c.fillRect(-1,-1,2,2)
    for(const [a,b,rx,ry,k] of [[.28,.61,.25,.14,'#fffbbc'],[-.48,-.68,.24,.072,'#fff4cc'],[-.36,-.72,.11,.053,'#fff'],[.47,-.31,.055,.055,'#ffeb9a']]){
      c.fillStyle=k;c.beginPath();c.ellipse(a,b,rx,ry,-.48,0,2*pi);c.fill()
    }
    c.restore()
  }
  // Project the water height field from back to front. Slope changes the
  // reflected light strip. The peak occludes the distant water at the impact.
  function ripple(ctx,t){
    if(!surface)init()
    heights(t);pixels.set(plate)
    const maxR=230+540*t, waveLife=(1-smooth((t-1.04)/.62))
    const left=Math.max(X,Math.floor(CX-maxR)),right=Math.min(1600,Math.ceil(CX+maxR))
    for(let col=Math.round(left*R);col<Math.round(right*R);col++){
      const x=(col+.5)/R
      const dx=x-CX,dx2=dx*dx
      const band=498+104*square((x-800)/800)
      let previous=-1
      const extent=Math.sqrt(Math.max(0,maxR*maxR-dx2))*tilt
      const stop=Math.min(915,CY+extent+1)
      const fadeX=smooth((x-X)/65)
      const step=(dx2<9000?.45:1)/R
      for(let yy=Math.max(band,CY-extent);yy<stop;yy+=step){
        const z=(yy-CY)/tilt,r=Math.sqrt(dx2+z*z+.01)
        const ri=r|0,rf=r-ri
        const h=shape[ri]+(shape[ri+1]-shape[ri])*rf
        const y=Math.floor((yy-h)*R)
        if(previous<0){previous=y-1}
        const start=previous+1;previous=y
        if(y<start||y<band*R||start>=900*R)continue
        const deriv=(slopes[ri]+(slopes[ri+1]-slopes[ri])*rf)
        const slopeX=deriv*dx/r,slopeZ=deriv*z/r
        const edge=smooth((yy-band)*.027)*waveLife*fadeX*smooth((maxR-r)/75)
        const df=1/(1+.95*(slopeX*slopeX+slopeZ*slopeZ))
        const sx=(dx+115-680*slopeX*df)/58,sy=(slopeZ+.035)*9
        const spec=1/(1+sx*sx+.2*sy*sy)
        const fresnel=1/(1+square((slopeZ-.125)*17))
        const rim=1/(1+square((slopeZ+.18)*25))
        const hot=1/(1+square((slopeZ-.059)*48)+square(sx*.53))
        const amp=Math.min(1,(Math.abs(deriv)*6+Math.abs(h)*.046))
        const screen=amp*edge
        const light=(spec*1.25+hot*.98+fresnel*(.24+.11*Math.sin(r*.028))+rim*.22)
        const shade=.72-.44*Math.min(1,Math.abs(deriv))-.20*sy/(1+sy*sy)
        let ri0=shade*136+light*322,gi0=shade*46+light*184,bi0=shade*9+light*63+hot*101
        if(r<165&&Math.abs(deriv)>.21){
          // The curved rebound jet also sees the white rim and a narrow vertical light source.
          const steep=smooth((Math.abs(deriv)-.21)*1.9)
          const az=dx/r
          const side=1/(1+square((az+.69)*10))
          const ray=1/(1+square((az-.29)*18))
          const g=1/(1+square((slopeZ+2.1)*2.3))
          const core=1/(1+square((az-.215)*4.7))
          const k=side*.53+ray*.82+core*.17+g*.2
          ri0+=(144+354*k-ri0)*steep
          gi0+=(43+203*k-gi0)*steep
          bi0+=(4+93*k-bi0)*steep
        }
        const x0=col-U
        for(let v=Math.max(start,V);v<=y&&v<900*R;v++){
          const k=4*((v-V)*W+x0)
          pixels[k]=plate[k]+(ri0-plate[k])*screen
          pixels[k+1]=plate[k+1]+(gi0-plate[k+1])*screen
          pixels[k+2]=plate[k+2]+(bi0-plate[k+2])*screen
        }
      }
    }
    surface.putImageData(frame,0,0);ctx.save();ctx.resetTransform();ctx.drawImage(surface.canvas,U,V);ctx.restore()
  }
  return function tea(ctx,ms){


    const t=ms-.54
    if(t>0)ripple(ctx,t)
    if(t>.17&&t<.437){
      const f=smooth((t-.17)/.083)*smooth((.437-t)/.105)
      const y=CY-shape[0]
      const grad=ctx.createLinearGradient(CX-8,y,CX+8,y)
      ;[[0,'#ffad27'],[.28,'#ae4604'],[.53,'#ff7707'],[.69,'#ffcf4b'],[1,'#f38607']].forEach(([i,k])=>grad.addColorStop(i,k))
      ctx.save();ctx.globalAlpha=f;ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(CX,y+4,7.4*f,10*f,0,0,2*pi);ctx.fill()
      ctx.beginPath();ctx.ellipse(CX-2,y-2,4*f,1.5*f,-.53,0,2*pi);ctx.fillStyle='#fffaca';ctx.fill()
      const spread=ctx.createRadialGradient(CX,y,0,CX,y,22);spread.addColorStop(0,'#ffdd6e65');spread.addColorStop(1,'#ffb62800')
      ctx.fillStyle=spread;ctx.fillRect(CX-25,y-25,50,50)
      ctx.restore()
    }
    if(t<.021){
      const f=ms/.54,y=CY-630+110*f+500*f*f
      bead(ctx,CX,y,20.5,1.14+.15*Math.cos(f*11),1-smooth(t/.021))
      if(y>546)bead(ctx,CX,CY+(CY-y)*.83,17,.52,.29*smooth((y-548)/154))
    }
    if(t>0&&t<.275){
      for(let i=0;i<8;i++){
        const a=i*2.4+.3,b=(t-.043-.008*Math.cos(i*4))/.20
        if(b>0&&b<1){
          const rad=32+b*(92+18*Math.sin(i))
          bead(ctx,CX+rad*Math.cos(a),CY+rad*tilt*Math.sin(a)-(26+28*square(Math.sin(4*i)))*4*b*(1-b),1.8+(i%3)*.67,1.11,smooth(5*b)*smooth(5-5*b))
        }
      }
    }
    if(t>.197&&t<.714){
      const f=(t-.282)/.412
      const h=71*(1-f)+288*f*(1-f)
      const a=smooth((t-.197)/.11)*smooth((.714-t)/.036)
      if(h>0){bead(ctx,CX,CY-h,9.5+5*a,1.15+.17*Math.cos(f*11),a);bead(ctx,CX,CY+h*.8,10,.55,.16*a)}
    }
  }
})()


const drawFX=(()=>{

 function simmer(x,y,r,a){
   c.save();c.translate(x,y);c.scale(r,r*.66)
   c.globalAlpha=a
   const g=c.createRadialGradient(-.13,-.27,.06,0,-.06,1.07)
   for(const [i,k] of [[0,'#ffedaf7d'],[.34,'#b9681a1f'],[.73,'#632d095c'],[.91,'#ffd88791'],[1,'#fff0b000']])g.addColorStop(i,k)
   c.fillStyle=g;c.beginPath();c.ellipse(0,0,1,1,0,0,6.284);c.fill()
   c.lineCap='round';c.strokeStyle='#fff6daae';c.lineWidth=.075;c.beginPath();c.arc(0,0,.89,3.33,4.82);c.stroke()
   c.fillStyle='#fff7e8';c.beginPath();c.ellipse(-.28,-.62,.201,.096,-.32,0,6.29);c.fill()
   c.fillStyle='#f7b85497';c.beginPath();c.ellipse(.27,.47,.24,.098,-.23,0,6.29);c.fill()
   c.restore()
 }
 function boil(t){
   for(const [j,[x,y,r]] of [[510,493,15],[578,535,24],[688,492,14],[919,486,15],[1084,491,14],[1240,515,10],[1525,584,19],[1033,663,21],[1004,733,31],[959,701,13],[923,669,19],[745,839,28],[601,844,14],[1156,605,18],[271,666,14],[621,542,26],[1544,643,11],[593,575,13],[849,491,13]].entries()){
      const f=(t*(1.5+(j%7)*.15)+j*.763)%1
      if(f<.81){simmer(x+4*Math.sin(f*5+j),y-9*f,r*(.21+Math.sqrt(f)*.91),.89*Math.min(1,f*7,(.81-f)*21))}
      else{
        const p=(f-.81)/.19
        c.beginPath();c.strokeStyle='rgba(255,237,179,'+(.64*(1-p))+')';c.lineWidth=1.2
        c.ellipse(x,y-5,r*(1+p*.56),r*(.22+.36*p),0,0,6.29);c.stroke()
        for(let k=-1;k<2;k++)simmer(x+(k+.4)*r*p,y-6-r*(4*p*(1-p))*(.4+.6*(k===0)),(1.6-p)*r*.078,1-p)
      }
   }
 }
 // Small rotating crumbs and grains. Each follows a ballistic path until it hits the food.
 function flakes(id,u,kind){
   const count=kind==="sugar"?54:22
   const rand=i=>{let y=Math.sin(id*72.46+i*672.432)*67123;return y-Math.floor(y)}
   for(let i=0;i<count;i++){
     const k=i*8,xx=rand(k+2),x=kind==="nut"?800+200*(xx-.5):34+1532*xx
     const land=538+297*rand(k+3),arrival=.2+.95*rand(k),p=u-arrival
     const scale=rand(k+4),r=(.8+3.2*scale)*(kind==='sugar'?.52:kind==='nut'?1.5:1)
     const start=land-395-rand(k+5)*140
     let y=start+(land-start)*Math.pow((p+.68)/.68,2)
     if(p<-.65||p>.205)continue
     if(p>0)y=land-15*scale*4*(p/.205)*(1-p/.205)
     if(y<357||y>900)continue
     c.save();c.translate(x+(rand(k+1)-.5)*75*p,y);c.rotate(3*x+u*(scale+.83)*8)
     c.scale(r,r*(.7+.24*Math.cos(i+11*u)))
     c.globalAlpha=Math.min(1,(y-355)/146,(.205-p)*7)*(kind==='sugar'?.9:.76)
     c.fillStyle=kind==='nut'?'#ae5723':kind==='crisp'?'#d28c34':'#fff5da'
     c.beginPath();c.moveTo(-1,.25);c.lineTo(-.44,-.85);c.lineTo(.54,-.65);c.lineTo(1,.32);c.lineTo(.45,.9);c.closePath();c.fill()
     c.fillStyle='#fff0bbcc';c.beginPath();c.moveTo(-1,.25);c.lineTo(-.46,-.85);c.lineTo(.54,-.65);c.lineTo(.05,.11);c.closePath();c.fill()
     c.restore()
   }
 }

 return function animate(shot,t,d){
   const {id,fx,vents}=shot
   if(fx==='water'){drawTea(c,t)}
   if(fx==='boil')boil(t)
   if(['crisp','nut','sugar'].includes(fx))flakes(id,t/d,fx)
   const jets=vents||(['steam','boil'].includes(fx)?[[455,613,228,417,1.12],[1105,610,242,427,1.22]]:[])
   drawVapor(c,1.42*t+(id*1.73)%3,jets)
 }
})()
return drawFX
}
if(typeof module!=='undefined')module.exports=effects
