'use strict';
const select = s => document.querySelector(s);
const cap = n => Math.max(0, Math.min(1,n));
const scene = () => root.dataset.scene;
const still = $('still'), sky = $('sky'), ctx = sky.getContext('2d');
const diyasCanvas = $('diyas'), diyaCtx = diyasCanvas.getContext('2d');
const backdrop = $('glow').getContext('2d',{alpha:false});
const card = select('.invited'), hero = $('hero');
const mq = matchMedia('(max-aspect-ratio:69/100)');
let fontReady=false, coverStart=0, heroStart=0, brushes=[], skyDots=[], meteorites=[], diyaMotes=[];
let ww,hh,frameWidth,frameHeight,scale,raf=0,lastTime=-1,lastFrame=0,fallbackTimer;

function drawSparkle(p,x,y,r,alpha,warm=true){
  if(alpha<=.01)return;
  p.save();
  p.globalAlpha=alpha;
  const g=p.createRadialGradient(x,y,0,x,y,r*2.4);
  g.addColorStop(0,'#fffdf2');
  g.addColorStop(.35,warm?'rgba(255,222,140,.85)':'rgba(255,244,210,.8)');
  g.addColorStop(1,'rgba(255,180,68,0)');
  p.fillStyle=g;
  p.beginPath();p.arc(x,y,r*2.4,0,Math.PI*2);p.fill();
  p.fillStyle='#fffbe6';
  p.beginPath();
  p.moveTo(x,y-r*2.1);p.quadraticCurveTo(x,y,x+r*2.1,y);
  p.quadraticCurveTo(x,y,x,y+r*2.1);p.quadraticCurveTo(x,y,x-r*2.1,y);
  p.quadraticCurveTo(x,y,x,y-r*2.1);
  p.fill();
  p.restore();
}

