const $=id=>document.getElementById(id), cv=$('c'), g=cv.getContext('2d');
let img, n, pw, ph, bx, by, W, H, scale=1, pieces=[], drag=null, moves=0, start=0, end=0, peek=false, hint=null, muted=false, audio;

// Built-in pictures drawn on a canvas
function makePicture(type){
  const c=document.createElement('canvas'); c.width=800; c.height=600;
  const x=c.getContext('2d');
  const gr=x.createLinearGradient(0,0,type?800:0,600);
  [['#2b3a78','#f2785c','#ffd36e'],['#0b7285','#66d9e8','#fff3bf'],['#5f3dc4','#e64980','#fab005']][type].forEach((col,i)=>gr.addColorStop(i/2,col));
  x.fillStyle=gr; x.fillRect(0,0,800,600);
  const circle=(a,b,r,f)=>{x.fillStyle=f;x.beginPath();x.arc(a,b,r,0,7);x.fill()};
  if(type===0){
    circle(560,250,90,'#fff1b8');
    ['#6b4a7a','#3f2f5f','#1d1b3a'].forEach((f,i)=>{x.fillStyle=f;x.beginPath();x.moveTo(0,600);
      for(let a=0;a<=800;a+=100)x.lineTo(a,360+i*70+Math.sin(a/90+i*2)*60);
      x.lineTo(800,600);x.fill()});
  }else if(type===1){
    for(let i=0;i<60;i++)circle(i*137%800,i*89%600,18+i*23%55,`hsla(${i*47%360},80%,60%,.75)`);
  }else{
    for(let i=0;i<14;i++){x.strokeStyle=`hsl(${i*41},85%,62%)`;x.lineWidth=28;x.beginPath();x.arc(i%2?800:0,600,70+i*68,0,7);x.stroke()}
  }
  return c;
}

function newGame(){
  n=+$('size').value; moves=0; start=end=0; drag=hint=null; peek=false;
  $('win').classList.remove('show');
  // Each shared edge gets one direction: 1 or -1. Borders are 0.
  const rnd=()=>Math.random()<.5?1:-1;
  const vert=[...Array(n)].map(()=>[...Array(n-1)].map(rnd));
  const horz=[...Array(n-1)].map(()=>[...Array(n)].map(rnd));
  pieces=[];
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)pieces.push({r,c,x:0,y:0,locked:false,
    e:[r?-horz[r-1][c]:0, c<n-1?vert[r][c]:0, r<n-1?horz[r][c]:0, c?-vert[r][c-1]:0]});
  layout(); scatter(); stats(); draw();
}

// Board sits in the middle, loose pieces go around it (below it on narrow screens)
function layout(){
  W=Math.max(300,Math.min(innerWidth-16,1100));
  const narrow=W<700;
  let bw=narrow?W*.82:W*.52, bh=bw*img.height/img.width;
  const maxH=Math.max(240,innerHeight*(narrow?.42:.62));
  if(bh>maxH){bw*=maxH/bh;bh=maxH}
  pw=bw/n; ph=bh/n;
  bx=(W-bw)/2; by=narrow?ph*.4:(bh*.2);
  H=narrow?by+bh+Math.max(220,bh):bh*1.4;
  scale=devicePixelRatio||1;
  cv.width=W*scale; cv.height=H*scale; cv.style.width=W+'px'; cv.style.height=H+'px';
}

function scatter(){
  const bw=pw*n,bh=ph*n,narrow=W<700;
  const loose=pieces.filter(p=>!p.locked).sort(()=>Math.random()-.5);
  loose.forEach((p,i)=>{
    if(narrow){
      p.x=pw*.3+Math.random()*(W-pw*1.6);
      p.y=by+bh+ph*.4+Math.random()*(H-by-bh-ph*1.7);
    }else{
      const side=Math.max(0,bx-pw*1.6);
      p.x=(i%2?bx+bw+pw*.3:pw*.3)+Math.random()*side;
      p.y=ph*.3+Math.random()*(H-ph*1.6);
    }
  });
}

// One edge from (x1,y1) to (x2,y2). dir bulges the tab outward or inward.
function edge(path,x1,y1,x2,y2,dir){
  if(!dir){path.lineTo(x2,y2);return}
  const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),other=Math.abs(dx)>Math.abs(dy)?ph:pw;
  const amp=Math.min(len,other)*dir, nx=dy/len, ny=-dx/len;
  const P=(t,o)=>[x1+dx*t+nx*o*amp, y1+dy*t+ny*o*amp];
  const curve=(a,b,c)=>path.bezierCurveTo(...P(...a),...P(...b),...P(...c));
  curve([.2,0],[.43,-.04],[.4,.07]);
  curve([.3,.24],[.7,.24],[.6,.07]);
  curve([.57,-.04],[.8,0],[1,0]);
}

function shape(p,x,y){
  const s=new Path2D(); s.moveTo(x,y);
  edge(s,x,y,x+pw,y,p.e[0]); edge(s,x+pw,y,x+pw,y+ph,p.e[1]);
  edge(s,x+pw,y+ph,x,y+ph,p.e[2]); edge(s,x,y+ph,x,y,p.e[3]);
  s.closePath(); return s;
}

