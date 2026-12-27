'use strict';
const $=s=>document.querySelector(s);
const all=s=>Array.from(document.querySelectorAll(s));
function landscape(){
 const el=$('canvas'),g=el.getContext('2d'),w=el.clientWidth,h=el.clientHeight,m=w<760;
 const d=Math.min(devicePixelRatio,2);
 el.width=w*d;el.height=h*d;g.scale(d,d);
 let seed=427;
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
 const sky=g.createLinearGradient(0,0,0,h);
 [[0,'#04151e'],[.36,'#103941'],[.58,'#428179'],[.72,'#9ccbb4'],[.96,'#06191e']].forEach(([s,c])=>sky.addColorStop(s,c));
 g.fillStyle=sky;g.fillRect(0,0,w,h);
 function halo(x,y,r,c){const l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,c);l.addColorStop(1,'transparent');g.fillStyle=l;g.fillRect(x-r,y-r,r*2,r*2)}
 function dot(x,y,r,c){g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=c;g.fill()}
 halo(w*.14,h*.43,w*.37,'#3fa29066');halo(w*.87,h*.48,w*.42,'#61d3ae5c');
 for(let i=0;i<w*.38;i++){
  let x=rnd()*w,y=rnd()*h*.62,r=.3+rnd()**4*1.3;
  g.globalAlpha=(.15+rnd()*.7)*(Math.abs(x/w-.5)<.26?.44:1);
  dot(x,y,r,'#d1fff1');
  if(r>1.45){halo(x,y,9,'#c4fff87a');g.fillStyle='#b7eade';g.fillRect(x-.4,y-4,1,8);g.fillRect(x-4,y-.4,8,1)}
 }
 g.globalAlpha=1;
 const mx=w*(m?.88:.848),my=h*(m?.614:.392),mr=Math.min(57,w*.041);
 halo(mx,my,mr*4,'#fffbd470');dot(mx,my,mr*1.48,'#fffed211');dot(mx,my,mr*1.17,'#fffbdc1a');dot(mx,my,mr,'#fffad6');
 function polygon(pts,c){g.fillStyle=c;g.beginPath();for(const p of pts)g.lineTo(...p);g.closePath();g.fill()}
 function tree(x,y,t,c){
  const a=t*.155;g.fillStyle=c;g.fillRect(x-t*.013,y-t*.73,t*.026,t*.77);
  for(let j=0;j<6;j++){
   const b=y-t+t*j*.123,f=a*(.34+.13*j);
   polygon([[x,b],[x-f,b+t*.32],[x-f*.3,b+t*.29],[x,b+t*.34],[x+f,b+t*.32]],c)
  }
 }
 const offset=m?.195:0;
 const hill=(pts,c,treeH=0)=>{
  let crag=[];
  for(let i=1;i<pts.length;i++){
   let [x1,y1]=pts[i-1],[x2,y2]=pts[i],n=Math.ceil((x2-x1)*w/3);
   for(let k=0;k<n;k++){
    let x=(x1+(x2-x1)*k/n)*w,y=(y1+(y2-y1)*k/n+offset)*h+Math.sin(x*.17)*1.2+rnd()*3;
    crag.push([x,y]);if(treeH&&rnd()<.47)tree(x,y+3,treeH*(rnd()**2*.81+.2),c)
   }
  }
  polygon([...crag,[w,h],[0,h]],c)
 };
 hill([[0,.41],[.06,.49],[.13,.39],[.19,.49],[.235,.466],[.36,.59],[.7,.61],[.786,.47],[.82,.51],[.9,.42],[1,.49]],'#458080');
 hill([[0,.46],[.06,.39],[.089,.427],[.101,.42],[.19,.53],[.29,.6],[.59,.69],[.75,.58],[.9,.47],[.944,.36],[1,.421]],'#285662');
 const poly=(p,c)=>polygon(p.map(([x,y])=>[x*w,(y+offset)*h]),c);
 poly([[0,.46],[.06,.39],[.088,.427],[.062,.411],[.05,.43],[.053,.409]],'#8fc1b8');
 poly([[.944,.36],[.915,.432],[.935,.4],[.94,.409],[.945,.38],[.975,.399]],'#a3d4c6');
 poly([[.944,.36],[.937,.44],[.91,.493],[1,.48],[1,.421]],'#21465185');
 hill([[0,.44],[.045,.5],[.073,.494],[.14,.56],[.36,.655],[.63,.69],[.81,.565],[.939,.46],[1,.49]],'#19454e',12);
 hill([[0,.514],[.075,.555],[.14,.613],[.32,.686],[.65,.724],[.795,.636],[.938,.55],[1,.464]],'#11383e',31);
 hill([[0,.526],[.052,.58],[.142,.656],[.41,.733],[.7,.74],[.898,.62],[.97,.568],[1,.541]],'#0a2c32',48);
 hill([[0,.555],[.061,.664],[.245,.78],[.75,.8],[.924,.671],[1,.585]],'#051e26',65);
 for(let side=0;side<2;side++)for(let i=0;i<32;i++){
  let f=rnd()*.145;
  tree(side?w-w*f:w*f,(.728+offset+f*.59)*h,(1-f*4)*(.08+rnd()*.21)*h*(m?.65:1),'#041c23')
 }
 const shade=g.createLinearGradient(0,0,0,h);shade.addColorStop(.61,'#06191e00');shade.addColorStop(.88,'#06191e');g.fillStyle=shade;g.fillRect(0,0,w,h);
 const wash=g.createRadialGradient(w*.5,h*.445,0,w*.5,h*.445,Math.max(290,w*.395));
 wash.addColorStop(0,'#03202bd9');wash.addColorStop(.61,'#041d276b');wash.addColorStop(1,'#011a1e00');g.fillStyle=wash;g.fillRect(0,0,w,h)
}
landscape();
let timer;window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(landscape,160)});
const previews=[
 ['Dark','See where you left off, what needs review and which task comes next.'],
 ['Grid','Group your projects by collection, pin favourites and search by tag.'],
 ['Board','Move work from Ideas to Building, Testing and Shipped.'],
 ['DNA','Check your next step, project activity and gaps in the brief.'],
 ['Conflict','Compare the sources behind two decisions before choosing which to keep.'],
 ['Handoff','Check the exact text and estimated token count before sharing.']
];
function choose(sel,fn){
 let buttons=all(sel+' button');
 buttons.forEach((b,i)=>b.onclick=()=>{for(const t of buttons)t.setAttribute('aria-pressed',String(t===b));fn(i,b.textContent)})
}
choose('#tour .switch',i=>{
 const [key,description]=previews[i];
 $('#shot').src='assets/'+key+'.jpg';$('#shot').alt=description;$('#description').textContent=description
});
choose('#dest',(_,s)=>$('#target').textContent='For '+s);
choose('#time',(_,s)=>$('#minutes').textContent=s);
$('#copy').onclick=async()=>{
 const b=$('#copy'),text=$('#target').textContent+'\n'+$('.code').innerText;
 try{await navigator.clipboard.writeText(text);b.textContent='Copied ✓'}
 catch{const r=document.createRange();r.selectNodeContents($('.code'));window.getSelection().removeAllRanges();window.getSelection().addRange(r);b.textContent='Copy selected text'}
 setTimeout(()=>b.textContent='Copy sample brief',2400)
};
const dialog=$('dialog'),player=$('#player');
function show(node){player.replaceChildren(node);dialog.showModal()}
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onclose=()=>{player.querySelector('video')?.pause();player.replaceChildren()};
$('#zoom').onclick=()=>show(Object.assign(document.createElement('img'),{src:$('#shot').src,alt:$('#shot').alt}));
function play(name,time=0){
 const video=document.createElement('video'),track=document.createElement('track');
 video.controls=true;video.playsInline=true;video.poster='assets/'+name+'.jpg';
 track.kind='captions';track.label='English';track.srclang='en';track.src='assets/'+name+'.vtt';video.append(track);
 video.src='assets/'+name+'.mp4';
 video.addEventListener('loadedmetadata',()=>{if(time)video.currentTime=time},{once:true});
 show(video);video.play().catch(()=>{})
}
all('[data-film]').forEach(b=>b.onclick=()=>play(b.dataset.film));
for(const [time,label] of [[0,'Library'],[37.76,'Organize'],[55.6,'Quick actions'],[75.08,'Codex & Git'],[114.04,'Memory'],[134.72,'Project DNA'],[156.88,'Shared notes'],[184.72,'Claude'],[226.24,'History'],[260.88,'Power & privacy'],[285.92,'Backups']]){
 let b=document.createElement('button'),s=Math.floor(time);
 b.innerHTML='<b>'+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'</b>'+label;
 b.onclick=()=>play('Walkthrough',time);$('#chapters').append(b)
}