// Walk each connected stroke of the actual Corinthia lettering. Separate marks
// (dots and crossbars) are picked up in left-to-right order with an italic slant.
function prepareInk(el){
  const label=el.textContent.trim();
  const c=el.querySelector('canvas') || document.createElement('canvas');
  c.setAttribute('aria-hidden','true');
  const st=getComputedStyle(el), em=parseFloat(st.fontSize);
  const ratio=Math.max(2, Math.min(2.5,window.devicePixelRatio||1));
  const width=c.width=Math.ceil(el.offsetWidth*1.18*ratio);
  const height=c.height=Math.ceil(el.offsetHeight*1.64*ratio);
  const pen=c.getContext('2d',{willReadFrequently:true});
  pen.font=(em*ratio)+'px Corinthia';
  pen.fillStyle=st.getPropertyValue('--paint').trim();
  pen.textAlign='center';
  pen.textBaseline='middle';
  if(el.closest('.words')){
    pen.strokeStyle=pen.fillStyle;
    pen.lineJoin='round';
    pen.lineWidth=ratio*(el.closest('.names') ? .36 : .68);
    pen.strokeText(label,width/2,height*.49);
  }
  pen.fillText(label,width/2,height*.49);
  const sample=pen.getImageData(0,0,width,height);
  const pixels=new Uint32Array(sample.data.buffer), area=width*height;
  const mask=new Uint8Array(area);
  let count=0;
  for(let p=0;p<area;p++) if(sample.data[4*p+3]){mask[p]=1;count++}
  if(count===0)return null;
  const order=new Int32Array(count);
  const neighbors=[1,width,width+1,width-1,-width+1,-width,-width-1,-1];
  let cursor=0,tail=0;
  for(let col=0;col<width+height*.45;col++){
    for(let y=0;y<height;y++){
      const x=col-Math.floor(y*.45);
      if(x<0||x>=width)continue;
      const seed=y*width+x;
      if(!mask[seed])continue;
      mask[seed]=0;order[tail++]=seed;
      while(cursor<tail){
        const p=order[cursor++];
        for(const d of neighbors)if(mask[p+d]){mask[p+d]=0;order[tail++]=p+d}
      }
    }
  }
  const drawing=pen.createImageData(width,height);
  const drawn=new Uint32Array(drawing.data.buffer);
  const delay=parseFloat(st.getPropertyValue('--delay'));
  const duration=parseFloat(st.getPropertyValue('--duration'));
  let placed=0;
  if(!c.parentNode)el.append(c);
  el.classList.add('brushed');
  pen.clearRect(0,0,width,height);
  const tap=el.parentElement.classList.contains('tap');
  const inviteLine=el.classList.contains('invitation-line');
  const sparks=[];
  let prevT=0, completed=false, ambientAt=0;
  function addSpark(x,y,r,life,vx,vy,delaySec=0){
    sparks.push({x,y,r,age:-delaySec,life,vx,vy,phase:Math.random()*6.28});
  }
  return elapsed=>{
    const t=elapsed-delay;
    if(t<0){prevT=t;return}
    const dt=Math.min(.05,Math.max(0,t-prevT));
    prevT=t;
    const amount=cap(t/duration);
    const end=Math.round(count*(amount-.045*Math.sin(2*Math.PI*amount)));
    if(placed<end){
      while(placed<end){
        const index=order[placed++];
        drawn[index]=pixels[index];
      }
      if(!inviteLine){
        pen.putImageData(drawing,0,0);
        if(placed<count){
          const point=order[placed-1];
          pen.save();
          pen.shadowBlur=12*ratio;pen.shadowColor='#ffb445';pen.fillStyle='#fff4c6';
          pen.beginPath();pen.arc(point%width,Math.floor(point/width),1.45*ratio,0,Math.PI*2);pen.fill();pen.restore();
        }
      }
    }
    if(inviteLine){
      const doneNow=amount>=1;
      if(!doneNow){
        pen.putImageData(drawing,0,0);
        if(placed>0 && placed<count){
          const point=order[placed-1];
          const px=point%width, py=Math.floor(point/width);
          if(Math.random()<.68){
            addSpark(
              px+(Math.random()-.5)*4*ratio,
              py+(Math.random()-.5)*4*ratio,
              (.9+Math.random()*1.3)*ratio,
              .42+Math.random()*.42,
              (Math.random()-.5)*16*ratio,
              (-10-Math.random()*18)*ratio
            );
          }
          drawSparkle(pen,px,py,3.3*ratio,.95,true);
        }
        c.style.filter='drop-shadow(0 0 '+(4+amount*4)+'px rgba(255,204,108,'+(.32+amount*.22)+'))';
      }else{
        if(!completed){
          completed=true;
          ambientAt=t+.9;
          for(let i=0;i<28;i++){
            const idx=order[Math.floor((i+.5)/28*count)];
            const sx=idx%width, sy=Math.floor(idx/width);
            addSpark(
              sx+(Math.random()-.5)*6*ratio,
              sy+(Math.random()-.5)*6*ratio,
              (1.6+Math.random()*2.3)*ratio,
              .75+Math.random()*.75,
              (Math.random()-.5)*22*ratio,
              (-12-Math.random()*26)*ratio,
              Math.random()*.32
            );
          }
        }
        const since=t-duration;
        if(t>=ambientAt){
          ambientAt=t+.28+Math.random()*.36;
          const idx=order[Math.floor(Math.random()*count)];
          addSpark(
            idx%width,
            Math.floor(idx/width),
            (1.1+Math.random()*1.4)*ratio,
            .7+Math.random()*.55,
            (Math.random()-.5)*8*ratio,
            (-6-Math.random()*12)*ratio
          );
        }
        pen.putImageData(sample,0,0);
        const burstWave=since<1.35?since/1.35:-1;
        const loopPhase=since>=1.35?(since-1.35)%5.4:-1;
        const sweep=burstWave>=0?burstWave:(loopPhase>=0&&loopPhase<1.55?loopPhase/1.55:-1);
        if(sweep>=0){
          const x=(sweep*1.5-.25)*width;
          pen.save();pen.globalCompositeOperation='source-atop';
          const g=pen.createLinearGradient(x-width*.16,0,x+width*.16,-height*.14);
          g.addColorStop(0,'#fff0');g.addColorStop(.5,burstWave>=0?'#fffbe6':'#fff');g.addColorStop(1,'#fff0');
          pen.fillStyle=g;pen.fillRect(0,0,width,height);pen.restore();
        }
        const bloom=since<1.5?Math.sin(Math.min(1,since/1.5)*Math.PI):0;
        const pulse=.5+.5*Math.sin(since*2.1);
        const blur=4+bloom*12+pulse*3.5;
        const glow=.32+bloom*.58+pulse*.24;
        c.style.filter='drop-shadow(0 0 '+blur.toFixed(1)+'px rgba(255,208,108,'+glow.toFixed(2)+'))';
      }
      for(let i=sparks.length-1;i>=0;i--){
        const s=sparks[i];
        s.age+=dt;
        if(s.age>=s.life){sparks.splice(i,1);continue}
        if(s.age<0)continue;
        const p=s.age/s.life;
        s.x+=s.vx*dt;s.y+=s.vy*dt;
        const a=Math.sin(p*Math.PI)*(.65+.35*Math.cos(s.age*14+s.phase));
        drawSparkle(pen,s.x,s.y,s.r*(.55+.45*Math.sin(p*Math.PI)),a,true);
      }
      return;
    }
    if(amount<1)return;
    const phase=(t-duration)%(tap?3.4:6.2);
    if(phase<1.65){
      pen.putImageData(sample,0,0);
      const x=(phase/1.5*1.5-.25)*width;
      pen.save();pen.globalCompositeOperation='source-atop';
      const g=pen.createLinearGradient(x-width*.14,0,x+width*.14,-height*.12);
      g.addColorStop(0,'#fff0');g.addColorStop(.5,'#fff');g.addColorStop(1,'#fff0');
      pen.fillStyle=g;pen.fillRect(0,0,width,height);pen.restore();
    }
    const light=Math.max(0,Math.sin(phase*2.1));
    const glow=tap ? .48+.45*light : .12+.42*light;
    c.style.filter='drop-shadow(0 0 '+(tap?6+light*6:2+light*4)+'px rgba(255,194,88,'+glow+'))';
  };
}
function lettering(){
  if(!fontReady||reduced)return;
  const parent=heroStart?card:select('.front');
  brushes=[...parent.querySelectorAll('.ink')].map(prepareInk).filter(Boolean);
}
const face=document.fonts.load('88px Corinthia');
face.then(()=>{
  fontReady=true;coverStart=performance.now();
  if(scene()==='cover'||heroStart)lettering();
  root.classList.add('ink-ready');
}).catch(()=>root.classList.add('ink-ready'));