function drawPiece(p){
  const s=shape(p,p.x,p.y);
  g.save();
  if(!p.locked){g.shadowColor='#0009';g.shadowBlur=p===drag?18:6;g.shadowOffsetY=p===drag?8:3;g.fill(s)}
  g.restore(); g.save(); g.clip(s);
  g.drawImage(img,p.x-p.c*pw,p.y-p.r*ph,pw*n,ph*n);
  g.restore();
  g.strokeStyle=p===hint?'#f2c14e':p.locked?'#0004':'#fff9';
  g.lineWidth=p===hint?4:1; g.stroke(s);
}

function draw(){
  g.setTransform(scale,0,0,scale,0,0); g.clearRect(0,0,W,H);
  g.fillStyle='#0003'; g.fillRect(bx,by,pw*n,ph*n);
  g.strokeStyle='#fff6'; g.lineWidth=2; g.strokeRect(bx,by,pw*n,ph*n);
  pieces.filter(p=>p.locked).forEach(drawPiece);
  pieces.filter(p=>!p.locked).forEach(drawPiece);
  if(hint){g.strokeStyle='#f2c14e';g.lineWidth=4;g.stroke(shape(hint,bx+hint.c*pw,by+hint.r*ph))}
  if(peek)g.drawImage(img,bx,by,pw*n,ph*n);
}

function beep(freq,when=0){
  if(muted)return;
  try{
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();
    const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+when;
    o.frequency.value=freq; v.gain.setValueAtTime(.15,t); v.gain.exponentialRampToValueAtTime(.001,t+.15);
    o.connect(v).connect(audio.destination); o.start(t); o.stop(t+.16);
  }catch(e){}
}

const secs=()=>start?Math.floor(((end||Date.now())-start)/1000):0;
const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function best(){try{return +localStorage.getItem('jig-best-'+n)||0}catch(e){return 0}}
function stats(){
  const done=Math.round(pieces.filter(p=>p.locked).length/pieces.length*100);
  $('stats').textContent=`Time ${fmt(secs())} | Moves ${moves} | ${done}% done | Best ${best()?fmt(best()):'none yet'}`;
}

function point(e){const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
cv.onpointerdown=e=>{
  if(drag||peek)return;
  const m=point(e);
  for(let i=pieces.length-1;i>=0;i--){
    const p=pieces[i];
    g.setTransform(1,0,0,1,0,0);
    if(!p.locked&&g.isPointInPath(shape(p,p.x,p.y),m.x,m.y)){
      drag=p; p.dx=m.x-p.x; p.dy=m.y-p.y; p.id=e.pointerId;
      pieces.splice(i,1); pieces.push(p);
      cv.setPointerCapture(e.pointerId); start=start||Date.now(); beep(300);
      break;
    }
  }
  draw();
};
cv.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const m=point(e);
  drag.x=Math.max(0,Math.min(W-pw,m.x-drag.dx));
  drag.y=Math.max(0,Math.min(H-ph,m.y-drag.dy));
  draw();
};
cv.onpointerup=cv.onpointercancel=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const p=drag, tx=bx+p.c*pw, ty=by+p.r*ph; drag=null; moves++;
  if(Math.hypot(p.x-tx,p.y-ty)<Math.min(pw,ph)*.3){
    p.x=tx; p.y=ty; p.locked=true; if(hint===p)hint=null; beep(660);
  }
  if(pieces.every(q=>q.locked))win();
  stats(); draw();
};

function win(){
  end=Date.now();
  const t=secs(), old=best();
  if(!old||t<old){try{localStorage.setItem('jig-best-'+n,Math.max(1,t))}catch(e){}}
  $('result').textContent=`Time ${fmt(t)}, ${moves} moves`;
  $('win').classList.add('show');
  [523,659,784,1047].forEach((f,i)=>beep(f,i*.13));
}

$('new').onclick=$('again').onclick=$('size').onchange=newGame;
$('pic').onchange=()=>{img=makePicture(+$('pic').value);newGame()};
$('file').onchange=e=>{
  const f=e.target.files[0]; if(!f)return;
  const i=new Image(), url=URL.createObjectURL(f);
  i.onload=()=>{img=i;URL.revokeObjectURL(url);newGame()};
  i.onerror=()=>{$('stats').textContent='That file could not be opened. Try a JPG or PNG.'};
  i.src=url; e.target.value='';
};
$('hint').onclick=()=>{
  hint=pieces.find(p=>!p.locked)||null;
  if(hint){pieces.splice(pieces.indexOf(hint),1);pieces.push(hint)}
  draw(); setTimeout(()=>{hint=null;draw()},2000);
};
$('peek').onclick=()=>{if(drag)return;peek=true;draw();setTimeout(()=>{peek=false;draw()},2000)};
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'Sound off':'Sound on'};

// Keep progress when the window size changes
let lastW=innerWidth;
addEventListener('resize',()=>{
  if(innerWidth===lastW)return; lastW=innerWidth;
  const oldW=W,oldH=H; drag=null; layout();
  pieces.forEach(p=>{
    if(p.locked){p.x=bx+p.c*pw;p.y=by+p.r*ph}
    else{p.x=Math.min(p.x*W/oldW,W-pw);p.y=Math.min(p.y*H/oldH,H-ph)}
  });
  draw();
});

setInterval(()=>{if(start&&!end)stats()},500);
img=makePicture(0); newGame();
