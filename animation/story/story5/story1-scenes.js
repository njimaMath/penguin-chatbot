/* Episode five on the original island paper stage. All coordinates are in 1280 × 720. */
(() => {
  'use strict';
  const tau = 2*Math.PI, cream='#fff1d0', ink='#34504a', rose='#a94f49';
  const textures = {};
  const ground = (g,s,kind='meadow') => g.backdrop(kind,s.p,s.t,s.shot);
  const at = (s,i,fallback) => s.lineStarts[i] ?? fallback;
  function paint(g,s,key) {
    const im=textures[key], c=g.ctx;
    const factor=1.025+(s.shot%4)*.012+.025*s.p;
    const scale=Math.max(1280/im.width,720/im.height)*factor;
    const w=im.width*scale,h=im.height*scale;
    c.drawImage(im,(1280-w)*(.42+.16*Math.sin(s.p*Math.PI)),(720-h)*.47,w,h);
  }
  function thread(g,from,a,b,to,color=rose,width=4) {
    const c=g.ctx;c.beginPath();c.moveTo(...from);c.bezierCurveTo(...a,...b,...to);
    c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke();
  }
  function tag(g,words,x=70,y=61) {
    const c=g.ctx;c.save();c.font='23px "Yu Mincho",serif';
    const w=c.measureText(words).width+35;
    g.box(x+2,y+3,w,43,2,'rgba(65,63,44,.17)');g.box(x,y,w,43,2,cream,'#b79a71',1);
    g.text(words,x+w/2,y+22,23,ink,'"Yu Mincho",serif','center');c.restore();
  }
  function feather(g,x,y,k,angle) {
    const c=g.ctx;c.save();c.translate(x,y);c.rotate(angle);c.scale(k,k);
    c.beginPath();c.moveTo(-24,19);c.bezierCurveTo(-29,-4,-6,-29,34,-36);
    c.bezierCurveTo(28,-9,20,12,4,17);c.lineTo(8,7);c.quadraticCurveTo(-6,22,-24,19);
    c.fillStyle='#4e90ab';c.fill();c.strokeStyle='#315962';c.lineWidth=2;c.stroke();
    thread(g,[-31,26],[-11,7],[12,-10],[30,-32],'#d4e6d2',2);
    c.restore();
  }
  function spool(g,x,y,r) {
    g.oval(x,y+r*.83,r,.16*r,'#7d776340');
    g.oval(x,y,r,r,'#b65b57','#855349',2);
    const c=g.ctx;c.save();c.beginPath();c.arc(x,y,r-.5,0,tau);c.clip();
    for(let j=-4;j<=4;j++){
      const yy=y+r*j*.25;thread(g,[x-r,yy+r*.46],[x-r*.45,yy-r*.65],[x+r*.3,yy-r*.5],[x+r,yy],j%2?'#dd9481':'#934e44',Math.max(1.3,r*.047));
    }c.restore();
  }
  function peg(g,x,y,scale) {
    const c=g.ctx;c.save();c.translate(x,y);c.scale(scale,scale);
    g.poly([[-9,0],[-11,-84],[-2,-99],[10,-88],[8,0]],'#abc8c1','#567e80',2);
    g.line([[-2,-91],[2,-12]],'#ecf2de',3);
    for(let i=0;i<3;i++)g.line([[-12,-55-i*5],[11,-62-i*5]],rose,3);
    c.restore();
  }
  function horn(g,x,y,scale,angle) {
    const c=g.ctx;c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
    g.poly([[0,-4],[37,-12],[95,-32],[95,22],[38,9],[0,4]],'#83a361','#4e6f4e',2);
    g.line([[5,0],[88,-2]],'#b5ca80',2);
    for(let j=1;j<=5;j++)g.line([[13*j,0],[19*j,-4*j]],'#688d55',1.7);
    g.oval(94,-5,7,27,'#537b53','#8da86b',2);c.restore();
  }
  function rings(g,x,y,t,side=1) {
    const c=g.ctx;c.save();c.translate(x,y);c.scale(side,1);
    for(let i=0;i<3;i++){
      const q=(t*.7+i/3)%1;c.globalAlpha=(1-q)*.72;c.strokeStyle=cream;c.lineWidth=3.4-q*2;
      c.beginPath();c.arc(0,0,22+q*105,-.65,.5);c.stroke();
    }c.restore();
  }
  function perch(g,x,y) {
    g.poly([[x-11,y],[x-8,y-180],[x-1,y-189],[x+8,y-178],[x+10,y]],'#927353','#645a40',2);
    thread(g,[x-60,y-147],[x-13,y-140],[x+28,y-152],[x+69,y-159],'#695e43',12);
    g.line([[x+33,y-149],[x+45,y-166]],'#695e43',6);
  }
  function calendar(g,x,y,p) {
    const c=g.ctx;c.save();c.translate(x,y);c.rotate(-.045);
    g.box(-59,-67,118,123,2,'#fff0cd','#a58e60',2);
    g.box(-59,-67,118,26,2,'#a75c48');g.text('ルリの帰り',0,-54,15,cream,'Meiryo','center');
    for(let i=0;i<7;i++){const xx=-38+(i%4)*25,yy=-14+Math.floor(i/4)*35;
      g.text(String(i+1),xx,yy,15,'#70583e','Meiryo','center');
      if(i<6||p>.13)g.line([[xx-8,yy-8],[xx+8,yy+8]],rose,2);
      if(i<6||p>.19)g.line([[xx-8,yy+8],[xx+8,yy-8]],rose,2);
    }c.restore();
  }
  function nightVillage(g,s) {
    for(const [x,y] of [[325,500],[360,511],[389,492],[438,514],[476,494]]){
      g.oval(x,y,9,4,'#f7cd8c50');g.oval(x,y,2.8,2.2,cream);
    }
  }
  function landingDust(g,x,y,q) {
    if(q<=0||q>=1)return;
    for(let i=0;i<10;i++) {
      const sign=i%2?1:-1;g.oval(x+sign*q*(22+i*12),y-9*(1+i%4)*Math.sin(q*Math.PI),4*(1-q),2*(1-q),cream);
    }
  }
  function flag(g,x,y,t) {
    g.line([[x,y],[x,y-53]],cream,3);
    g.poly([[x,y-53],[x+31,y-48+2*Math.sin(t*2)],[x+24,y-35],[x,y-39]],cream,'#728877',1);
  }
  function drum(g,x,y,t) {
    g.box(x-46,y-8,92,65,5,'#a76449','#76563a',2);
    g.oval(x,y+52,45,9,'#ac7351');g.oval(x,y-8,46,12,'#efcc89','#8d704d',2);
    g.line([[x-42,y+4],[x-29,y+44],[x-14,y+4],[x,y+45],[x+15,y+4],[x+29,y+44],[x+42,y+4]],cream,2.5);
    for(const d of [-1,1]){const h=24+21*Math.sin(t*9+d);g.line([[x+54*d,y-34],[x+20*d,y-h]],'#7d5a3f',5);g.oval(x+20*d,y-h,6,5,'#a37e54');}
  }
  function marks(g,x,y,scale=1) {
    for(let i=0;i<3;i++){const a=-2.4+i*.47;g.line([[x+16*scale*Math.cos(a),y+16*scale*Math.sin(a)],[x+(34-i*2)*scale*Math.cos(a),y+(34-i*2)*scale*Math.sin(a)]],cream,3.5*scale);}
  }
  function book(g,s) {
    ground(g,s,'meadow');const c=g.ctx;c.save();c.translate(643,310);c.rotate(-.023+.008*s.p);
    g.poly([[-481,-179],[-34,-165],[0,-153],[34,-165],[480,-179],[477,193],[35,201],[0,214],[-35,201],[-482,188]],'#ac7952','#775b41',3);
    g.poly([[-472,-185],[-34,-173],[0,-156],[0,201],[-37,186],[-473,177]],'#f3dfaf','#af9971',2);
    g.poly([[0,-156],[34,-173],[470,-184],[471,176],[38,186],[0,201]],'#fff0ca','#af9971',2);
    thread(g,[0,-150],[-6,-85],[8,104],[0,196],'#b69a70',2.5);
    g.text('“A drunk man will find',-235,-46,28,ink,'Georgia,serif','center');
    g.text('his way home,',-234,6,37,ink,'Georgia,serif','center');
    g.text('but a drunk bird may',235,-46,28,ink,'Georgia,serif','center');
    g.text('get lost forever.”',235,6,37,ink,'Georgia,serif','center');
    g.text('角谷静夫のことばとして伝わる',-231,114,18,'#786749','"Yu Mincho",serif','center');
    feather(g,304,101,.9,.27);c.restore();
  }
  function compass(g,x,y,dx,dy) {
    const c=g.ctx;c.save();c.translate(x,y);
    g.oval(1,3,71,71,'#77746137');g.oval(0,0,68,68,'#fbf0cc','#8b957b',2);
    g.line([[-45,0],[45,0]],'#aaa98b',1.5);g.line([[0,-43],[0,43]],'#aaa98b',1.5);
    const l=Math.hypot(dx,dy),m=Math.min(7,43/(l||1)),ex=dx*m,ey=dy*m;
    if(l<.01){g.oval(0,0,13,13,'#ecca78');g.oval(0,0,5,5,rose);}
    else {const a=Math.atan2(ey,ex);g.line([[0,0],[ex,ey]],'#3f7163',3);g.poly([[ex,ey],[ex-9*Math.cos(a-.47),ey-9*Math.sin(a-.47)],[ex-9*Math.cos(a+.47),ey-9*Math.sin(a+.47)]],'#3f7163');}
    g.box(-52,-107,104,29,2,cream,'#aaa286',1);
    g.text('二人の差',0,-92,19,ink,'"Yu Mincho",serif','center');c.restore();
  }
  function tracks(g,s,a) {
    paint(g,s,'ice');const path=window.remakeWalk, last=path.length-2, f=Math.min(1,s.p*1.04)*last;
    const i=Math.floor(f),j=Math.min(last,i+1),u=g.smooth(f-i);
    const seq=path.flat(), xs=seq.map(v=>v[0]),ys=seq.map(v=>v[1]);
    const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
    const unit=Math.min(76,645/(xmax-xmin),240/(ymax-ymin));
    const project=([x,y])=>[606+(x-(xmax+xmin)/2)*unit,380+(y-(ymax+ymin)/2)*unit*.81];
    const c=g.ctx,dark=g.phase(.11,.24,s.p)*(1-g.phase(.44,.59,s.p));
    if(dark>0){c.fillStyle='rgba(29,58,82,'+dark*.57+')';c.fillRect(0,0,1280,720);g.oval(1087,112,14,14,'rgba(246,224,171,'+dark+')');}
    const bodies=[];
    for(let k=0;k<2;k++){
      const before=path[i][k],after=path[j][k],point=before.map((v,n)=>g.lerp(v,after[n],u));
      const pos=project(point);c.save();c.setLineDash([6,7]);g.line([...path.slice(0,i+1).map(v=>project(v[k])),pos],k?'#5384a0':'#b15e59',3.4);c.restore();
      bodies.push({role:k?'blue_bird':'penguin',pos,point,face:after[0]>=before[0],k});
    }
    const dx=bodies[1].pos[0]-bodies[0].pos[0],dy=bodies[1].pos[1]-bodies[0].pos[1];
    const gap=Math.max(1,Math.hypot(dx,dy)),push=Math.max(0,(119-gap)*.5);
    for(const b of bodies){
      const sign=b.k?1:-1,bx=b.pos[0]+sign*push*dx/gap,by=b.pos[1]+sign*push*dy/gap;
      b.sprite=[bx,by-10];const color=b.k?'#34748e':'#a84b43';
      g.line([b.pos,[bx,by-8]],cream,4.5);g.line([b.pos,[bx,by-8]],color,2);
      g.oval(...b.pos,5,4,color,cream,1);
    }
    for(const b of [...bodies].sort((n,m)=>n.sprite[1]-m.sprite[1])){
      a.actor(b.role,...b.sprite,b.k?.68:.49,b.k?(b.face?2:7):13,{flip:!b.k&&b.face,walk:b.k?.45:0});
    }
    const d=bodies[1].point.map((v,n)=>v-bodies[0].point[n]);compass(g,1102,407,...d);
    spool(g,146,525,40-s.p*31);tag(g,['昼','夜','雪','晴れ'][Math.min(3,Math.floor(s.p*4))]);
    if(s.p>.48&&s.p<.76){for(let i=0;i<46;i++){const x=(i*239+s.t*32)%1310-15,y=(i*87+s.t*(34+i%11))%655;g.oval(x,y,2.5,2,'#f5f3dfad');}}
  }
  function memoir(g,s,a) {
    const c=g.ctx, n=s.shot; c.save();c.filter='sepia(.70) saturate(.70)';
    paint(g,s,n<24?'sky':'ice');
    if(n===22||n===23) {
      const x=n===22?g.lerp(368,839,g.smooth(s.p)):g.lerp(850,415,g.smooth(s.p));
      const y=n===22?361-46*Math.sin(s.p*Math.PI):370+49*Math.sin(s.p*4);
      a.portrait('penguin',x,y,195+(n===22?24:0)*s.p,16,{air:true,propeller:true,angle:(n===22?-.04:.04)+.035*Math.sin(s.t)});
      if(n===23)for(let i=0;i<4;i++){const x=((s.t*17+i*341)%1510)-100;g.oval(x,420+i%2*55,108+i*14,17,'#fff3d239');}
    } else if(n===24) {
      const f=g.phase(.02,.49,s.p),impact=g.phase(.49,.69,s.p),x=439+238*f,y=140+398*f*f-18*Math.sin(impact*Math.PI);
      a.actor('penguin',x,y,1.15,f<.93?2:13,{air:f<1,angle:.10+.47*Math.sin(f*Math.PI)});
      const e=g.phase(.47,.80,s.p);g.line([[x+19+119*e,y-82+66*e],[x+56+132*e,y-89+72*e]],'#8c7052',6);
      landingDust(g,x,y,impact);
    } else {
      const u=g.phase(.08,.9,s.p),x=413+411*u;
      for(let i=0;i<8;i++){const xx=414+i*51;if(xx<x-38)g.oval(xx,539+(i%2)*6,7,3,'#9b9781');}
      a.actor('penguin',x,540,1.22,2,{walk:.9,angle:.016});
      g.line([[340,537],[375,528],[389,532]],'#896f50',5);g.line([[368,531],[363,543]],'#896f50',5);
    }
    c.restore();tag(g,n===24?'帰還確率　0.34':'ピーの記憶');
  }
  function titles(g,s,a) {
    const next=s.shot===52;
    const card=next?{number:6,first:'ほとんど確実に、',second:'ともだち',firstSize:67,secondSize:88,plate:'dusk'}:
                      {number:5,first:'青い鳥は、',second:'かえれない',firstSize:86,secondSize:86,plate:'coast'};
    card.illustrate=()=> {
      if(next) {
        const im=textures.ice;
        if(im)g.ctx.drawImage(im,609,42,987,646);
        const sink=g.phase(.15,.65,s.p);
        g.line([[697,508],[792,489],[822,508],[943,497],[1004,526],[1124,501],[1250,526]],'#739a99',3);
        g.poly([[937,497],[989,486],[1048,492],[1020,503+11*sink],[975,507+11*sink]],'#95b8ae','#63898b',2);
        a.ground('bear',964,535,2.20,s.p>.58?8:2);a.ground('chick',1133,546,2.08,7);
      } else {
        a.flight(990+50*Math.sin(s.p*2),396+22*Math.cos(s.p*2),183,1,{angle:-.08});
        a.die(841,197+6*Math.sin(s.t),51,.22+.12*s.t);feather(g,1105,494,1,-.44+s.p*.20);
      }
    };g.titleCard(next,card);
  }
  function draw(s,g) {
    const c=g.ctx,a=window.story5PaperActors(g,s),n=s.shot,t=s.t,p=s.p;
    const u=(start,end)=>g.phase(start,end,p),raise=(x,y)=>marks(g,x,y,1.03);
    if(n===5||n===52){titles(g,s,a);return;}
    if(n>=22&&n<=25){memoir(g,s,a);return;}
    if(n===16){book(g,s);return;}
    if(n===39){tracks(g,s,a);return;}
    if([1,2,3,4,32,33,35].includes(n))paint(g,s,n<=2?'night':'sky');
    else if(n>=36&&n<=45&&n!==40)paint(g,s,'ice');
    else ground(g,s,n>=46?'dusk':[8,19,21,26,31,34].includes(n)?'coast':'meadow');
    switch(n) {
      case 1:{
        const path=[[368,408],[511,433],[373,433],[373,269],[540,269],[540,405]],step=['前','左','上','右','下'];
        const f=Math.min(4.99999,p*5),i=Math.floor(f),q=g.smooth(f-i),v=path[i],w=path[i+1];
        const x=g.lerp(v[0],w[0],q),y=g.lerp(v[1],w[1],q);
        flag(g,...path[0],t);c.save();c.setLineDash([7,9]);g.line([...path.slice(0,i+1),[x,y]],'#f9efc4',2);c.restore();
        a.flight(x,y-13*Math.sin(q*Math.PI),124,i===1?-1:1);
        a.die(853,347-51*Math.sin(q*Math.PI),63,.18+q*1.9);tag(g,step[i],817,415);tag(g,'四日目の夜');break;
      }
      case 2:{
        const end=s.lines[0].end,flight=g.phase(end-.18,end+1.18,t),fall=g.phase(end+.02,s.duration-.12,t);
        nightVillage(g,s);a.flight(575+72*g.phase(0,end,t)+145*flight,386+7*Math.sin(t)-453*flight,172,1,{angle:-.08});
        if(t>end+.02)feather(g,644+93*Math.sin(fall*6.3)-53*fall,253+331*fall,.83,-.45+fall*3.9);
        if(flight<.8){a.die(898,344,52,.25+.15*t);tag(g,'上',872,399);}break;
      }
      case 3:{const k=u(0,.33);a.flight(913-173*k,370+8*Math.sin(t),145,-1);tag(g,'七日目');break;}
      case 4:{
        a.portrait('blue_bird',670,526,292,7,{angle:.07+.018*Math.sin(t)});
        a.die(586,444+2*Math.sin(t),48,-.16);break;
      }
      case 6:{
        perch(g,350,547);calendar(g,346,430,p);tag(g,'七日目');
        a.ground('chick',539,578,1.9,7,{angle:-.032});a.ground('rabbit',868,567,1.95,7);break;
      }
      case 7:{
        const ch=t>=at(s,1,3);a.ground('frog',419,563,2.05,2,{angle:ch?0:-.018});
        a.ground('chick',862,575-(ch?5*Math.max(0,Math.sin(t*5)):0),2.05,7,{angle:ch?.047*Math.sin(t*2):.04});break;
      }
      case 8:{
        a.ground('penguin',830,557,1.72,4,{feather:true});break;
      }
      case 15:{
        const reply=t>=at(s,1,2.7);
        a.ground('rabbit',293,520,1.77,2);a.ground('chick',476,542,1.77,2);
        a.ground('bear',670,568,1.77,2,{angle:reply?.015:-.055});a.ground('penguin',965,566,1.77,7);break;
      }
      case 17:{
        const f=g.phase(0,.9,t);a.ground('penguin',871,560,1.99,7);
        a.ground('chick',340+187*f,574-7*Math.sin(f*Math.PI),1.99,2,{walk:1-f,angle:-.055});break;
      }
      case 19:{
        a.ground('penguin',364,543,1.85,2);const f=g.phase(.06,.83,t);
        a.ground('bear',816,570-17*Math.sin(f*Math.PI),1.85,f>.42?8:2,{angle:-.045*Math.sin(f*Math.PI)});
        if(p>.14&&p<.65)raise(899,333);break;
      }
      case 21:{
        const reply=t>=at(s,1,3.7);
        a.ground('chick',444,571,2.02,2,{angle:-.04});a.ground('penguin',864,559,2.02,reply?7:4,{angle:reply?.019:0});break;
      }
      case 26:{a.ground('chick',364,515,2,2);a.ground('penguin',828,577,2,p<.12?4:7);break;}
      case 28:{a.ground('rabbit',409,580,1.89,2,{angle:.035});a.ground('penguin',874,551,1.89,7);break;}
      case 31:{
        a.ground('frog',315,549,1.87,8,{angle:.04*Math.sin(t*5)});
        a.ground('bear',648,554,1.87,8,{angle:.035*Math.sin(t*6)});drum(g,653,522,t);
        a.ground('chick',961,566,1.87,2);horn(g,985,465,.71,-.32);
        if(t<at(s,1,1.5))rings(g,385,433,t);else rings(g,1045,441,t);break;
      }
      case 32:{
        const answer=t>=at(s,1,2);a.flight(812-66*u(0,.59),422+7*Math.sin(t*.8),175,-1,{angle:answer?.085:0});
        if(!answer){rings(g,203,329,t);rings(g,1102,374,t+.5,-1);}break;
      }
      case 33:{
        a.portrait('blue_bird',736,532,275,7,{angle:.04*Math.cos(p*Math.PI)});a.die(652,441,54,-.22);break;
      }
      case 34:{
        a.ground('chick',386,549,1.78,2);a.ground('penguin',800,570,1.78,7);
        horn(g,746,407,.88,Math.PI+.42);rings(g,669,378,t,-1);break;
      }
      case 35:{
        const drop=u(.06,.56),dive=u(.30,1);
        a.flight(659+136*dive,330+483*dive,166-38*dive,1,{angle:.06+dive*.48});
        a.die(739+50*drop,284+578*drop*drop,51-drop*21,.28+drop*4.9);break;
      }
      case 36:{
        const land=g.phase(0,Math.min(2.3,s.duration*.62),t),x=544+148*land,y=178+354*land;
        if(land<1)a.flight(x,y,146,1,{angle:.17*(1-land)});
        else a.portrait('blue_bird',x,y,146,2);
        landingDust(g,x,532,g.phase(2.25,3.05,t));break;
      }
      case 37:{
        const approach=g.phase(.10,1.20,t),release=g.phase(4.0,at(s,1,6.4)-.10,t);
        const reach=approach*(1-release),knot=g.phase(1.3,3.55,t);
        const actorX=516+164*reach, close=t>1.25&&t<3.85;
        c.save();if(close){c.translate(665,434);c.scale(2.55,2.55);c.translate(-750,-514);}
        a.ground('penguin',808,557,1.84,7);
        a.ground('rabbit',actorX,555,1.84,2,{angle:.31*reach,walk:.5*(1-approach)});
        [[261,498,38],[213,531,38],[268,544,36]].forEach(v=>spool(g,...v));
        const pawX=actorX+70+27*reach,pawY=526+14*reach+2*Math.sin(t*4)*reach;
        if(reach>.06){
          c.beginPath();c.moveTo(pawX-43,pawY-38);c.bezierCurveTo(pawX-29,pawY-35,pawX-20,pawY-13,pawX-7,pawY-10);
          c.bezierCurveTo(pawX+6,pawY-12,pawX+11,pawY+6,pawX-6,pawY+5);
          c.quadraticCurveTo(pawX-25,pawY+4,pawX-47,pawY-22);c.fillStyle='#f4c7d3';c.strokeStyle='#221e1d';
          c.lineWidth=3.1;c.fill();c.stroke();
        }
        const endX=g.lerp(pawX,782,knot),endY=g.lerp(pawY,549,knot);
        thread(g,[268,544],[480,580],[666,557],[endX,endY]);
        if(knot>0){
          g.oval(783,548,15*knot,4.8,null,rose,3,-.14);
          thread(g,[783,548],[783-25*knot,548-28*knot],[783-26*knot,548-14*knot],[783,548],rose,3);
        }
        c.restore();break;
      }
      case 38:{const f=g.smooth(p),x=1059-762*f,y=555-108*f;
        thread(g,[1249,559],[1020,574],[x+130,y+33],[x+36,y-4]);
        a.actor('penguin',x,y,1.57-.60*f,13,{angle:-.035});break;}
      case 40:{
        const f=u(.01,.8);a.ground('chick',810,576,2.25,7,{angle:-.05});
        spool(g,405,532,38-21*f);thread(g,[405,543],[527,581],[878,560],[1252,555]);break;
      }
      case 41:{
        const k=u(.29,.74);a.ground('penguin',777+31*k,566,1.85,7,{angle:.067*(1-k)});
        peg(g,535,552,1);thread(g,[16,565],[247,550],[401,551],[535,490]);
        thread(g,[535,490],[583,503],[g.lerp(683,540,k),g.lerp(580,454,k)],[g.lerp(754,535,k),g.lerp(559,486,k)]);
        break;}
      case 42:{
        const f=g.smooth(p),x=828-565*f,y=558-151*f;
        peg(g,962,545,.88);thread(g,[1280,554],[1148,545],[1095,555],[962,486]);
        a.actor('penguin',x,y,1.51-.96*f,13,{angle:-.066});break;}
      case 43:{
        const hit=Math.min(.43,Math.max(.22,at(s,0,.46)-.06)),q=g.phase(0,hit,t);
        const recoil=Math.sin(g.clamp((t-hit)/.55)*Math.PI);
        const rise=g.phase(hit+.37,hit+.78,t),px=410+166*q-14*recoil,bx=851-160*q+16*recoil;
        a.ground('penguin',px,561-7*Math.sin(rise*Math.PI),1.83,rise<.55?11:2,{angle:-.062*recoil-.045*Math.sin(rise*Math.PI)});
        a.ground('blue_bird',bx,554-8*recoil,1.83,7,{angle:.087*recoil});
        const walk=window.remakeWalk,from=walk.at(-2),dx=from[1][0]-from[0][0],dy=from[1][1]-from[0][1];
        compass(g,1100,409,dx*(1-q),dy*(1-q));
        if(t>hit&&t<hit+.5)marks(g,642,350,1.15);break;}
      case 44:{a.hug(667,562,2.18,1);break;}
      case 45:{
        const f=u(.01,.73);peg(g,1014,528,1.0);thread(g,[1015,467],[1061,510],[1139,545],[1280,559]);
        a.actor('penguin',400+206*f,561,1.66,2,{walk:.62*(1-f),angle:.018});
        a.actor('blue_bird',626+205*f,553,1.66,2,{walk:.74*(1-f)});break;}
      case 46:{
        a.mat(650,555,1040);
        a.ground('bear',878,524,1.68,7);a.ground('frog',665,507,1.68,2);
        a.ground('rabbit',388,560,1.68,2);a.ground('chick',1025,559,1.68,7);
        a.pancake(637,553,170);a.pancake(812,576,69);break;}
      case 47:{
        const f=u(.02,.97);
        const x=800-132*f,y=449+78*f;
        a.actor('penguin',x,y,.61+.50*f,7,{walk:.82});
        a.actor('blue_bird',x-75-15*f,y-2,.61+.50*f,7,{walk:.9});
        thread(g,[x+18,y-4],[x+96,y+10],[1082,487],[1218,483],rose,2.2);
        a.ground('chick',365,599,2.05,3);break;}
      case 48:{
        const f=g.phase(.07,Math.min(at(s,1,2.0),2.8),t),reply=t>=at(s,1,2.2),z=1.66;
        a.ground('penguin',1110-183*f,519,z,reply?8:7);
        a.ground('frog',148+149*f,533,z,reply?8:2);
        a.ground('rabbit',298+107*f,550,z,reply?8:2);
        a.ground('bear',937-130*f,556,z,reply?8:7);
        a.ground('chick',467+74*f,586-7*Math.abs(Math.sin(f*Math.PI*2)),z,reply?8:2);
        a.ground('blue_bird',756-89*f,580-10*Math.sin(f*Math.PI),z,reply?8:7,{walk:1-f});break;}
      case 49:{
        a.ground('blue_bird',447,565,2.05,2,{angle:-.027});
        a.ground('penguin',838,560,2.05,7,{angle:.013*Math.sin(t*.7)});break;}
      case 50:{
        a.mat(642,556,1000);
        a.ground('rabbit',338,517,1.72,2);a.ground('penguin',993,508,1.72,7);
        a.ground('frog',463,512,1.72,8);a.ground('chick',187,573,1.72,8);a.ground('bear',818,567,1.72,7);
        const take=g.phase(.04,.52,t),swallow=g.phase(.64,1.25,t),angle=.10*Math.sin(take*Math.PI);
        const mouthX=597,mouthY=449;
        a.ground('blue_bird',556,560,1.72,2,{angle});
        a.pancake(646,562,144);
        const biteX=g.lerp(634,mouthX,take),biteY=g.lerp(549,mouthY,take)-6*Math.sin(take*Math.PI),k=1-swallow;
        if(k>.03)g.poly([[biteX-8*k,biteY],[biteX+20*k,biteY-6*k],[biteX+22*k,biteY+5*k],[biteX+4*k,biteY+9*k]],'#edb15a','#94623d',1.6);
        if(swallow>0&&swallow<1){
          for(let i=0;i<4;i++)g.oval(mouthX+(i-1)*13*swallow,mouthY+3+49*swallow*swallow+(i%2)*5,2.5*(1-swallow),2*(1-swallow),'#d29950');
        }break;}
      default:throw new Error('This shot belongs to the preserved chalkboard edit: '+n);
    }
  }
  window.episodeScene={
    extraPoses:{penguin:[16]},
    colors:{elder:'#837588'},
    async prepare(load){
      await Promise.all(['sky','night','ice'].map(async key=>{
        textures[key]=await load('/story/story5/series-art/'+key+'.png');
      }));
    },
    draw
  };
})();
