'use strict';
const $=id=>document.getElementById(id);
const canvas=$('map'), ctx=canvas.getContext('2d',{alpha:false});
const violet='#7042f5', red='#ef4258',green='#08a670';
let selected=null,hover=null,revealed=false,hintParts=null,goal=null;
let width,height,box,cx,cy,zoom,minimum,homeZoom,dpr,frame,mobile,keyboard=false;
function shape(a) {
 const path=new Path2D();
 let x0=1e5,y0=1e5,x1=-1e5,y1=-1e5;
 for(let i=0;i<a.length;i+=2){
  const x=a[i],y=a[i+1];if(i)path.lineTo(x,y);else path.moveTo(x,y);
  x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
 }
 return {path,x0,x1,y0,y1,a}
}
const layers={},addresses=new Map();
for(const [k,lines] of Object.entries(district))if(k!=='houses'&&k!=='labels')layers[k]=lines.map(shape);
const buildings=district.houses.map(([a,street,num,freq,x,y])=>{
 const b={...shape(a),street,num,freq,x,y,key:street+', '+num};
 if(freq){
  if(!addresses.has(b.key))addresses.set(b.key,{street,num,key:b.key,freq,x,y,parts:[]})
  addresses.get(b.key).parts.push(b)
 }
 return b
});
const homes=[...addresses.values()],base=addresses.get('проспект Большевиков, 11 к2 лит. А');
// Keep the playable contours for known addresses. Group background parts by address.
const hintHomes=(()=>{
 const grouped=new Map(addresses);
 for(const b of buildings){
  if(!b.street||!b.num||addresses.has(b.key))continue;
  if(!grouped.has(b.key))grouped.set(b.key,{key:b.key,x:b.x,y:b.y,parts:[]});
  grouped.get(b.key).parts.push(b)
 }
 return [...grouped.values()]
})();
function focusHint(){
 const parts=[...hintParts];
 const left=Math.min(...parts.map(b=>b.x0)),right=Math.max(...parts.map(b=>b.x1));
 const top=Math.min(...parts.map(b=>b.y0)),bottom=Math.max(...parts.map(b=>b.y1));
 const scoreBottom=$('score').getBoundingClientRect().bottom-canvas.getBoundingClientRect().top;
 const upper=scoreBottom+16,lower=box.h-38;
 zoom=Math.min(5,Math.max(1,box.w-40)/(right-left||1),Math.max(1,lower-upper)/(bottom-top||1));
 cx=(left+right)/2;
 cy=(top+bottom)/2+(box.y-(upper+lower)/2)/zoom;
 paint()
}
const labels=district.labels.map(([name,a])=>{
 let length=0,steps=[0];
 for(let i=2;i<a.length;i+=2){length+=Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1]);steps.push(length)}
 return {name:name.replace('улица','ул.').replace('проспект','пр.'),a,steps,length}
});
const screenX=x=>box.x+(x-cx)*zoom,screenY=y=>box.y+(y-cy)*zoom;
const world=(x,y)=>[cx+(x-box.x)/zoom,cy+(y-box.y)/zoom];
function paint(){if(!frame)frame=requestAnimationFrame(draw)}
function keep(){
 const bound=(c,lo,hi)=>lo>hi?(lo+hi)/2:Math.min(hi,Math.max(lo,c));
 cx=bound(cx,-1740+box.x/zoom,2660-(width-box.x)/zoom);
 cy=bound(cy,-1610+box.y/zoom,1995-(box.h-box.y)/zoom);
 paint()
}
function focusAt(x,y,z){cx=x;cy=y;zoom=Math.max(minimum,Math.min(5,z));keep()}
function overview(){focusAt(300,265,homeZoom)}
function layout(reset=false){
 const r=canvas.getBoundingClientRect(),p=$('panel').getBoundingClientRect();
 const changed=width!==r.width||height!==r.height;
 width=r.width;height=r.height;dpr=Math.min(devicePixelRatio||1,2);
 if(changed){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)}
 mobile=p.width>width*.95;
 document.querySelector('main').style.setProperty('--sheet',p.height+'px');
 let left=mobile?0:p.right+12,usable=mobile?height-p.height:height;
 box={w:width-left,h:usable,x:(width+left)/2,y:usable/2};
 minimum=Math.max(width/4380,usable/3550,.135);
 homeZoom=mobile?Math.min(box.w/1280,box.h/1100):Math.min(box.w/1750,box.h/1270);
 if(hintParts&&!revealed&&(reset||changed))focusHint();
 else if(reset||changed||!zoom)overview();else keep()
}
function changeZoom(f,x=box.x,y=box.y){
 const [a,b]=world(x,y);zoom=Math.min(5,Math.max(minimum,zoom*f));
 cx=a-(x-box.x)/zoom;cy=b-(y-box.y)/zoom;keep()
}
function resultPart(){return goal.parts.includes(selected)?selected:goal}
function focusResult(){
 const pts=[resultPart(),...(selected?[selected]:[])];
 const x0=Math.min(...pts.map(b=>b.x)),x1=Math.max(...pts.map(b=>b.x)),y0=Math.min(...pts.map(b=>b.y)),y1=Math.max(...pts.map(b=>b.y));
 const fit=Math.max(minimum,Math.min(1.95,(box.w-98)/(x1-x0+160),Math.max(76,box.h-160)/(y1-y0+100)));
 focusAt((x0+x1)/2+12/fit,(y0+y1)/2-Math.min(32,box.h*.085)/fit,fit)
}
const rects=[];
function room(x,y,w,h,commit=true){
 const a=x-w/2,b=y-h/2,c=x+w/2,d=y+h/2;
 if(c<0||d<0||a>width||b>height||rects.some(([l,t,r,f])=>l<c&&r>a&&t<d&&f>b))return false;
 if(commit)rects.push([a,b,c,d]);return true
}
function circle(x,y,r,fill,stroke,lw=2){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}
}
function words(x,y,text,color,size,angle=0,halo='#ffffffed',weight=700){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.font=weight+' '+size+'px Manrope,Arial';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle=color;ctx.strokeStyle=halo;ctx.lineWidth=3.5;ctx.strokeText(text,0,0);ctx.fillText(text,0,0);ctx.restore()
}
const tree=new Path2D('M0 5V1 M0 -5L-4 0H-2L-5 3H5L2 0H4L0 -5Z');
const bag=new Path2D('M-5 -3H5L6 5H-6Z M-2 -2V-4A2 2 0 0 1 2 -4V-2');
const metro=new Path2D('M-7 5L-4 -5L0 3L4 -5L7 5');
const depot=new Path2D('M-9 -3L0 -9L9 -3V8H-9Z M-5 8V0H5V8 M-4 4H4');
const pinPath=new Path2D('M0 0C-4 -4 -18 -18 -18 -28A18 18 0 1 1 18 -28C18 -18 4 -4 0 0Z');
let baseVisible=false;
function marker(x,y,color,icon){
 ctx.save();ctx.translate(x,y);ctx.shadowColor='#25213650';ctx.shadowBlur=6;ctx.shadowOffsetY=3;ctx.fillStyle=color;ctx.fill(pinPath);ctx.shadowColor='transparent';ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.stroke(pinPath);
 if(icon){ctx.translate(0,-29);ctx.lineWidth=2;ctx.stroke(icon)}else circle(0,-28,6,'white');
 ctx.restore();rects.push([x-21,y-48,x+21,y+2])
}
function landmark(a,b,text,type){
 let x=screenX(a),y=screenY(b);
 if(x<-100||x>width+100||y<-50||y>height+50)return;
 let isM=type===metro,isT=type===tree;
 let color=isM?'#1467be':isT?'#338658':'#756895',bg=isM?'#2386e0':isT?'#55af72':'#9985bd';
 let size=isM?14:13,r=isM?12:10;
 if(mobile&&zoom<.5){size-=2;r-=2}
 const w=text.length*size*.59+8;
 if(!room(x,y,2*r+5,2*r+5))return;
 circle(x,y,r,bg,'#fff',1.8);
 ctx.save();ctx.translate(x,y);ctx.scale(r/11,r/11);ctx.lineWidth=isM?2.3:1.55;ctx.strokeStyle='white';ctx.stroke(type);ctx.restore();
 for(let side of [1,-1]){
  const tx=x+(w/2+r+5)*side;
  if(tx+w/2>width||tx-w/2<0)continue;
  if(room(tx,y,w,size+5)){words(tx,y,text,color,size,0,'#ffffffea',800);break}
 }
}
function drawNames(){
 const placed=[];
 for(const {a,steps,length,name} of labels){
  const prominent=/Большевиков|Коллонтай|Дыбенко|Подвойского|Искровский|Товарищеский|Солидарности|Антонова/.test(name);
  if(!prominent&&zoom<.48)continue;
  let size=Math.max(11,Math.min(16,12+Math.log2(zoom/.48)*1.8))+(prominent?1:0);
  let w=name.length*size*.59,span=length*zoom;
  if(span<w*.85)continue;
  const n=Math.max(1,Math.floor(span/(mobile?235:365)));
  for(let j=0;j<n;j++)for(const offset of [0,-.17,.17,-.32,.32,-.43,.43]){
   let d=(j+.5+offset)*length/n,i=1;
   if(d*zoom<w*.38||(length-d)*zoom<w*.38)continue;
   while(steps[i]<d)i++;
   const dx=a[2*i]-a[2*i-2],dy=a[2*i+1]-a[2*i-1],s=(d-steps[i-1])/(steps[i]-steps[i-1]);
   let x=screenX(a[2*i-2]+s*dx),y=screenY(a[2*i-1]+s*dy);
   if(x<15||x>width-15||y<12||y>box.h-12)continue;
   let angle=Math.atan2(dy,dx);if(dx<0)angle+=Math.PI;
   const rw=Math.abs(Math.cos(angle))*w+25,rh=Math.abs(Math.sin(angle))*w+17;
   if(y<rh/2||y>box.h-rh/2||x<rw/2||x>width-rw/2)continue;
   if(placed.some(([l,u,v])=>l===name&&Math.hypot(u-x,v-y)<(mobile?230:310)))continue;
   if(!room(x,y,rw,rh))continue;
   placed.push([name,x,y]);
   words(x,y,name,prominent?'#4c5265':'#767787',size,angle,'#ffffffeb',700);break
  }
 }
}
function draw(){
 frame=null;
 const [left,top]=world(-25,-25),[right,bottom]=world(width+25,height+25);
 const visible=b=>b.x1>=left&&b.x0<=right&&b.y1>=top&&b.y0<=bottom;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#f3f3ee';ctx.fillRect(0,0,width,height);
 ctx.lineCap=ctx.lineJoin='round';ctx.save();ctx.translate(box.x-cx*zoom,box.y-cy*zoom);ctx.scale(zoom,zoom);
 const fill=(k,c)=>{ctx.fillStyle=c;for(let b of layers[k])if(visible(b))ctx.fill(b.path)};
 const lines=(k,c,l)=>{ctx.strokeStyle=c;ctx.lineWidth=l;for(let b of layers[k])if(visible(b))ctx.stroke(b.path)};
 fill('school','#f6ebde');fill('grass','#dff0d9');fill('park','#bde8be');fill('pitch','#cce6cd');fill('water','#9cd8f7');lines('river','#9cd8f7',10);
 if(zoom>.32)lines('walk','#ffffffcf',Math.max(1.9,1/zoom));
 lines('drive','#fff',Math.max(5,2/zoom));
 const roads=[['road',9],['street',12],['main',14],['major',16]];
 for(const [k,l] of roads)lines(k,'#dbdad2',l+1.6/zoom);
 for(const [k,l] of roads)lines(k,k==='major'||k==='main'?'#ffda86':'white',l);
 const view=buildings.filter(visible);
 ctx.save();ctx.translate(0,Math.min(4,1.8/zoom));ctx.fillStyle='#c2bfb955';for(const b of view)ctx.fill(b.path);ctx.restore();
 ctx.lineWidth=.85/zoom;
 for(const b of view){
  ctx.fillStyle=b.street?'#d9d7d2':'#e0ded9';ctx.strokeStyle='#c3c0ba';ctx.fill(b.path);ctx.stroke(b.path)
 }
 if(hintParts&&!revealed){
  ctx.fillStyle='#ffda32';ctx.strokeStyle='#ac7400';ctx.lineWidth=2/zoom;
  for(const b of hintParts){
   if(b.key===selected?.key)continue;
   ctx.fill(b.path);ctx.stroke(b.path)
  }
 }
 function tint(b,c){
  ctx.fillStyle=c+'aa';ctx.lineWidth=2.6/zoom;ctx.strokeStyle=c;ctx.fill(b.path);ctx.stroke(b.path)
 }
 if(!revealed&&!hintParts&&hover&&hover!==selected)tint(hover,'#a492fc');
 if(hintParts&&!revealed&&selected){
  for(const b of hintParts)if(b.key===selected.key)tint(b,violet)
 }else if(selected&&(!revealed||!goal.parts.includes(selected)))tint(selected,revealed?red:violet);
 if(revealed)goal.parts.forEach(b=>tint(b,green));
 ctx.restore();rects.length=0;
 const blocked=el=>{
  const r=el.getBoundingClientRect(),t=canvas.getBoundingClientRect().top;
  rects.push([r.left-3,r.top-t-3,r.right+3,r.bottom-t+3])
 };
 blocked(document.querySelector('.footer'));blocked($('score'));blocked($('panel'));
 if(hintParts&&!revealed)for(const b of hintParts)rects.push([screenX(b.x0),screenY(b.y0),screenX(b.x1),screenY(b.y1)]);
 if(keyboard)circle(box.x,box.y,6,'#ffffffad',violet);
 if(revealed){const b=resultPart();marker(screenX(b.x),screenY(b.y),green)}
 if(selected&&(!revealed||!goal.parts.includes(selected)))marker(screenX(selected.x),screenY(selected.y),revealed?red:violet);
 baseVisible=false;
 if(!revealed&&!selected&&!hintParts){
  let x=screenX(base.x),y=screenY(base.y);
  if(room(x,y-22,38,46,false)){baseVisible=true;marker(x,y,'#6c42f5',depot);if(room(x,y+12,50,18))words(x,y+12,'Старт','#5c34cc',14,0,'#fff',800)}
 }
 landmark(-335,-672,'Пр. Большевиков',metro);landmark(658,668,'Улица Дыбенко',metro);
 landmark(846,345,'Парк Есенина',tree);landmark(-380,735,'Парк Строителей',tree);
 if(zoom>.48){landmark(-1119,-464,'Парк Боевого Братства',tree);landmark(-1271,354,'Лондон Молл',bag);landmark(-265,-570,'Торговый двор',bag);landmark(911,-78,'Торговые ряды',bag);landmark(745,704,'ТК «Невский 2»',bag)}
 drawNames();
 if(revealed)for(const b of view){
  if(!b.num)continue;

  let x=screenX(b.x),y=screenY(b.y);
  if(room(x,y,b.num.length*7+6,16))words(x,y,b.num,'#5e6069',12)
 }
 const scale=[10,20,25,50,100,200,300,500].filter(d=>d*zoom<94).pop()||10;
 $('scale').textContent=scale+' м';$('scale').style.width=scale*zoom+'px'
}
function pick(x,y,margin){
 const [a,b]=world(x,y),tol=margin/zoom;let near=null,best=tol**2;
 for(const h of hintParts||buildings){
  if(h.x0>a+tol||h.x1<a-tol||h.y0>b+tol||h.y1<b-tol)continue;
  const p=h.a;let hit=false;
  for(let i=2;i<p.length;i+=2){
   const u=p[i-2],v=p[i-1],dx=p[i]-u,dy=p[i+1]-v;
   if((v>b)!==(p[i+1]>b)&&a<u+(b-v)*dx/dy)hit=!hit;
   const t=Math.max(0,Math.min(1,((a-u)*dx+(b-v)*dy)/(dx*dx+dy*dy||1)));
   const d=(a-u-dx*t)**2+(b-v-dy*t)**2;
   if(d<best){best=d;near=h}
  }
  if(hit)return h
 }
 return near
}
const pointers=new Map();
let moved=false,origin,prev;
function pt(e){return [e.clientX,e.clientY-canvas.getBoundingClientRect().top]}
function gesture(){
 let [[x,y],q]=[...pointers.values()];return q?[(x+q[0])/2,(y+q[1])/2,Math.hypot(q[0]-x,q[1]-y)]:[x,y,0]
}
canvas.onpointerdown=e=>{
 if(e.button!==0)return;keyboard=false;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,pt(e));prev=gesture();origin=prev;moved=pointers.size>1;hover=null;paint()
};
canvas.onpointermove=e=>{
 const [x,y]=pt(e);
 if(!pointers.has(e.pointerId)){
  if(e.pointerType==='mouse'&&!revealed){const h=pick(x,y,2);if(h!==hover){hover=h;canvas.style.cursor=h?'pointer':'grab';paint()}}
  return
 }
 pointers.set(e.pointerId,[x,y]);let g=gesture();
 if(!moved&&Math.hypot(g[0]-origin[0],g[1]-origin[1])<5)return;
 moved=true;cx-=(g[0]-prev[0])/zoom;cy-=(g[1]-prev[1])/zoom;
 if(g[2]&&prev[2])changeZoom(g[2]/prev[2],g[0],g[1]);else keep();prev=g
};
function release(e){
 if(!pointers.delete(e.pointerId))return;
 if(pointers.size){prev=gesture();moved=true;return}
 if(!moved&&e.type==='pointerup'&&!revealed)choose(...pt(e),e.pointerType==='mouse'?4:9)
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
canvas.onpointerleave=()=>{hover=null;paint()};
canvas.addEventListener('wheel',e=>{e.preventDefault();hover=null;changeZoom(Math.exp(-Math.max(-180,Math.min(180,e.deltaY))*.0025),...pt(e))},{passive:false});
canvas.onkeydown=e=>{
 let k=e.key;if(!['+','=','-','Enter','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(k))return;
 keyboard=true;e.preventDefault();const step=(e.shiftKey?6:32)/zoom;
 if(k==='Enter'&&!revealed)choose(box.x,box.y,4);
 if(k==='+'||k==='=')changeZoom(1.55);if(k==='-')changeZoom(1/1.55);
 if(k==='ArrowUp')cy-=step;if(k==='ArrowDown')cy+=step;if(k==='ArrowLeft')cx-=step;if(k==='ArrowRight')cx+=step;keep()
};
canvas.onblur=()=>{keyboard=false;paint()};
