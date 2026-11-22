/* The episode is a set of time-addressable paper-theatre scenes. */
(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const artRoot = new URL('../', document.currentScript.src);
  const asSeriesLibrary = document.currentScript.hasAttribute('data-series-library');
  const ctx = canvas.getContext('2d', {alpha: false});
  const W = 1280, H = 720, tau = Math.PI * 2;
  const cream = '#fff3d6', ink = '#253e3e', teal = '#204f4d', rust = '#ae4d38';
  const display = '"UD Digi Kyokasho N-R","Yu Mincho",serif';
  const serif = '"Yu Mincho","BIZ UDMincho",serif';
  const sans = 'Meiryo,"Yu Gothic",sans-serif';
  const names = {chick:'ピヨ',penguin:'ピー',frog:'ケロ',rabbit:'ミミ',bear:'ゴロー',blue_bird:'ルリ'};
  const colors = {chick:'#db9a28',penguin:'#586675',frog:'#69883b',rabbit:'#b46f79',bear:'#96603b',blue_bird:'#3d8299'};
  const plates = {}, cast = {};
  const clamp = n => Math.max(0, Math.min(1,n));
  const smooth = n => { const a=clamp(n); return a*a*(3-2*a); };
  const lerp = (a,b,u) => a+(b-a)*u;
  const phase = (a,b,p) => smooth((p-a)/(b-a));
  let texture, loading, frame;

  function image(url) {
    return new Promise((resolve,reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Cannot load '+url));
      im.src = url;
    });
  }
  function cropped(im) {
    const cell = document.createElement('canvas');
    cell.width=im.width; cell.height=im.height;
    const g=cell.getContext('2d');
    g.drawImage(im,0,0);
    const data=g.getImageData(0,0,cell.width,cell.height);
    let l=cell.width,r=0,t=cell.height,b=0;
    for(let y=0;y<cell.height;y++) for(let x=0;x<cell.width;x++){
      const k=(y*cell.width+x)*4+3, a=data.data[k];
      if(a<22){data.data[k]=0;continue;}
      if(a>120){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
    }
    g.putImageData(data,0,0);
    const out=document.createElement('canvas');
    out.width=r-l+1;out.height=b-t+1;
    out.getContext('2d').drawImage(cell,l,t,out.width,out.height,0,0,out.width,out.height);
    return out;
  }
  function paperTexture() {
    const tile=document.createElement('canvas');tile.width=tile.height=192;
    const g=tile.getContext('2d'),d=g.createImageData(192,192);
    let seed=165667;
    for(let i=0;i<d.data.length;i+=4){
      seed=(1664525*seed+1013904223)>>>0;
      const value=seed>>>24;
      d.data[i]=40;d.data[i+1]=26;d.data[i+2]=10;d.data[i+3]=value<110 ? (110-value)*.13 : 0;
    }
    g.putImageData(d,0,0);
    return ctx.createPattern(tile,'repeat');
  }
  const prepareFilm = () => loading ||= (async () => {
    const tasks=Object.keys(names).flatMap(role=>{
      cast[role]={};
      const poses=role==='penguin'?[1,2,3,4,5,6,7,8,9,10,11,13,15]:[1,2,3,4,5,6,7,8];
      const extra=window.episodeScene?.extraPoses?.[role]||[];
      return [...new Set([...poses,...extra])].map(async pose=>{
        const im=await image(new URL('characters/'+role+'/'+String(pose).padStart(2,'0')+'.png',artRoot));
        cast[role][pose]=cropped(im);
      });
    });
    for(const key of ['coast','meadow','dusk']) tasks.push(image(new URL('production/art/'+key+'.png',artRoot)).then(im=>plates[key]=im));
    if(window.episodeScene) tasks.push(window.episodeScene.prepare(image));
    await Promise.all(tasks); await document.fonts.ready; texture=paperTexture();
    return true;
  })();
  function poly(points,fill,stroke,width=2) {
    ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
    ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function line(points,color,width=3){
    ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
  }
  function oval(x,y,rx,ry,fill,stroke=null,width=2,tilt=0){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,tilt,0,tau);
    if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function box(x,y,w,h,r,fill,edge=null,weight=1){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
    if(edge){ctx.lineWidth=weight;ctx.strokeStyle=edge;ctx.stroke();}
  }
  function text(txt,x,y,size,color=ink,font=display,align='left'){
    ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=size+'px '+font;ctx.fillText(txt,x,y);
  }
  function dust(){
    ctx.fillStyle=texture;ctx.fillRect(0,0,W,H);
  }
  function inkMarks(x,y,scale,color=rust){
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    for(let i=0;i<3;i++){
      ctx.save();ctx.rotate(-.46+i*.41);poly([[-2,-13],[-4,-28],[1,-31],[2,-14]],color);ctx.restore();
    }ctx.restore();
  }
  function skyGlints(t){
    for(let i=0;i<24;i++){
      const x=(74+i*119+t*(6+i%3))%1330-30,y=320+(i*29%96);
      const q=Math.max(0,Math.sin(t*1.4+i*2.3));
      ctx.globalAlpha=q*.48;line([[x,y],[x+5+i%17,y-.8]],'#fffbd5',1.7);
    }ctx.globalAlpha=1;
  }
  function backdrop(kind,p,t,shot){
    const im=plates[kind], zoom=(kind==='coast'?.032:.024)*p + (shot%4)*.022+1.025;
    const width=W*zoom,height=H*zoom;
    const bx=(shot%2 ? .38 : .60)+Math.sin(p*Math.PI)*.16;
    ctx.drawImage(im,-(width-W)*bx,-(height-H)*.43,width,height);
    if(kind==='coast')skyGlints(t);
    if(kind==='dusk' && shot!==47){
      for(let i=0;i<9;i++){
        const x=(i*159+Math.sin(t*.3+i)*16)%W,y=455+i*29%130+Math.cos(t*.52+i)*8;
        ctx.globalAlpha=.15+.32*(.5+.5*Math.sin(t*.9+i*1.7));
        oval(x,y,2.5,2.5,'#ffedb6');
      }ctx.globalAlpha=1;
    }
  }
  // Mouth anchors on the original drawings, in cropped sprite coordinates.
  const mouths={
    chick:[[.508,.466],[.659,.453],[.249,.46]],
    penguin:[[.635,.484],[.756,.466],[.209,.466]],
    bear:[[.500,.510],[.66,.527],[.37,.531]],
    rabbit:[[.500,.578],[.705,.566],[.365,.568]],
    frog:[[.503,.378],[.625,.36],[.40,.378]],
    blue_bird:[[.503,.374],[.78,.365],[.273,.384]]
  };
  const eyes={
    chick:[[.295,.36,.71,.36],[.50,.345,.755,.33],[.139,.34,.412,.351]],
    penguin:[[.459,.428,.795,.417],[.575,.422,.874,.40],[.107,.423,.355,.419]],
    bear:[[.302,.375,.697,.375],[.444,.38,.816,.38],[.214,.387,.589,.397]],
    rabbit:[[.297,.484,.694,.484],[.492,.48,.845,.465],[.204,.483,.568,.478]],
    frog:[[.263,.170,.733,.165],[.387,.15,.768,.143],[.196,.164,.65,.158]],
    blue_bird:[[.319,.292,.635,.288],[.62,.282,.832,.279],[.239,.297,.463,.296]]
  };
  function face(role,pose,x,y,w,h,speech,t,seed){
    const i=pose===1?0:pose===2?1:pose===7?2:-1;
    if(i<0)return;
    const [nx,ny]=mouths[role][i], mx=x+w*nx,my=y+h*ny;
    if(speech>.12){
      const q=smooth((speech-.12)/.78), beak=['chick','penguin','blue_bird'].includes(role);
      const rw=w*(beak?.053:.057),rh=h*(role==='penguin'?.019:.032)*q;
      oval(mx,my+rh*.68,rw*(.6+.4*q),Math.max(.4,rh),beak?'#71392d':'#5a342e');
      if(q>.55)oval(mx,my+rh*1.02,rw*.51,rh*.26,'#e89a80');
    }
    const moment=(t+seed*.61)%(3.35+seed*.13);
    if(moment<.18 && role!=='frog'){
      const close=Math.sin(Math.PI*moment/.18);
      const e=eyes[role][i];
      for(const [fx,fy] of [[e[0],e[1]],[e[2],e[3]]]){
        const ex=x+w*fx,ey=y+h*fy;
        const cols={chick:'#ffd51b',penguin:'#fffdf7',bear:'#bc7d39',rabbit:'#f5c7d3',blue_bird:'#427ba9'};
        ctx.globalAlpha=close*.98;
        oval(ex,ey,w*.061,h*.063,cols[role]);
        ctx.beginPath();ctx.moveTo(ex-w*.038,ey);
        ctx.quadraticCurveTo(ex,ey+h*.021,ex+w*.038,ey-h*.005);ctx.strokeStyle='#302e24';ctx.lineWidth=Math.max(1.5,w*.011);ctx.stroke();
        ctx.globalAlpha=1;
      }
    }
  }
  // Each PNG is a crop of the same model sheet. Use one magnification for
  // every pose: a raised wing or detached expression mark changes the bounds
  // of the drawing, while its head and body keep their original dimensions.
  function actor(role,x,floor,standingHeight,pose=1,opt={}){
    const flying=role==='blue_bird'&&opt.air;
    const im=opt.model||cast[role][flying?5:pose];
    const scale=standingHeight/cast[role][1].height;
    const t=frame.t, seed=Object.keys(names).indexOf(role)+1;
    const voiceRole=opt.voiceRole||role;
    const speaking=frame.line?.role===voiceRole || (!asSeriesLibrary&&!window.episodeScene&&frame.shot===21&&['rabbit','bear','frog'].includes(role)&&frame.line);
    const vol=frame.mouths?.[voiceRole]??(speaking?frame.mouth:0);
    const breath=opt.still?0:Math.sin(t*1.85+seed)*.006+vol*.009;
    const h=(opt.poseHeight??im.height)*scale*(1+breath);
    const w=(opt.poseWidth??im.width)*scale*(1-breath*.45);
    if(!opt.air&&!opt.shadowless)oval(x,floor+1,w*.39,Math.max(3,h*.034),'rgba(52,48,36,.18)');
    ctx.save();ctx.translate(x,floor+(opt.air?Math.sin(t*2+seed)*3:0));
    ctx.rotate((opt.angle||0)+(opt.still?0:Math.sin(t*1.09+seed)*.009));
    if(opt.flip||(flying&&pose===3))ctx.scale(-1,1);
    if(opt.wingLift>0){
      ctx.save();ctx.translate(w*.30,-h*.46);ctx.rotate(-.16-opt.wingLift*.96);
      oval(0,h*.09,w*.115,h*.16,'#080808');
      ctx.restore();
    }
    if(flying){
      // Both anchors are measured on the cropped profile drawing. Draw the
      // prop first so the beak and the toes overlap its rim.
      if(opt.flightProp)opt.flightProp(w,h);
      const visible=opt.showFeet?1:.85;
      ctx.drawImage(im,0,0,im.width,im.height*visible,-w/2,-h,w,h*visible);
      ctx.save();ctx.translate(-w*.15,-h*.52);
      const beat=Math.sin(t*6.8);
      ctx.rotate(-.34+beat*.52);
      ctx.scale(w,h);
      ctx.beginPath();ctx.moveTo(0,.035);
      ctx.bezierCurveTo(-.025,-.08,.14,-.18,.45,-.38);
      ctx.quadraticCurveTo(.45,-.28,.36,-.17);ctx.lineTo(.44,-.205);
      ctx.quadraticCurveTo(.43,-.135,.31,-.055);ctx.lineTo(.38,-.075);
      ctx.bezierCurveTo(.28,.055,.12,.16,0,.035);
      ctx.fillStyle='#387bb8';ctx.fill();ctx.strokeStyle='#263e50';ctx.lineWidth=.017;ctx.stroke();
      ctx.beginPath();ctx.moveTo(.063,-.001);ctx.quadraticCurveTo(.16,-.09,.33,-.21);
      ctx.quadraticCurveTo(.22,-.08,.155,-.044);ctx.lineTo(.227,-.060);ctx.quadraticCurveTo(.14,.046,.063,-.001);
      ctx.fillStyle='#74c4df';ctx.fill();ctx.restore();
      if(vol>.14)oval(-w*.419,-h*.628,w*.048,h*.020*vol,'#6b443a');
    }else{
      ctx.drawImage(im,-w/2,-h,w,h);
      if(!opt.still)face(role,pose,-w/2,-h,w,h,vol,t,seed);
    }
    if(opt.detail)opt.detail(w,h);
    ctx.restore();
  }
  // Screen pixels per model-sheet pixel at the foreground footline (y=570).
  // Each two-shot or group shares a lens, including during dialogue changes.
  const groundZoom={
    3:2.16,4:2.16,5:3.12,6:1.82,9:2.12,10:2.20,11:2.20,12:2.20,
    13:1.76,14:1.88,16:2.06,17:1.78,18:2.30,19:2.30,20:2.30,
    21:1.94,22:1.94,24:2.12,25:1.79,26:1.78,27:1.90,29:2.58,
    31:1.80,32:2.04,33:2.17,34:1.51,35:2.17,41:1.86,42:1.94,
    45:1.58,46:1.42,49:1.75
  };
  function standingHeightAt(role,floor){
    const shot=frame.shot;
    const horizon=shot<8?245:shot<45?296:267;
    const depth=(floor-horizon)/(570-horizon);
    return cast[role][1].height*groundZoom[shot]*depth;
  }
  function groundActor(role,x,floor,pose=1,opt={}){
    actor(role,x,floor,standingHeightAt(role,floor),pose,opt);
  }
  function slidingPenguin(x,floor,rise,tilt=0){
    const low=cast.penguin[11], upright=cast.penguin[2];
    groundActor('penguin',x,floor,rise<.5?11:2,{
      poseWidth:lerp(low.width,upright.width,rise),
      poseHeight:lerp(low.height,upright.height,rise),
      angle:tilt*(1-rise)
    });
  }
  function die(x,y,s,angle){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    poly([[-s*.48,-s*.37],[s*.26,-s*.51],[s*.49,-s*.26],[-s*.30,-s*.12]],'#fff5d7','#786a4c',1.8);
    poly([[s*.49,-s*.26],[s*.45,s*.35],[-s*.29,s*.50],[-s*.30,-s*.12]],'#f7dda4','#786a4c',1.8);
    poly([[-s*.48,-s*.37],[-s*.30,-s*.12],[-s*.29,s*.50],[-s*.48,s*.20]],'#eabf84','#786a4c',1.8);
    for(const [a,b] of [[-.14,.02],[.07,.14],[.28,.25],[.005,-.33],[-.385,.02]])oval(a*s,b*s,s*.048,s*.041,teal);
    ctx.restore();
  }
  function sailBoat(x,y,s,t,showChick=true){
    for(let i=0;i<3;i++){
      const u=(t*.34+i/3)%1;
      ctx.globalAlpha=(1-u)*.68;oval(x-s*.03,y+s*.08,(.54+u*.26)*s,(.055+u*.05)*s,null,'#f8edc4',2);
    }ctx.globalAlpha=1;
    ctx.save();ctx.translate(x,y+Math.sin(t*2)*3);ctx.rotate(Math.sin(t*1.3)*.035);
    oval(0,-s*.02,s*.43,s*.14,'#cbab7f');
    if(showChick)actor('chick',0,s*.065,s*.51,2,{air:true});
    ctx.beginPath();ctx.moveTo(-s*.5,-s*.14);
    for(const [a,b] of [[-.38,-.06],[-.29,-.13],[-.18,-.035],[-.10,-.104],[.02,-.019],[.15,-.12],[.26,-.052],[.40,-.15],[.5,-.17]])ctx.lineTo(s*a,s*b);
    ctx.bezierCurveTo(s*.37,s*.31,-s*.35,s*.35,-s*.5,-s*.14);
    ctx.closePath();ctx.fillStyle='#fff0ca';ctx.fill();ctx.lineWidth=2.3;ctx.strokeStyle='#715f4a';ctx.stroke();
    ctx.beginPath();ctx.moveTo(-s*.30,s*.12);ctx.quadraticCurveTo(0,s*.23,s*.31,s*.09);ctx.strokeStyle='#e0bf8f';ctx.lineWidth=s*.025;ctx.stroke();
    ctx.restore();
  }
  function linen(){
    ctx.save();
    const shape=[[90,588],[218,485],[1047,477],[1210,592],[1135,631],[149,626]];
    poly(shape,'#edd5ad');ctx.clip();
    for(let i=-2;i<14;i++)line([[158+i*84,470],[81+i*99,648]],'rgba(196,108,74,.41)',10);
    for(let i=0;i<6;i++)line([[65,480+i*32],[1222,467+i*32]],'rgba(196,108,74,.39)',8);
    ctx.restore();
  }
  function prop(type,x,y,w,p=frame.p){
    if(type==='pancake'){
      ctx.save();ctx.translate(x,y);
      oval(0,w*.065,w*.55,w*.21,'rgba(68,50,37,.19)');
      oval(0,3,w*.54,w*.23,'#e5d6b7','#a9916d',2);
      ctx.scale(1,.42);
      window.drawStoryProp(ctx,type,0,0,w,p);
      ctx.restore();
      const hot=frame.shot===9||frame.shot===11;
      if(hot)for(let i=0;i<3;i++){
        const u=(frame.t*.32+i/3)%1, sx=x+(i-1)*w*.14,sy=y-w*.18-u*w*.27;
        ctx.save();ctx.globalAlpha=.54*Math.sin(u*Math.PI);
        ctx.beginPath();ctx.moveTo(sx,sy);ctx.bezierCurveTo(sx+9,sy-7,sx-8,sy-16,sx+1,sy-25);
        ctx.lineWidth=2.8;ctx.strokeStyle='#fff7d9';ctx.stroke();ctx.restore();
      }
      return;
    }
    window.drawStoryProp(ctx,type,x,y,w,p);
  }
  function diagram(s,x,y,w,h){window.drawStoryDiagram(ctx,s,frame.p,{x,y,w,h});}
  function sign(x,y){
    ctx.save();ctx.translate(x,y);ctx.rotate(-.042);
    poly([[-19,32],[16,28],[22,191],[-12,190]],'#9c6e42','#76583e');
    const pts=[[-197,-61],[-5,-66],[187,-62],[200,-56],[193,45],[-11,49],[-194,43]];
    poly(pts,'#f1d4a5','#724f37',3);
    line([[-180,29],[166,32]],'#cfac76',2);line([[-134,-47],[174,-49]],'#d1b17f',2);
    text('ようこそ ランダム島へ',0,-20,30,'#314e43',display,'center');
    text('天気も木の実も サイコロしだい',0,18,18,'#705541',sans,'center');
    for(const ax of [-178,174])oval(ax,-11,3,3,'#927350');
    ctx.restore();
  }
  function weather(t,p){
    const rain=1-phase(.42,.64,p),rainbow=phase(.46,.75,p);
    ctx.save();ctx.globalAlpha=rain;
    for(const [dx,dy,rx,ry] of [[0,0,92,30],[-62,9,37,23],[59,7,48,23],[-23,-20,45,30],[30,-16,33,28]])oval(452+dx,185+dy,rx,ry,'#8babb3');
    for(let i=0;i<34;i++){
      const x=355+(i*59)%196, y=206+((i*43+t*340)%204);
      line([[x,y],[x-4,y+13]],'#6297ae',2.8);
    }ctx.restore();ctx.save();ctx.globalAlpha=rainbow*.85;
    for(const [i,col] of ['#d77b60','#e5b961','#a5bd77','#69a9a4','#78a3bb'].entries()){
      ctx.beginPath();ctx.arc(825,350,186-i*11,Math.PI*1.05,Math.PI*1.96);
      ctx.strokeStyle=col;ctx.lineWidth=10;ctx.stroke();
    }ctx.restore();
  }
  function titleCard(next,card){
    const {t,p}=frame, col=next?'#56392f':'#204f4d';
    ctx.fillStyle=next?'#f5dcaf':'#fcf0cf';ctx.fillRect(0,0,W,H);
    const cx=990,cy=345,rr=next?296:312;
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,rr,0,tau);ctx.clip();
    const im=plates[card?.plate||(next?'dusk':'coast')];
    ctx.drawImage(im,cx-rr*1.62-14*p,cy-rr,rr*3.55,rr*2);
    if(card)card.illustrate();
    else if(next){
      actor('bear',965,541,285,8,{air:true});
      for(const [x,y,w] of [[829,525,115],[1066,530,120],[896,548,91],[1022,461,83]])prop('honey',x,y,w);
    }else{
      sailBoat(978+11*p,471,318,t);
      actor('blue_bird',1104+Math.sin(t)*7,246,88,5,{air:true,angle:-.14});
      die(855,211+Math.sin(t)*5,55,.2+t*.08);
    }ctx.restore();
    ctx.beginPath();ctx.arc(cx,cy,rr+8,.14,Math.PI*1.85);ctx.strokeStyle=next?'#bd825d':'#78a697';ctx.lineWidth=2;ctx.stroke();
    const left=81;
    line([[left,123],[left+50,123]],next?rust:teal,3);
    text(next?'次回予告':'ほとんど確実に ともだち',left+69,122,24,col,serif);
    text(card?'第 '+card.number+' 話':next?'第 2 話':'第 1 話',left,237,31,next?rust:'#488274',serif);
    const shift=8*(1-phase(0,.35,p));
    text(card?card.first:next?'クマの':'ランダムって',left+shift,333,card?.firstSize||(next?91:85),col,display);
    text(card?card.second:next?'はちみつ必勝法':'なんですか？',left+shift,448,card?.secondSize||(next?71:91),col,display);
    line([[left,527],[left+426,527]],next?'#b9916d':'#7e9e84',1.5);
    dust();
  }
  function nameplate(role,desc,x,y){
    ctx.save();ctx.translate(x,y);ctx.rotate(-.023);
    box(5,7,413,131,4,'rgba(57,45,28,.15)');
    box(0,0,413,131,4,'#fff1ce','#bb9e70',2);
    ctx.fillStyle=colors[role];ctx.fillRect(0,0,9,131);
    text(names[role],35,46,50,teal);
    text(desc,39,101,24,'#795b43',sans);ctx.restore();
  }
  function banner(t){
    ctx.beginPath();ctx.moveTo(32,28);ctx.quadraticCurveTo(571,158,1218,24);ctx.strokeStyle='#725f43';ctx.lineWidth=3;ctx.stroke();
    for(let i=0;i<14;i++){const x=63+i*84, u=(x-32)/1186;
      const y=(1-u)*(1-u)*28+2*(1-u)*u*158+u*u*24;
      poly([[x-18,y-2],[x+19,y+1],[x+Math.sin(t*2+i)*2,y+30]],['#df9977','#f1ce80','#7fa997','#9cb6b0'][i%4]);}
    ctx.save();ctx.translate(637,103);ctx.rotate(-.026);
    poly([[-165,-28],[175,-29],[158,35],[-157,38]],'#faf0cf','#937a51',1.4);
    text('ようこそ ピヨ',0,4,31,teal,display,'center');ctx.restore();
  }
  function classroom(s,role,pose=2){
    const wide=[28,39,50].includes(s);
    backdrop(s===50?'dusk':'meadow',frame.p,frame.t,s);
    if(wide){
      actor(role,210,572,264,pose);
      diagram(s,397,41,803,491);
    }else if([16,34,41].includes(s)){
      const partner=s===34?'chick':'bear';
      groundActor(partner,133,513,2);
      groundActor(role,346,580,2);
      diagram(s,487,40,701,478);
    }else{
      if(s>=18&&s<=20)groundActor(role,263,574,pose);
      else actor(role,263,574,role==='chick'?253:305,pose);
      diagram(s,487,40,701,478);
    }
  }
  function closeup(role,pose,opt={}){
    const x=opt.x||626, floor=opt.floor||587, h=opt.h||369;
    actor(role,x,floor,h,pose,opt);
  }
  function markText(txt,x,y,angle=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.font='33px '+serif;const w=ctx.measureText(txt).width+42;
    box(-w/2,-24,w,49,14,cream,'#917c51',1.5);
    text(txt,0,1,33,ink,serif,'center');ctx.restore();
  }
  function dartLine(x0,y0,x1,y1,u){
    ctx.save();ctx.setLineDash([15,13]);ctx.lineDashOffset=-u*85;
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo((x0+x1)/2,Math.min(y0,y1)-98,x1,y1);
    ctx.lineWidth=2.3;ctx.strokeStyle='rgba(255,248,211,.85)';ctx.stroke();ctx.restore();
  }
  function storyScene(){
    const {shot:s,t,p}=frame;
    if(s===8||s===51){titleCard(s===51);return;}
    const subjects={15:'chick',16:'chick',18:'frog',19:'rabbit',20:'bear',28:'penguin',34:'penguin',38:'bear',39:'penguin',41:'frog',50:'penguin'};
    if(subjects[s]){classroom(s,subjects[s],s===38?1:2);return;}
    if(s===36){
      ctx.fillStyle='#dfdfdf';ctx.fillRect(0,0,W,H);
      ctx.save();ctx.filter='grayscale(1)';
      prop('target',675,349,538,.5);
      ctx.translate(675,349);ctx.rotate(-.18);prop('dart',-87,0,174,.5);ctx.restore();
      return;
    }
    backdrop(s<8?'coast':s>=45?'dusk':'meadow',p,t,s);
    switch(s){
      case 1:{
        const x=lerp(399,718,smooth(p)),y=lerp(417,469,p);
        die(754,127+5*Math.sin(t*1.3),48,.17+t*.14);
        die(1021,207+7*Math.sin(t*1.5),35,-.23-t*.1);
        die(376,172+4*Math.sin(t*1.1),25,-.13+t*.08);
        sailBoat(x,y,lerp(122,196,p),t);break;
      }
      case 2:
        sign(880,345);sailBoat(437+20*phase(0,.45,p),554,335,t);
        die(999,136+Math.sin(t*1.4)*5,48,-.15);break;
      case 3:{
        groundActor('chick',430,578,2);
        const u=phase(0,.20,p);
        actor('blue_bird',lerp(1166,834,u),lerp(75,562,u)-42*Math.sin(u*Math.PI),
          lerp(131,standingHeightAt('blue_bird',562),u),u<.9?5:7,{air:u<.90,angle:(1-u)*-.40});
        if(u<.97)dartLine(1240,40,870,412,u);
        break;
      }
      case 4:
        die(716,130,62,.4+smooth(p/.5)*Math.PI*1.1);weather(t,p);
        groundActor('chick',448,583,1,{angle:-.035});groundActor('blue_bird',984,557,7);break;
      case 5:
        groundActor('blue_bird',966,464,7);
        groundActor('chick',564,587,2,{angle:.04+Math.sin(t*1.2)*.065});break;
      case 6:{
        groundActor('chick',881,568,7);
        const a=phase(0,.26,p);
        slidingPenguin(lerp(8,495,a),575,phase(.18,.36,p),-.23);
        break;
      }
      case 7:
        closeup('chick',7,{h:315,x:698,angle:-.065});
        break;
      case 9:
        linen();banner(t);groundActor('rabbit',411,531,2);groundActor('chick',855,543,7);
        prop('pancake',645,538,170);break;
      case 10: case 11: case 12:{
        const role={10:'frog',11:'rabbit',12:'bear'}[s];
        const desc={10:'池のふちが好き',11:'きちょうめん',12:'なんでも大きく考える'}[s];
        nameplate(role,desc,117,221);
        groundActor(role,s===12?789:837,570,s===12&&frame.line?.role!=='bear'?8:7);
        if(s===12)groundActor('chick',1075,570,7,{angle:-.05});
        if(s===11){
          prop('pancake',618,551,112);
          ctx.save();ctx.translate(719,509);ctx.rotate(-.34);box(-75,-8,150,16,1,'#e6c382','#846747');
          for(let j=0;j<15;j++)line([[-68+j*10,-7],[-68+j*10,j%5===0?2:-2]],'#896d50',1);ctx.restore();
        }
        break;
      }
      case 13:
        groundActor('rabbit',387,571,2,{angle:-.035});
        actor('blue_bird',815+120*Math.sin(t*.68),230+Math.cos(t*.87)*32,168,Math.cos(t*.68)>0?3:5,{air:true,angle:Math.sin(t*.83)*.09});break;
      case 14:
        linen();groundActor('penguin',967,484,9);groundActor('chick',668,577,7,{angle:-.04});
        groundActor('rabbit',379,584,2);break;
      case 17:
        groundActor('chick',843,548,7);groundActor('penguin',410,587,2);break;
      case 21: case 22: case 42:{
        linen();
        const trio=['frog','rabbit','bear'];
        const spaced=[385,643,902];
        trio.forEach((r,i)=>{
          const shift=s===21?Math.sin(phase(0,.38,p)*Math.PI/2)*(1-i)*36:0;
          const focus=s===22 && frame.line?.role===r;
          const lean=s===21?(1-i)*.07:focus?Math.sin(t*3)*.032:0;
          groundActor(r,spaced[i]+shift,566,s===42&&p>.65?8:[2,1,7][i],{angle:lean});
          if(s===21)markText(['1 / 3','1 / 2','1 / 4'][i],spaced[i]+shift,236+Math.sin(t*2+i)*5,(i-1)*.055);
        });break;
      }
      case 23:
        closeup('chick',1,{x:640,h:263,angle:Math.sin(t*2.8)*.045});
        for(const [txt,x,y,ph] of [['1 / 3',418,233,0],['1 / 2',644,164,1],['1 / 4',870,232,2]])markText(txt,x+8*Math.sin(t*1.25+ph),y+5*Math.cos(t*1.3+ph),(ph-1)*.095);
        break;
      case 24:
        linen();
        groundActor('frog',818,481,5);groundActor('bear',1004,484,4);groundActor('rabbit',208,485,6);
        groundActor('chick',562,577,7,{angle:-.11});prop('pancake',744,550,158,.99);break;
      case 25:{
        linen();groundActor('chick',848,552,7);
        const u=phase(0,.26,p);
        slidingPenguin(lerp(-22,464,u),569,phase(.17,.34,p));
        prop('pancake',678,557,152);break;
      }
      case 26:
        groundActor('chick',451,562,2,{angle:lerp(.085,-.025,phase(.25,.60,p))});groundActor('penguin',798,572,7);break;
      case 27:
        groundActor('chick',920,534,7);groundActor('penguin',572,587,2);break;
      case 29:
        groundActor('penguin',873,453,7);
        groundActor('chick',463,587,2,{angle:.10*Math.sin(Math.PI*phase(.01,.6,p))});
        inkMarks(560,329,1.08,'#b87839');break;
      case 30:{
        if(p>.25 && p<.7){
          ctx.save();ctx.globalAlpha=.72*Math.sin(Math.PI*(p-.25)/.45);
          for(let i=0;i<8;i++)oval(862+i*19,243+Math.sin(i*2)*8,34,32,'#344348');
          text('ヴィタリ集合',929,244,22,cream,serif,'center');ctx.restore();
        }
        closeup('penguin',7,{x:550,h:342,angle:.045});break;
      }
      case 31:
        linen();groundActor('rabbit',397,548,2);groundActor('penguin',870,566,7);prop('pancake',645,551,157);break;
      case 32:
        groundActor('frog',858,556,7,{angle:-.05});groundActor('bear',477,574,8);break;
      case 33:
        prop('target',899,287,265);groundActor('rabbit',109,460,2);groundActor('bear',380,461,2);groundActor('frog',243,463,2);
        groundActor('chick',559+Math.sin(t*12)*1.5,570,2,{angle:Math.sin(t*9)*.014});
        prop('dart',651+Math.sin(t*13)*3,440,76);break;
      case 35:{
        prop('target',921,305,283);
        const u=phase(.12,.98,p);
        groundActor('chick',351,566,u<.1?2:8,{angle:Math.sin(u*Math.PI)*.12});
        dartLine(461,445,921,305,u);
        const dx=lerp(459,921,u),dy=lerp(443,305,u)-98*Math.sin(u*Math.PI);
        ctx.save();ctx.translate(dx,dy);ctx.rotate(-.36+.45*u);prop('dart',-54,0,108);ctx.restore();break;
      }
      case 37:
        closeup('chick',8,{h:312,x:621,floor:573-18*Math.abs(Math.sin(t*5)),angle:.025*Math.sin(t*10)});
        for(let i=0;i<8;i++){
          const a=-Math.PI*.92+i*.38, x=626+Math.cos(a)*277, y=390+Math.sin(a)*185;
          line([[x,y],[x+Math.cos(a)*38,y+Math.sin(a)*29]],'#fff3ce',5);
        }break;
      case 40:
        linen();actor('rabbit',545,557,282,2,{angle:.045});prop('pancake',809,515,218);
        ctx.save();ctx.translate(742,437);ctx.rotate(.64- .28*phase(0,.7,p));
        poly([[0,-7],[79,-4],[88,0],[69,8],[0,8]],'#e4e5d9','#6b7370',1.4);
        box(-50,-8,54,17,6,'#9c7454','#70573d',1.5);ctx.restore();break;
      case 43:
        closeup('chick',8,{x:616,h:284,floor:569-7*Math.abs(Math.sin(t*3))});break;
      case 44:
        linen();actor('rabbit',531,563,283,2);prop('slice',791,502,218);break;
      case 45:
        groundActor('rabbit',451,497,6);groundActor('bear',306,499,4);groundActor('chick',610,543,6);
        groundActor('penguin',861,570,7,{angle:-.033});break;
      case 46:{
        for(const [r,x] of [['rabbit',298],['frog',460],['chick',626],['penguin',801],['bear',983]])groundActor(r,x,565,4);
        actor('blue_bird',1016+9*Math.sin(t),348+6*Math.sin(t*1.3),85,6,{air:true});
        ctx.save();ctx.globalAlpha=phase(0,.13,p);
        box(342,114,596,125,3,'rgba(251,234,194,.91)');
        text('almost surely',640,153,30,'#794f3e','Georgia,serif','center');
        text('ほとんど確実に',640,209,40,'#503e36',serif,'center');ctx.restore();break;
      }
      case 47:{
        const x=lerp(775,951,p)+101*Math.sin(p*tau),y=lerp(382,153,p)+18*Math.cos(p*tau);
        actor('blue_bird',x,y,lerp(195,52,smooth(p)),Math.sin(p*tau)>.7?7:5,{air:true,angle:.095*Math.sin(p*tau)});
        break;
      }
      case 48:
        closeup('penguin',6,{x:619,h:313,angle:-.043,wingLift:Math.sin(Math.PI*phase(.30,.65,p))});
        break;
      case 49:
        groundActor('chick',463,558,2,{angle:.047});groundActor('penguin',779,570,p>.45?7:6);break;
      default: throw new Error('Missing shot '+s);
    }
  }
  function wrapCaption(body,maxWidth){
    const rows=[];
    for(const line of body.split('\n')){
      let current='';
      for(const c of line){
        if(current && ctx.measureText(current+c).width>maxWidth && !'、。！？）」'.includes(c)){
          rows.push(current);current='';
        }
        current+=c;
      }
      if(current)rows.push(current);
    }return rows;
  }
  function caption(cue){
    if(!cue||!cue.text)return;
    const label=cue.speaker||names[cue.role]||'';
    const body=cue.text.replace(/\*\*/g,'').replace(/"([^"]*)"/g,'「$1」').replace(/𝓕/g,'ℱ');
    ctx.font='29px '+sans;
    const labelSize=21;
    const labelW=Math.max(72,Array.from(label).length*labelSize+13);
    const maxWidth=1116-labelW;
    const rows=wrapCaption(body,maxWidth), rowH=38;
    const textW=Math.max(...rows.map(r=>ctx.measureText(r).width));
    const totalW=labelW+textW+81, h=22+rows.length*rowH;
    const x=(W-totalW)/2,y=H-25-h;
    ctx.save();box(x+1,y+3,totalW,h,9,'rgba(54,43,26,.17)');
    box(x,y,totalW,h,9,'rgba(255,248,225,.97)');
    const color=colors[cue.role]||window.episodeScene?.colors?.[cue.role]||'#68726f';
    box(x+14,y+11,4,h-22,2,color);
    text(label,x+31+labelW/2,y+h/2+1,labelSize,ink,sans,'center');
    const tx=x+labelW+48;
    rows.forEach((r,i)=>text(r,tx,y+12+rowH*(i+.5),29,'#283a38',sans));
    ctx.restore();
  }
  const sceneTools={ctx,actor,backdrop,plates,titleCard,die,prop,linen,modelHeight:role=>cast[role][1].height,oval,box,text,poly,line,smooth,clamp,lerp,phase};
  if(asSeriesLibrary){
    // A later episode can share the actual acting and lettering while directing its own shots.
    window.storyOneArt={
      bind(castImage){
        if(texture)return;
        for(const role of Object.keys(names)){
          cast[role]={};
          for(let n=1;n<=(role==='penguin'?16:8);n++)cast[role][n]=castImage(role,n);
        }
        texture=paperTexture();
      },
      setFrame(state){frame=state;},
      actor,caption,dust
    };
    return;
  }
  window.prepareFilm=prepareFilm;
  window.drawFrame = function({shot,t,duration,line=null,mouth=0,mouths=null,lineStarts=[],lines=[],cues=[]}){
    if(!texture)throw new Error('Call prepareFilm() first');
    const role=line?.role||line?.character;
    frame={shot,t,duration,p:clamp(t/Math.max(.01,duration)),line:line?{...line,role}:null,mouth:clamp(mouth||0),mouths,lineStarts,lines,cues};
    ctx.save();ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.globalAlpha=1;ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='medium';ctx.lineJoin='round';ctx.lineCap='round';
    if(window.episodeScene)window.episodeScene.draw(frame,sceneTools);else storyScene();
    caption(frame.line);ctx.restore();
  };
})();