// Normalized silhouette along one side of the temple in the first 3 seconds.
// The camera moves forward, so the mask expands and rises with the spire.
const outline=[[0,.332],[.014,.332],[.016,.373],[.035,.38],[.052,.402],
 [.069,.462],[.13,.472],[.16,.483],[.203,.493],[.238,.515],[.252,.501],
 [.267,.518],[.37,.55],[.37,.578],[.414,.595],[.424,.616],[.5,.623]];
function skyLimit(x,t){
  const rise=.009*t+.008*t*t;
  const distance=Math.abs(x-ww/2)/frameWidth/(1+.042*t+.021*t*t);
  let value=.623;
  for(let j=1;j<outline.length;j++){
    const [left,low]=outline[j-1], [right,high]=outline[j];
    if(distance>right) continue;
    value=low+(high-low)*cap((distance-left)/Math.max(.0001,right-left));break;
  }
  return (value-rise)*frameHeight+(hh-frameHeight)/2-3;
}
function backdropFrom(source){
  if(mq.matches)return;
  backdrop.drawImage(source,0,0,180,320);
}
// Normalized (u, v) flame coordinates of the lit diyas in media/sanctum.webp.
const diyaSpots=[
  [.54,.892],[.40,.886],[.265,.878],[.18,.860],[.115,.842],[.125,.814],
  [.205,.792],[.285,.781],[.36,.776],[.435,.774],[.515,.774],[.59,.776],
  [.668,.780],[.74,.786],[.818,.795],[.922,.820],[.936,.848],[.876,.866],
  [.804,.878],[.68,.886],
  [.17,.744],[.245,.750],[.30,.748],[.35,.748],[.615,.748],[.67,.750],[.72,.750],[.77,.750],[.84,.748]
];
function spawnDiyaMote(init=false){
  const spot=diyaSpots[Math.floor(Math.random()*diyaSpots.length)];
  return {
    u:spot[0]+(Math.random()-.5)*.012,
    v:spot[1]-(Math.random()*.006),
    life:init?Math.random():0,
    dur:5.4+Math.random()*4.4,
    rise:.15+Math.random()*.21,
    swayAmp:4+Math.random()*13,
    swayFreq:.6+Math.random()*.9,
    phase:Math.random()*6.28,
    size:.85+Math.random()*1.45,
    peak:.22+Math.random()*.28,
    glint:Math.random()<.24
  };
}
function drawDiyaLights(nowSec,dt,visibility){
  diyaCtx.clearRect(0,0,ww,hh);
  if(visibility<=.01||reduced)return;
  diyaCtx.save();
  diyaCtx.globalCompositeOperation='lighter';
  const left=ww/2-frameWidth/2, top=(hh-frameHeight)/2;
  // Subtle warm breathing glow right above each flame
  for(let i=0;i<diyaSpots.length;i++){
    const [u,v]=diyaSpots[i];
    const x=left+u*frameWidth, y=top+v*frameHeight;
    if(x<-20||x>ww+20||y<-20||y>hh+20)continue;
    const flicker=.75+.25*Math.sin(nowSec*(2.4+(i%5)*.45)+i*1.7);
    const r=(9+(i<20?5:1))*flicker;
    const g=diyaCtx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba(255,232,168,'+(.14*visibility*flicker)+')');
    g.addColorStop(.5,'rgba(255,184,78,'+(.06*visibility*flicker)+')');
    g.addColorStop(1,'rgba(255,160,50,0)');
    diyaCtx.fillStyle=g;
    diyaCtx.beginPath();diyaCtx.arc(x,y,r,0,Math.PI*2);diyaCtx.fill();
  }
  // Delicate magical golden motes drifting upward from the diyas
  for(let i=0;i<diyaMotes.length;i++){
    const m=diyaMotes[i];
    m.life+=dt/m.dur;
    if(m.life>=1){diyaMotes[i]=spawnDiyaMote(false);continue}
    const p=m.life;
    const easeY=p*(1.12-.12*p);
    const x=left+m.u*frameWidth+Math.sin(nowSec*m.swayFreq+m.phase)*m.swayAmp*(.25+.75*p);
    const y=top+(m.v-m.rise*easeY)*frameHeight;
    if(x<-24||x>ww+24||y<-24||y>hh+24)continue;
    const fadeIn=cap(p/.16);
    const fadeOut=cap((1-p)/.34);
    const twinkle=.62+.38*Math.sin(nowSec*3.4+m.phase*2.3);
    const alpha=m.peak*fadeIn*fadeOut*twinkle*visibility;
    if(alpha<=.008)continue;
    const r=m.size*(1-.25*p);
    const halo=r*4.2;
    const g=diyaCtx.createRadialGradient(x,y,0,x,y,halo);
    g.addColorStop(0,'rgba(255,250,224,'+alpha+')');
    g.addColorStop(.32,'rgba(255,214,122,'+(alpha*.65)+')');
    g.addColorStop(1,'rgba(255,172,58,0)');
    diyaCtx.fillStyle=g;
    diyaCtx.beginPath();diyaCtx.arc(x,y,halo,0,Math.PI*2);diyaCtx.fill();
    if(m.glint&&twinkle>.82){
      diyaCtx.globalAlpha=alpha*.85;
      diyaCtx.fillStyle='#fffbe8';
      const arm=r*2.4;
      diyaCtx.fillRect(x-.35,y-arm,.7,arm*2);
      diyaCtx.fillRect(x-arm,y-.35,arm*2,.7);
      diyaCtx.globalAlpha=1;
    }
  }
  diyaCtx.restore();
}
function resize(){
  ww=hero.clientWidth;hh=hero.clientHeight;
  frameHeight=Math.max(hh,video.clientWidth*16/9);
  frameWidth=frameHeight*9/16;
  scale=Math.min(devicePixelRatio||1,2);
  sky.width=ww*scale;sky.height=hh*scale;ctx.setTransform(scale,0,0,scale,0,0);
  diyasCanvas.width=ww*scale;diyasCanvas.height=hh*scale;diyaCtx.setTransform(scale,0,0,scale,0,0);
  skyDots=Array.from({length:Math.round(ww*hh/410)},()=>({
    x:Math.random()*ww,y:Math.random()*hh*.64,r:.24+Math.random()**3*1.05,
    speed:1.4+Math.random()*4.4,phase:Math.random()*6.28
  }));
  meteorites=Array.from({length:Math.max(32,Math.floor(ww/22))},(_,i)=>meteor(i,true));
  if(!diyaMotes.length)diyaMotes=Array.from({length:56},()=>spawnDiyaMote(true));
  if(!still.hidden&&still.naturalWidth)backdropFrom(still);
  else if(video.readyState>=2)backdropFrom(video);
  lettering();
}
// Match the main streak in the opening film at 2.47–3.13s (left and down).
const drift=-49/37;
// Preserve screen speed and trail length when rotating from the original slope.
const verticalScale=Math.hypot(1,.66)/Math.hypot(1,drift);
function meteor(index,init=false){
  const dy=Math.min(hh*.18,ww*.32,140)*(.48+Math.random()*.52)*verticalScale;
  const x=Math.random()*(ww-drift*hh*.52);
  // Stop at the first roof crossing, including on the narrow central spire.
  let horizon=0;
  while(horizon<hh && horizon<skyLimit(x+drift*horizon,0))horizon+=2;
  const speed=hh*(.29+Math.random()*.1)*verticalScale;
  const duration=(horizon+dy)/speed;
  const interval=duration+.22+Math.random()*.82;
  return {index,x,dy,horizon,speed,duration,interval,
    start:performance.now()/1000-(init?Math.random()*interval:0),
    bright:Math.random()*.45+.55};
}
// Stagger the shells on either side of the spire. Keep each spark's path
// fixed so pausing the film or resizing the window doesn't scatter the burst.
const shells=[
  {at:.65,x:-.26,y:.32,size:.155},
  {at:1.8,x:.24,y:.26,size:.18},
  {at:3.65,x:.29,y:.35,size:.12},
  {at:4.48,x:-.16,y:.23,size:.19}
].map(shell=>({...shell,sparks:Array.from({length:76},(_,i)=>{
  const angle=i*2.4+Math.random()*.125;
  const reach=(i%3===0 ? .25 : .66)+Math.random()*.43;
  return {vx:Math.cos(angle)*reach,vy:Math.sin(angle)*reach,
    life:1.18+Math.random()*.75,trail:.16+Math.random()*.23,phase:Math.random()*6.28};
})}));
let fireworkTime=0;
function fireworks(time,clock){
  const visibility=cap((3.45-clock)/1.25);
  if(!visibility)return;
  const width=Math.min(ww,frameWidth);
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='round';
  for(const shell of shells){
    const age=time%6.6-shell.at;
    if(age<-.6||age>=1.93)continue;
    const x=ww/2+shell.x*width, y=hh*shell.y;
    const radius=width*shell.size;
    if(age<0){
      // Launch from just behind the roofline.
      const u=-age/.6;
      const px=x-shell.x*width*.35*u, py=y+(.59*hh-y)*u*(.55+.45*u);
      const trail=ctx.createLinearGradient(px,py,px,py+radius*.65);
      trail.addColorStop(0,'#fff1b6');
      trail.addColorStop(1,'#ff9b3600');
      ctx.globalAlpha=visibility*.78;
      ctx.strokeStyle=trail;ctx.lineWidth=1.2;
      ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-shell.x*radius*.3,py+radius*.65);ctx.stroke();
      drawSparkle(ctx,px,py,1.7,visibility);
      continue;
    }
    // Air resistance slows the expanding ring as gravity bends the trails.
    const spread=1-Math.exp(-2.65*age);
    const glow=ctx.createRadialGradient(x,y,0,x,y,radius*(.42+spread));
    glow.addColorStop(0,'#ffbf68');glow.addColorStop(1,'#ff843000');
    ctx.globalAlpha=visibility*.42*Math.exp(-2.8*age);
    ctx.fillStyle=glow;ctx.fillRect(x-radius*1.5,y-radius*1.5,radius*3,radius*3);
    drawSparkle(ctx,x,y,radius*.095,visibility*Math.exp(-9*age));
    for(const spark of shell.sparks){
      const {vx,vy,life,phase}=spark;
      if(age>=life)continue;
      const fade=visibility*cap((life-age)*1.35);
      const px=x+vx*radius*spread, py=y+radius*(vy*spread+.24*age*age);
      let tx=px, ty=py;
      ctx.strokeStyle=phase<3?'#ffb248':'#ffe7a7';
      ctx.lineWidth=Math.max(.65,radius*.009);
      for(let k=1;k<=4;k++){
        const past=Math.max(0,age-k*spark.trail/4);
        const tail=1-Math.exp(-2.65*past);
        ctx.globalAlpha=fade*.76*(1-k/5)**1.5;
        ctx.beginPath();ctx.moveTo(tx,ty);
        tx=x+vx*radius*tail;ty=y+radius*(vy*tail+.24*past*past);
        ctx.lineTo(tx,ty);ctx.stroke();
        if(!past)break;
      }
      const light=fade*(.7+.3*Math.sin(age*19+phase));
      const r=Math.max(.8,radius*.011);
      ctx.globalAlpha=light*.13;
      ctx.fillStyle='#ffad48';
      ctx.beginPath();ctx.arc(px,py,r*2.6,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=light;
      ctx.fillStyle='#fff4cd';
      ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}
function stars(now,clock){
  ctx.clearRect(0,0,ww,hh);
  if(clock>3.75||reduced)return;
  ctx.save();ctx.beginPath();ctx.moveTo(0,0);
  for(let x=0;x<=ww+2;x+=2)ctx.lineTo(x,skyLimit(x,clock));
  ctx.lineTo(ww,0);ctx.closePath();ctx.clip();
  fireworks(fireworkTime+clock,clock);
  // Erase from the lower sky upward while leaving the filmed stars untouched.
  const fade=y=>cap(1-(clock-(.64-y/hh)*3.7)/1.35);
  ctx.fillStyle='#fff3d9';
  for(const dot of skyDots){
    const a=fade(dot.y);
    if(!a)continue;
    ctx.globalAlpha=(.46+.37*Math.cos(now*dot.speed+dot.phase))*a;
    ctx.beginPath();ctx.arc(dot.x,dot.y,dot.r,0,Math.PI*2);ctx.fill();
    if(dot.r>1.19){ctx.fillRect(dot.x-.36,dot.y-3.5,.72,7);ctx.fillRect(dot.x-3.5,dot.y-.36,7,.72)}
  }
  for(const star of meteorites){
    const age=now-star.start, t=age/star.duration;
    if(age>=star.interval){meteorites[star.index]=meteor(star.index);continue}
    if(t<0||t>=1)continue;
    const y=age*star.speed, x=star.x+drift*y;
    if(x<drift*star.dy || x>ww)continue;
    ctx.globalAlpha=star.bright*cap(y/(hh*.045));
    const xx=x-drift*star.dy, yy=y-star.dy;
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,ww,star.horizon);ctx.clip();
    const trail=ctx.createLinearGradient(xx,yy,x,y);
    trail.addColorStop(0,'#cadfff00');
    trail.addColorStop(.7,'rgba(195,218,255,'+(.45*fade(y-.3*star.dy))+')');
    trail.addColorStop(1,'rgba(255,245,205,'+fade(y)+')');
    ctx.strokeStyle=trail;ctx.lineWidth=1.18;
    ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(x,y);ctx.stroke();
    ctx.globalAlpha*=fade(y);ctx.shadowBlur=8;ctx.shadowColor='#abdfff';
    ctx.beginPath();ctx.arc(x,y,1.47,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  ctx.restore();
}
function beginWords(){
  if(heroStart)return;
  heroStart=performance.now();card.hidden=false;
  lettering();
}
function animate(now){
  raf=0;
  if(document.hidden||hero.getBoundingClientRect().bottom<=0){lastFrame=0;return}
  const dt=lastFrame?Math.min(.05,(now-lastFrame)/1000):.016;
  lastFrame=now;
  const time=video.currentTime;
  if(scene()==='film'){
    if(video.readyState>=2&&time!==lastTime){
      lastTime=time;backdropFrom(video);
      if(time>0)still.hidden=true;
    }
    if(time>=15.95)beginWords();
  }
  if(scene()!=='invitation'&&!sky.hidden){
    if(scene()==='cover')fireworkTime+=dt;
    stars(now/1000,time);
    if(time>3.75)sky.hidden=true;
  }
  const diyaVis=scene()==='invitation'
    ? cap((now-(heroStart||now))/1200)
    : (scene()==='film'&&time>=15.2 ? cap((time-15.2)/1.4) : 0);
  if(diyaVis>0)drawDiyaLights(now/1000,dt,diyaVis);
  else diyaCtx.clearRect(0,0,ww,hh);
  if(!reduced&&(heroStart||scene()==='cover')){
    const elapsed=(now-(heroStart||coverStart))/1000;
    for(const draw of brushes)draw(elapsed);
  }
  if(!reduced||scene()==='film')raf=requestAnimationFrame(animate);
}
function wake(){if(!raf)raf=requestAnimationFrame(animate)}
new IntersectionObserver(records=>{if(records[0].isIntersecting)wake()}).observe(hero);
document.addEventListener('visibilitychange',wake);
let resizeTimer;
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{resize();wake()},100)});
still.onload=()=>{if(!still.hidden)backdropFrom(still)};
resize();wake();
// Both renditions are retimed offline. Keep native playback so music plays
// independently at its original pitch and the browser gets regular timestamps.
const net=navigator.connection;
const limited=net?.saveData || /2g|3g/.test(net?.effectiveType);
let ultra=!limited && !(net?.downlink && net.downlink<9) &&
  video.clientWidth*devicePixelRatio>1080 &&
  !!video.canPlayType('video/mp4; codecs="avc1.640034"');
