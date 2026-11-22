/* The red pennant occupies the same square in Kero's game and Ruri's flight. */
(() => {
  'use strict';
  const ink = '#324d53', red = '#bc564d', paper = '#fff0ca', tau = Math.PI*2;
  const clamp = x => Math.max(0,Math.min(1,x));
  const phase = (t,a,b) => { const u=clamp((t-a)/(b-a)); return u*u*(3-2*u); };
  const lerp = (a,b,t) => a+(b-a)*t;
  const paths = {pond:'/story/story3/art/pond.jpg', sky:'/story/story5/art/day-clouds.png',
                 coast:'/production/art/coast.png'};
  for(let i=1;i<=6;i++) paths['wing'+i]='/story/story5/remake-art/ruri-flight-'+i+'.png';
  const images = {};
  window.prepareStoryArt = async load => {
    await Promise.all(Object.entries(paths).map(async ([k,url]) => { images[k]=await load(url); }));
  };
  window.episodeScene = {colors:{elder:'#946b63',chorus:'#88683e'}};
  window.drawFilmCaption = cue => window.storyOneArt.caption(cue);
  function line(c, points, color, width=3, dash=[]) {
    c.save(); c.lineCap='round'; c.lineJoin='round'; c.setLineDash(dash);
    c.beginPath(); c.moveTo(...points[0]);
    for(const point of points.slice(1)) c.lineTo(...point);
    c.lineWidth=width; c.strokeStyle=color; c.stroke(); c.restore();
  }
  function shape(c, pts, fill, edge, width=2) {
    c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);
    c.closePath();c.fillStyle=fill;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  function oval(c,x,y,rx,ry,fill,edge,width=2,rot=0) {
    c.beginPath();c.ellipse(x,y,rx,ry,rot,0,tau);
    if(fill){c.fillStyle=fill;c.fill();}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  function plate(c,name,zoom=1,x=.5,y=.5) {
    const im=images[name], k=Math.max(1280/im.width,720/im.height)*zoom;
    const w=im.width*k,h=im.height*k;c.drawImage(im,(1280-w)*x,(720-h)*y,w,h);
  }
  function pennant(c,x,y,t,k=1,face=1) {
    c.save();c.translate(x,y);c.scale(k*face,k);
    line(c,[[1,1],[-1,-86]],'#665a47',5);
    const flutter=3*Math.sin(3*t);
    shape(c,[[-2,-86],[22,-88+flutter],[56,-79+flutter],[35,-67],[48,-57+flutter],[20,-63],[-2,-63]],red,'#91483e');
    line(c,[[1,-82],[18,-84+flutter]],'#ffe1b0',2);
    c.restore();
  }
  function lily(c,x,y,rx,ry,t,shake=0) {
    c.save();c.translate(x,y+Math.sin(t*1.8)*1.1+shake);c.scale(1,ry/rx);
    c.beginPath();c.moveTo(-rx*.13,0);c.arc(0,0,rx,.58,.39+tau);c.closePath();
    const green=c.createLinearGradient(-rx,-rx,rx,rx);
    green.addColorStop(0,'#bed482');green.addColorStop(.6,'#6eaa69');green.addColorStop(1,'#488679');
    c.fillStyle=green;c.fill();c.lineWidth=3;c.strokeStyle='#4e8270';c.stroke();
    for(const angle of [1.15,1.95,2.62,3.35,4.02,4.85,5.65]) {
      line(c,[[-rx*.13,0],[rx*.4*Math.cos(angle),rx*.37*Math.sin(angle)],[rx*.83*Math.cos(angle),rx*.8*Math.sin(angle)]],'#c5d492',2);
    }c.restore();
  }
  function ripple(c,x,y,t) {
    if(t<0||t>1.0)return;
    c.save();c.globalAlpha=1-t;
    oval(c,x,y,36+112*t,6+21*t,null,'#e1f2d6',3-1.5*t);
    for(let i=0;i<7;i++){const xx=(i-3)*(8+27*t),h=(45+19*(i%3))*Math.sin(Math.PI*t);
      oval(c,x+xx,y-h,2.7*(1-.6*t),4*(1-.5*t),'#d6eff0');}
    c.restore();
  }
  function pond(g,s) {
    const c=g.ctx,t=s.t,b=s.beats;plate(c,'pond',1.09+.022*g.progress,.55,.51);
    const first=phase(t,b[0]-.64,b[0]), second=phase(t,b[1]-.65,b[1]);
    const a=Math.sin(Math.PI*first),d=Math.sin(Math.PI*second);
    const x=465+320*(first-second),y=451-126*(a+d);
    const bob=dt=>dt>=0&&dt<.65?6*Math.sin(Math.PI*dt/.65)*(1-dt/.65):0;
    lily(c,465,451,102,26,t,bob(t-b[1]));lily(c,785,451,101,26,t+.35,bob(t-b[0]));
    pennant(c,390,449+Math.sin(t*1.8),t,.75);
    ripple(c,785,453,t-b[0]);ripple(c,465,453,t-b[1]);
    const fl=t>b[0]+.20&&t<b[1]+.15;
    c.save();c.translate(x,y);c.rotate(.08*(a-d));
    g.sprite('frog',0,0,1.05,fl?7:2,s);c.restore();
    const cheer=phase(t,s.lineStarts[1]-.08,s.lineStarts[1]+.55);
    g.sprite('chick',214+16*cheer,555-18*Math.sin(Math.PI*cheer),1.08,cheer>.96?8:2,s);
  }
  function cloud(c,x,y,k,t) {
    c.save();c.translate(x,y+2*Math.sin(t*.74));c.scale(k,k);
    c.beginPath();c.moveTo(-112,2);c.bezierCurveTo(-131,-16,-97,-26,-78,-23);
    c.bezierCurveTo(-71,-52,-33,-58,-13,-42);c.bezierCurveTo(13,-66,54,-59,66,-34);
    c.bezierCurveTo(102,-35,117,-14,108,-3);c.bezierCurveTo(73,18,-57,21,-105,10);c.closePath();
    const grad=c.createLinearGradient(0,-58,0,21);grad.addColorStop(0,'#ffffec');grad.addColorStop(.66,'#edf0e4');grad.addColorStop(1,'#c4d6e3');
    c.fillStyle=grad;c.fill();c.strokeStyle='#92adbe';c.lineWidth=2;c.stroke();
    c.restore();
  }
  function bird(c,x,y,w,t,face,angle=0,mouth=0) {
    const im=images['wing'+(Math.floor(t*6)%6+1)];
    const wDraw=w*600/505,h=wDraw*620/600;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(face,1);
    c.drawImage(im,-wDraw*.52,-h*.80,wDraw,h);
    if(mouth>.08) {
      c.translate(-wDraw*.52,-h*.80);c.scale(wDraw/600,h/620);
      const drop=18*mouth;
      shape(c,[[464,282],[511,282],[472,289+drop]],'#864439','#332e30',2);
      shape(c,[[464,285],[511,282+drop*.73],[477,293+drop]],'#deb45e','#332e30',2);
    }
    c.restore();
  }
  function turnWorld(g,s,close) {
    const c=g.ctx,t=s.t;
    const pull=close?phase(t,0,2.2):0;plate(c,'sky',1.025+.08*pull,.48,.55);
    c.save();c.translate(640,350);c.scale(1+.20*pull,1+.20*pull);c.translate(-640+133*pull,-350+5*pull);
    const left=479,right=814,lo=475,hi=267;
    cloud(c,right+200,hi-98,.54,t+.6);cloud(c,left,lo,1.07,t);cloud(c,right,lo,1.07,t+.6);
    cloud(c,right,hi,1.00,t+.7);cloud(c,left,hi,1.00,t+.2);
    pennant(c,left,lo-19,t,.72,-1);
    let p=1,q=1,r=1;
    if(!close){[p,q,r]=s.beats.map((b,i)=>phase(t,b-.04,b+(i===2?.64:.58)));}
    const x=left+(right-left)*(p-r),y=lo-25-(lo-hi)*q;
    const trail=[[left,lo-22],[left+(right-left)*p,lo-22]];
    if(q>0)trail.push([right,lo-22-(lo-hi)*q]);
    if(r>0)trail.push([right-(right-left)*r,hi-22]);
    line(c,trail,'rgba(255,248,212,.86)',4,[5,8]);
    if(close) {
      const show=phase(t,.63,1.4),end=lerp(hi+3,lo-20,show);
      line(c,[[left,hi+3],[left,end]],'#b9564e',3,[5,6]);
      if(show>.04){oval(c,left,end,8,4,'#f5ce82','#916553');}
      if(t>1.85){line(c,[[left+77,hi+7],[left+90,hi+7],[left+90,lo-19],[left+77,lo-19]],'#526881',3);
        g.box(left+102,(lo+hi)/2-27,135,41,16,'#fff1d5e8');
        g.text('雲ひとつ分',left+169,(lo+hi)/2-6,22,ink,'center');}
    }
    bird(c,x,y-4*Math.sin(t*4),127,t,close||r>.03?-1:1,
         close?-.08:.12*(p-r)*Math.sin(Math.PI*q),s.mouths.blue_bird||0);
    c.restore();
    if(!close&&t<2.64){
      g.box(48,44,171,43,11,'#203d52dd');g.text('ピヨの想像',133,65,23,'#fff3d9','center');
    }
  }
  function notebook(g,s) {
    const c=g.ctx,t=s.t;plate(c,'coast',1.045,.44,.50);
    g.sprite('penguin',192,558,1.06,2,s);
    const open=phase(t,.04,.58);
    c.save();c.translate(772,320+26*(1-open));c.rotate(-.022*(1-open));c.scale(.84+.16*open,.92+.08*open);
    g.box(-379,-205,755,416,12,'#6d6658');g.box(-383,-214,760,415,12,'#ac7953','#78563b');
    g.box(-375,-207,742,399,9,'#fff0d0');line(c,[[0,-202],[0,187]],'#bba982',3);
    g.text('サイコロの六方向は同じ確率',-186,-159,23,ink,'center');
    g.text('いつか出発点に戻る確率',181,-112,26,ink,'center');
    const lit=Math.round(34*phase(t,.86,3.97));
    for(let row=0;row<10;row++) for(let col=0;col<10;col++) {
      const x=-308+col*27,y=-111+row*26,hot=row*10+col<lit;
      oval(c,x,y,8.4,8.4,hot?'#bb594e':'#f6e7cd',hot?'#9a5144':'#c3b69b',1.4);
      if(hot)oval(c,x-2,y-2,2.6,2.1,'#f1ac83');
    }
    c.save();c.globalAlpha=phase(t,3.50,3.99);
    g.text('約34％',183,-7,67,'#9d473c','center');
    g.text('100回の旅なら',183,80,25,ink,'center');g.text('平均で約34回',183,119,27,ink,'center');c.restore();
    c.restore();
  }
  function glider(c,x,y,k,tilt,fold=1) {
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(k,k);
    const tail=-83,spread=13+29*fold;
    shape(c,[[tail,-spread],[79,-8],[-32,13]],'#fff3d9','#795e4e');
    shape(c,[[79,-8],[tail,spread*.57],[-36,4]],'#e8c69d','#806956');
    shape(c,[[79,-8],[-40,7],[-61,37*fold]],'#f4dfb9','#806956');
    line(c,[[tail+10,-spread+7],[42,-9]],'#cb735b',3);
    c.restore();
  }
  function waiting(g,s) {
    const c=g.ctx,t=s.t;g.line(314,518,314,285,'#765f48',14);g.line(251,335,391,321,'#7b6349',12);
    g.line(331,329,359,299,'#7b6349',6);g.sprite('chick',465,549,1.16,t>1.49?3:7,s);
    g.sprite('bear',832,551,1.18,7,s);glider(c,787,478,lerp(.46,.75,phase(t,.4,2.69)),-.32+.28*phase(t,.5,2.9),phase(t,.34,2.58));
  }
  function launch(g,s) {
    const c=g.ctx,t=s.t,release=s.beats[0],run=phase(t,.18,release),flight=phase(t,release,s.duration-.07);
    const x=326+330*run,y=553-9*Math.abs(Math.sin(t*7))*Math.sin(Math.PI*run);
    g.sprite('chick',173+118*run,562-7*Math.abs(Math.sin(t*8))*Math.sin(Math.PI*run),.98,2,s);
    g.sprite('bear',x,y,1.19,t>=release-.16?8:2,s);
    const xx=x+69+733*flight,yy=y-96-315*flight-40*Math.sin(Math.PI*flight);
    glider(c,xx,yy,.74-.15*flight,-.18-.22*Math.sin(Math.PI*flight));
    if(flight>0&&flight<.9)line(c,[[xx-157,yy+34],[xx-102,yy+21]],'#fff1c9',3);
  }
  function encounter(g,s) {
    const c=g.ctx,t=s.t,landing=s.duration-2.10;
    if(t<landing) {
      plate(c,'sky',1.06+.035*phase(t,0,landing),.55,.5);
      cloud(c,300,499,.91,t);cloud(c,906,245,.72,t+.55);
      const pass=phase(t,-.4,3.46),retreat=phase(t,3.46,landing);
      const gx=lerp(236,1059,pass)+170*retreat,gy=399-68*Math.sin(Math.PI*pass)+67*retreat;
      glider(c,gx,gy,.77-.30*retreat,-.12+.26*pass+.13*retreat);
      const bx=lerp(1066,248,pass)-143*retreat,by=220-13*Math.sin(3*t);
      bird(c,bx,by,128-23*retreat,t,-1,-.05);
      if(t>1.28&&t<2.35){
        const a=Math.sin(Math.PI*(t-1.28)/1.07);c.save();c.globalAlpha=a*.85;
        line(c,[[647,234],[647,307]],'#fff2c6',3,[4,7]);c.restore();
      }
      cloud(c,1114-59*retreat,344,.76,t+1);
    } else {
      const f=phase(t,landing,s.duration-.64);plate(c,'coast',1.04,.4,.48);
      g.sprite('chick',419,550,1.13,2,s);g.sprite('penguin',817,549,1.12,7,s);
      glider(c,lerp(1060,616,1-(1-f)**2),lerp(166,537,f*f)-33*Math.sin(Math.PI*f),.72-.17*f,
             Math.PI-.44-.50*Math.sin(Math.PI*f));
      ripple(c,614,540,t-(s.duration-.64));
    }
  }
  const oldArt=window.drawStoryArt, oldCast=window.stageStoryCast;
  const edits={pondJump:pond,cloudTurns:(g,s)=>turnWorld(g,s,false),aboveHome:(g,s)=>turnWorld(g,s,true),
               returnStamps:notebook,waiting,launchGlider:launch,missInClouds:encounter};
  window.drawStoryArt=(g,shot,s)=>{
    if(edits[shot.effect]){edits[shot.effect](g,s);return;}
    if(shot.effect==='previewVoices'){
      oldArt(g,{...shot,effect:'icePreview'},s);
      const calls=s.lineStarts,title=s.t>=calls[1]-.22,chick=s.t>=calls[2]-.1;
      g.sprite('bear',925,555,1.09,title?7:8,s);
      g.sprite('chick',1098,552,1.09,chick?2:7,s);
      g.sprite('penguin',718,559,1.09,title?2:7,s);
      if(title){
        g.box(221,110,838,100,8,'#fff0d8ed','#b98b65');
        g.text('ほとんど確実に、ともだち',640,160,48,ink,'center');
      }
    } else oldArt(g,shot,s);
  };
  window.stageStoryCast=(shot,s)=>edits[shot.effect]||shot.effect==='previewVoices'?[]:oldCast(shot,s);
})();
