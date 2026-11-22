/* Logical 1280 × 720 animation world, sampled directly at the output resolution. */
(() => {
  'use strict';
  const canvas = document.querySelector('canvas'), c = canvas.getContext('2d',{alpha:false});
  const W=1280,H=720, tau=Math.PI*2;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t;
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const ramp=(x,a,b)=>ease((x-a)/(b-a));
  const sans='"Yu Gothic","Meiryo",sans-serif', serif='"Yu Mincho","MS PMincho",serif';
  const textures={}, models={}, formulas=new Map();
  const roles=['penguin','blue_bird','chick','frog','bear','rabbit'];
  const names={penguin:'ピー',blue_bird:'ルリ',chick:'ピヨ',frog:'ケロ',bear:'ゴロー',rabbit:'ミミ',elder:'長老',chorus:'みんな'};
  const colors={penguin:'#d4e8e6',blue_bird:'#aeddf9',chick:'#f6da85',frog:'#d6e99e',bear:'#e7bb86',rabbit:'#f0c5d5',elder:'#e4c9ca',chorus:'#ffe39e'};
  const mouthPos={chick:[[.508,.466],[.659,.453],[.249,.460]],penguin:[[.635,.484],[.756,.466],[.209,.466]],rabbit:[[.500,.578],[.705,.566],[.365,.568]],frog:[[.503,.378],[.625,.360],[.400,.378]],bear:[[.500,.510],[.660,.527],[.370,.531]],blue_bird:[[.503,.374],[.780,.365],[.273,.384]]};
  const image=(url)=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error(url));im.src=url;});
  function crop(im) {
    const a=document.createElement('canvas');a.width=im.width;a.height=im.height;
    const cx=a.getContext('2d',{willReadFrequently:true});cx.drawImage(im,0,0);
    const pixels=cx.getImageData(0,0,a.width,a.height).data;
    let l=a.width,r=-1,top=a.height,b=-1;
    for(let y=0;y<a.height;y++){for(let x=0;x<a.width;x++){
      if(pixels[(y*a.width+x)*4+3]<30)continue;
      l=Math.min(l,x);r=Math.max(r,x);top=Math.min(top,y);b=Math.max(b,y);
    }}
    if(r<l)return im;
    const result=document.createElement('canvas');result.width=r-l+1;result.height=b-top+1;
    result.getContext('2d').drawImage(a,l,top,result.width,result.height,0,0,result.width,result.height);
    return result;
  }
  const stroke=(points,color,width=2,dashes=[])=>{
    if(points.length<2)return;c.save();c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));
    c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dashes);c.stroke();c.restore();
  };
  function poly(points,fill,edge=null,width=1){
    c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  function ellipse(x,y,rx,ry,fill,edge=null,width=1,angle=0){
    if(rx<=0||ry<=0)return;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);
    if(fill){c.fillStyle=fill;c.fill();}if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke();}
  }
  function rect(x,y,w,h,fill,r=0){c.fillStyle=fill;if(r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}else c.fillRect(x,y,w,h);}
  function grad(x,y,ex,ey,stops){const v=c.createLinearGradient(x,y,ex,ey);stops.forEach(([t,col])=>v.addColorStop(t,col));return v;}
  function glow(x,y,rx,ry,rgba){c.save();c.translate(x,y);c.scale(rx,ry);const v=c.createRadialGradient(0,0,0,0,0,1);v.addColorStop(0,rgba);v.addColorStop(1,'rgba(245,240,220,0)');ellipse(0,0,1,1,v);c.restore();}
  function text(str,x,y,size,color,align='left',face=sans,weight=500,max){
    c.font=weight+' '+size+'px '+face;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
    if(max)c.fillText(str,x,y,max);else c.fillText(str,x,y);
  }
  function cover(im,zoom=1,ax=.5,ay=.5) {
    if(!im)return;
    const fit=Math.max(W/im.width,H/im.height)*zoom, w=im.width*fit,h=im.height*fit;
    c.drawImage(im,(W-w)*ax,(H-h)*ay,w,h);
  }
  const fallbacks={'night-flight':'moon','night-sky':'moon','sky-day':'day',clifftop:'coast',ice:'snow','empty-perch':'dusk',hill:'dusk','yarn-knot':'snow',supper:'dusk','memory-flight':'day',descent:'day',reunion:'snow'};
  function plate(key,p,start=1,end=1.07,ax=.5,ay=.5,dx=0,dy=0) {
    const f=ease(p);cover(textures[key]||textures[fallbacks[key]],lerp(start,end,f),ax+dx*f,ay+dy*f);
  }
  function shade(top='#101b2a05',bottom='#11283c60'){
    rect(0,0,W,H,grad(0,0,0,H,[[0,top],[.52,'rgba(10,24,36,0)'],[1,bottom]]));
  }
  const phase=(i)=>(i*1.61803398875)%1;
  function motes(t,kind='snow',strength=1,extent=H){
    const snow=kind==='snow',night=kind==='stars';
    c.save();
    for(let i=1;i<=(night?29:24);i++){
      const depth=.35+phase(i*11)*.7;
      const x=(phase(i*23)*1450+t*(night?0:snow?-20:11)*depth+2900)%1450-85;
      const y=(phase(i*7)*820+t*(night?0:snow?17:-7)*depth+1640)%820-55;
      if(y>extent)continue;
      c.globalAlpha=(.19+.35*depth)*strength*(night?.7+.3*Math.sin(i+t*1.7):1);
      ellipse(x,y,(snow?1.6:2)*depth,(snow?1.9:1.15)*depth,night?'#ffe2a8':snow?'#f6fbfa':'#f9d5a3');
    }c.restore();
  }
  function veil(t,strength=.3) {
    c.save(); c.globalAlpha=strength;
    for(let i=0;i<3;i++){
      const x=lerp(-220,1460,phase(i*3+t*.023));
      glow(x,230+100*i+Math.sin(t*.35+i)*13,350+45*i,43+10*i,'rgba(230,239,240,.78)');
    }c.restore();
  }
  function feather(x,y,len,tilt,dark=false){
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(len/90,len/90);
    c.beginPath();c.moveTo(-6,34);c.bezierCurveTo(-31,16,-11,-20,19,-45);
    c.bezierCurveTo(27,-26,29,-18,14,5);c.quadraticCurveTo(11,21,-6,34);
    c.fillStyle=grad(-19,-21,23,19,[[0,dark?'#28566b':'#2c658d'],[.5,'#62a4c1'],[1,'#bbe2e5']]);c.fill();
    c.save();c.clip();for(let i=0;i<14;i++){
      const v=i/14, xx=lerp(-7,21,v),yy=lerp(33,-44,v);
      stroke([[xx-18,yy-18],[xx,yy],[xx+21,yy-12]],i%2?'#b3d8df99':'#477e9c77',.9);
    }c.restore();stroke([[-11,45],[-4,27],[7,-1],[19,-36]],'#d8e9df',1.7);c.restore();
  }
  const normHeight={penguin:246,blue_bird:146,chick:132,bear:159,rabbit:205,frog:143};
  function actor(role,x,y,scale,pose,s,opt={}){
    const model=role==='elder'?'rabbit':role;
    let im=models[model]?.[pose]||models[model]?.[1];
    if(!im)return;
    const t=s.t, id=roles.indexOf(model),talk=s.mouths?.[role]||0;
    const air=opt.air||false,walk=opt.walk||0, stride=Math.sin(t*(opt.tempo||8)+id*.84);
    const close=opt.close&&(model==='penguin'||model==='blue_bird')&&textures[model==='penguin'?'pi-close':'ruri-close'];
    const walking=model==='penguin'&&walk&&pose!==13&&textures['pi-walk-'+(1+Math.floor((t*(opt.tempo||7))%6))];
    const key=({penguin:'pi',blue_bird:'ruri'})[model]||model;
    const performance=textures[key+'-talk'];
    const ensemble=[48,50].includes(s.shot);
    const acting=performance&&!walking&&!opt.flight&&role!=='elder'&&(
      opt.close||[1,2,7].includes(pose)||(pose===8&&!ensemble&&s.line?.role===role));
    const blinkPhase=(t+id*.71+.23)%3.96;
    const blinking=blinkPhase>.13&&blinkPhase<.27;
    const faceCel=acting&&(blinking?textures[key+'-talk-blink']:talk>.20?textures[key+'-talk-open']:null);
    let h=normHeight[model]*scale, w;
    if(model==='penguin'&&pose===13)h*=.75;
    if(close&&(model==='penguin'||model==='blue_bird'))im=close;
    if(acting){im=faceCel||performance;h*=640/490;}
    if(walking){im=walking;h*=1.2;}
    if(opt.flight&&model==='blue_bird'){
      const position=(t*(opt.hz||5.9)+(opt.phase||0))%6;
      const wing=textures['ruri-flight-'+(1+Math.floor(position))];
      if(wing){im=wing;h*=(opt.wingSize||1.20)*1.26;}
    }
    const breath=Math.sin(t*1.85+id*1.31);
    if(!air&&!opt.noShadow){
      ellipse(x,y+3,h*.26,h*.041,'rgba(38,52,60,.14)');
      ellipse(x,y+2,h*.15,h*.018,'rgba(29,40,46,.13)');
    }
    const lift=(walk?Math.max(0,Math.abs(stride)-.14)*6*walk:0)+(air?Math.sin(t*2.7+id)*3.4:0)+(opt.lift||0);
    h*=1+breath*.004+talk*.009;
    w=h*im.width/im.height;
    c.save();c.globalAlpha*=opt.alpha??1;c.translate(x,y-lift);
    c.rotate((opt.angle||0)+breath*.005+stride*.026*walk+(opt.lean||0)*talk);
    const facing=acting&&!opt.close?(model==='penguin'?pose===2:pose===7):false;
    c.scale((opt.flip??facing)?-1:1,1);
    c.drawImage(im,-w/2,acting?-h*598/640:walking?-h*.90:-h,w,h);
    if(close&&!acting){
      // Coordinates measured on the alpha-cropped, painted character art.
      const face=model==='blue_bird'?{beak:[.889,.351,.986,.348,.915,.379],eye:[.801,.293,.029,.043],lid:'#347caf'}
                                   :{eye:[.468,.383,.034,.024],other:[.243,.358,.026,.025],lid:'#f3f1e9'};
      if(face){
        c.save();c.translate(-w/2,-h);c.scale(w,h);
        if(talk>.06&&face.beak){
          const [ax,ay,tx,ty,bx,by]=face.beak;
          const gap=.020*talk;
          poly([[ax,ay],[tx,ty],[bx,by+gap*.44]],'#5d3c38');
          poly([[ax,ay+gap*.19],[tx,ty+gap*.62],[bx,by+gap]],'#edac49','#66503f',.0021);
          stroke([[ax,ay],[tx,ty]],'#604131',.003);
        }else if(talk>.06){
          ellipse(.312,.423,.058,.003+.012*talk,'#533b36');
          curveBeak(.258,.423,.314,.444+.008*talk,.368,.426);
        }
        const phase=(s.t+id*.67+.45)%4.1;
        if(phase>.07&&phase<.32){
          const blink=Math.sin(Math.PI*(phase-.07)/.25),[ex,ey,rx,ry]=face.eye;
          for(const [ex,ey,rx,ry] of [face.eye,...(face.other?[face.other]:[])]){
            c.save();c.beginPath();c.ellipse(ex,ey,rx*1.14,ry*1.18,0,0,tau);c.clip();
            rect(ex-rx*1.4,ey-ry*1.25,rx*2.8,ry*2.5*blink,face.lid);
            if(blink>.78)stroke([[ex-rx,ey+ry*.08],[ex,ey+ry*.23],[ex+rx,ey-ry*.12]],'#394650',.0037);
            c.restore();
          }
        }
        c.restore();
      }
    }
    const a={1:0,2:1,7:2}[pose];
    if(a!==undefined&&!acting&&!close&&!opt.flight&&!walking&&talk>.12){
      const [mx,my]=mouthPos[model][a];const radius=h*.019*talk;
      ellipse(w*(mx-.5),h*(my-1)+radius*.4,Math.min(w*.028,7*scale),radius,'#69443e');
    }
    if(role==='elder'){
      ellipse(w*.12,-h*.36,w*.15,h*.047,'#f4ead4','#aa9291',1.2);
      stroke([[w*.37,-h*.47],[w*.43,-h*.10],[w*.47,-3]],'#7a5949',5*scale);
    }c.restore();
  }
  function curveBeak(x,y,cx,cy,ex,ey){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(cx,cy,ex,ey);c.strokeStyle='#ebad3d';c.lineWidth=.005;c.stroke();
  }
  function portrait(role,side,s,scale=1,pose=null,opt={}){
    // Close shots crop the torso at the frame edge as a live-action reverse angle would.
    const bird=role==='blue_bird',pi=role==='penguin';
    const actorScale=(bird?4.05:pi?2.61:2.8)*scale;
    actor(role,side==='left'?373:904, opt.floor??750, actorScale,pose??(side==='left'?2:7),s,
      {noShadow:true,close:opt.close!==false,flip:opt.flip??((pi&&side==='left')||(bird&&side==='right')),angle:opt.angle||0,...opt});
  }
  function soundRings(x,y,t,color,spread=95){
    c.save();for(let i=0;i<3;i++){const p=(t*.72+i/3)%1;c.globalAlpha=(1-p)*.5;
      c.beginPath();c.ellipse(x,y,9+spread*p,7+spread*p*.65,-.2,-1.1,1.05);
      c.lineWidth=1.6;c.strokeStyle=color;c.stroke();}c.restore();
  }
  function legend(str,x=78,y=76){
    c.save();c.shadowColor='#12293b';c.shadowBlur=6;c.shadowOffsetY=1.5;text(str,x,y,24,'#fff1d4','left',serif,600);
    stroke([[x,y+23],[x+54,y+23]],'#ecd39c',1.5);c.restore();
  }
  function caption(s){
    const cue=s.line;if(!cue||!cue.text)return;
    const role=cue.role||cue.character;
    const lines=String(cue.text).split('\n');
    const top=lines.length>1?552:584;
    rect(0,top-22,W,H-top+22,grad(0,top-22,0,H,[[0,'rgba(12,25,40,0)'],[.36,'rgba(13,25,38,.60)'],[1,'rgba(11,22,34,.86)']]));
    const baseline=lines.length>1?620:642, who=cue.speaker||names[role]||'';
    const speakerY=baseline-(lines.length>1?32:38);
    c.save();c.shadowColor='#0a1827';c.shadowBlur=3;
    text(who,640,speakerY,17,colors[role]||'#f1dfbd','center',sans,600);
    lines.forEach((str,i)=>text(str,640,baseline+i*37,lines.length>1?30:34,'#fff9e9','center',sans,600,1135));
    c.restore();
  }
  const tex=(expr,x,y,size,dark=false,align='center',max=950)=>{
    const f=formulas.get(expr);
    if(!f)return;
    const w=Math.min(max,f.ratio*size),h=w/f.ratio;
    const xx=align==='center'?x-w/2:align==='right'?x-w:x;
    c.drawImage(dark?f.dark:f.light,xx,y-h/2,w,h);
  };
  let film=null;
  async function prepareMath(){
    await MathJax.startup.promise;
    const set=new Set(window.remakeMathExpressions||[]);
    for(const shot of film.shots)for(const row of shot.board?.rows||[])
      for(const part of row.matchAll(/\$([^$]+)\$/g))set.add(part[1]);
    await Promise.all([...set].map(async key=>{
      const node=MathJax.tex2svg(key,{display:true}),svg=node.querySelector('svg');
      if(!svg||node.querySelector('[data-mml-node="merror"]'))throw Error('Invalid formula '+key);
      const [,,w,h]=svg.getAttribute('viewBox').split(/\s+/).map(Number);
      svg.setAttribute('width',Math.ceil(w/5));svg.setAttribute('height',Math.ceil(h/5));
      const raw=new XMLSerializer().serializeToString(svg);
      const [light,dark]=await Promise.all(['#fff1d4','#234354'].map(col=>image('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(raw.replace(/currentColor/g,col)))));
      formulas.set(key,{light,dark,ratio:w/h});
    }));
  }
  window.prepareFilm=async()=>{
    film=await(await fetch('/film.json')).json();
    const pending=[];
    for(const role of roles){
      models[role]={};
      for(let n=1;n<=(role==='penguin'?16:8);n++)pending.push(image('/characters/'+role+'/'+String(n).padStart(2,'0')+'.png').then(im=>{models[role][n]=crop(im);}));
    }
    const base='/story/story5/';
    const sources={moon:base+'art/moonlit-clouds.png',day:base+'art/day-clouds.png',snow:base+'art/northern-ice.png',
      coast:'/production/art/coast.png',dusk:'/production/art/dusk.png',meadow:'/production/art/meadow.png'};
    for(const [key,url] of Object.entries(sources))pending.push(image(url).then(im=>{textures[key]=im;}));
    for(const key of Object.keys(fallbacks))pending.push(image(base+'remake-art/'+key+'.jpg').then(im=>{textures[key]=im;}).catch(()=>{}));
    for(const key of ['pi-close','ruri-close',...Array.from({length:6},(_,i)=>'ruri-flight-'+(i+1)),...Array.from({length:6},(_,i)=>'pi-walk-'+(i+1))]){
      pending.push(image(base+'remake-art/'+key+'.png').then(im=>{textures[key]=key.endsWith('-close')?crop(im):im;}).catch(()=>{}));
    }
    for(const key of ['ruri','pi','rabbit','chick','bear','frog']){
      for(const suffix of ['-talk','-talk-open','-talk-blink']){
        pending.push(image(base+'remake-art/'+key+suffix+'.png').then(im=>{textures[key+suffix]=im;}).catch(()=>{}));
      }
    }
    await Promise.all([...pending,prepareMath(),document.fonts.ready]);
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    return true;
  };
  const G={c,W,H,tau,clamp,lerp,ease,ramp,sans,serif,colors,names,textures,stroke,poly,ellipse,rect,grad,glow,text,cover,plate,shade,motes,veil,feather,actor,portrait,soundRings,legend,tex};
  window.drawFrame=s=>{
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    c.save();c.fillStyle='#1c3444';c.fillRect(0,0,W,H);
    const shot=film.shots[s.shot-1];
    s.p=clamp(s.t/s.duration);
    if(shot.board)window.drawRemakeMath(G,shot,s);else window.drawRemakeScene(G,shot,s);
    caption(s);
    if(s.shot===52&&s.t>s.duration-.72)rect(0,0,W,H,'rgba(14,24,37,'+ramp(s.t,s.duration-.72,s.duration-.04)+')');
    c.restore();
  };
})();