let light=!!(limited || (net?.downlink && net.downlink<5));
const path=()=>light?'media/temple-light.mp4':ultra?'media/temple-ultra.mp4':'media/temple-smooth.mp4';
video.muted=true;
// The catalogue plays the opening in a separate phone alongside this frame.
const cataloguePreview=window.self!==window.top && new URLSearchParams(location.search).has('preview');
if(!reduced && !cataloguePreview && !light)video.src=path();
const finalPicture=new Image();
finalPicture.src='media/sanctum.webp';
function showInvite(skip=true){
  if(scene()==='invitation')return;
  clearTimeout(fallbackTimer);
  video.pause();
  root.dataset.scene='invitation';
  sky.hidden=true;
  if(skip){
    still.src=finalPicture.src;still.hidden=false;
    if(still.complete&&still.naturalWidth)backdropFrom(still);
  }else{
    // Leave the decoded final video frame in place with no crossfade or zoom.
    still.hidden=true;
    backdropFrom(video);
  }
  $('open').hidden=true;select('.controls').hidden=true;
  beginWords();
  select('main').hidden=false;
  drawLine();wake();
}
function recover(error){
  if(scene()!=='film'||error?.name==='AbortError')return;
  if(light){showInvite();return}
  const time=video.currentTime;
  light=!ultra;
  ultra=false;
  video.src=path();
  video.currentTime=time;
  video.play().catch(recover);
}
function playFilm(){
  if(scene()==='invitation')fireworkTime=0;
  root.dataset.scene='film';heroStart=0;lastTime=-1;
  startMusic();
  $('open').disabled=true;
  select('.controls').hidden=false;
  card.hidden=true;select('main').hidden=true;
  still.src='media/night.webp';still.hidden=false;
  sky.hidden=reduced;
  if(!video.src)video.src=path();
  video.currentTime=0;
  clearTimeout(fallbackTimer);
  fallbackTimer=setTimeout(()=>{if(!video.currentTime&&!video.paused)recover()},12000);
  video.play().catch(recover);
  wake();
}
$('open').onclick=()=>{
  if(reduced){startMusic();showInvite()}else playFilm();
};
$('replay').onclick=playFilm;
$('skip').onclick=()=>showInvite();
$('pause').onclick=()=>video.paused?video.play().catch(recover):video.pause();
function updatePause(){
  $('pause').setAttribute('aria-label',video.paused?'Resume film':'Pause film');
  $('pause').querySelector('path').setAttribute('d',video.paused?'M7 5v14l12-7Z':'M8 5v14m8-14v14');
}
video.onplay=updatePause;video.onpause=updatePause;
video.onended=()=>showInvite(false);
video.onerror=()=>{if(video.currentTime>0)recover()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&scene()==='film')showInvite()});

// A finger moves the lower roller while the upper rod rises to its resting
// position. The physical sheet is clipped, so neither the artwork nor type stretch.
const paper=select('.parchment'), handle=$('pull');
let extent=0, grip=null, rollTween=0;
function position(value){
  extent=cap(value);
  paper.style.setProperty('--extent',extent);
  paper.classList.toggle('moved',extent>.025);
  handle.setAttribute('aria-valuenow',Math.round(100*extent));
  handle.setAttribute('aria-label',extent>.85?'Pull up to roll up the blessing':'Pull down to unroll the blessing');
  $('blessing').setAttribute('aria-hidden',String(extent<.94));
}
function settle(to){
  cancelAnimationFrame(rollTween);
  if(reduced){position(to);return}
  const start=performance.now(),from=extent,duration=340+Math.abs(to-from)*680;
  function step(now){
    const p=cap((now-start)/duration);
    const eased=p*p*(3-2*p);
    position(from+(to-from)*eased);
    if(p<1)rollTween=requestAnimationFrame(step);
  }
  rollTween=requestAnimationFrame(step);
}
handle.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||grip)return;
  cancelAnimationFrame(rollTween);
  handle.setPointerCapture(e.pointerId);
  grip={id:e.pointerId,start:e.clientY,base:extent,travel:paper.clientHeight*.58,moved:false};
});
handle.addEventListener('pointermove',e=>{
  if(!grip||e.pointerId!==grip.id)return;
  const distance=e.clientY-grip.start;
  if(!grip.moved&&Math.abs(distance)<7)return;
  grip.moved=true;
  position(grip.base+distance/grip.travel);
});
function release(e){
  if(!grip||grip.id!==e.pointerId)return;
  const g=grip;grip=null;
  if(g.moved)settle(extent>=(g.base>.5 ? .79 : .21)?1:0);
  else if(extent>0&&extent<1)settle(Math.round(extent));
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,release);
handle.addEventListener('keydown',e=>{
  const end={ArrowDown:1,ArrowRight:1,End:1,ArrowUp:0,ArrowLeft:0,Home:0}[e.key];
  if(end!==undefined){e.preventDefault();settle(end)}
});
const deepLink=document.getElementById(location.hash.slice(1));
if(deepLink&&select('main').contains(deepLink)){
  showInvite();requestAnimationFrame(()=>deepLink.scrollIntoView({behavior:'instant'}));
}else if(cataloguePreview){
  showInvite();
}
