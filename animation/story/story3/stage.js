/* Scenic cels and props for the third episode. All motion is tied to film time. */
(() => {
  'use strict';
  const root = new URL('.', document.currentScript.src);
  const paintings = {};
  const W = 1280, H = 720, TAU = 2 * Math.PI;
  const cream = '#fff3d3', ink = '#17373d', gold = '#ffd983';
  const serif = '"Yu Mincho","BIZ UDMincho",serif';
  const hand = '"UD Digi Kyokasho N-R",Meiryo,sans-serif';
  const modelHeights = {chick:110, penguin:165, bear:204, rabbit:192, frog:126, blue_bird:135};
  const directions = ['#88bd75','#ef9f52','#ef9f52','#72aacf','#72aacf','#ad96c7','#88bd75','#ad96c7'];
  const walk = [[0,0],[1,0],[1,1],[1,2],[0,2],[-1,2],[-1,1],[0,1],[0,0]];
  let f, g, ctx;

  function label(text,x,y,size,color=cream,font=hand,align='center') {
    g.text(text,x,y,size,color,font,align);
  }

  function tint(color) {
    ctx.fillStyle=color;
    ctx.fillRect(0,0,W,H);
  }

  function glow(x,y,r,color,end='rgba(255,213,130,0)') {
    const light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color); light.addColorStop(1,end);
    g.oval(x,y,r,r,light);
  }

  function plate(name,{zoom=1.025,pan=.5,y=.54,travel=.02}={}) {
    const z=zoom+travel*f.p;
    ctx.drawImage(paintings[name],-(W*z-W)*pan,-(H*z-H)*y,W*z,H*z);
  }

  function sprite(role,x,foot,scale=1,pose=1,state=f,opt={}) {
    const base=role==='frog_mom'?'frog':role;
    const original=f.mouths;
    if(role==='frog_mom') f.mouths={...original,frog:state.mouths?.frog_mom??0};
    const height=modelHeights[base]*scale*(role==='frog_mom'?1.30:1);
    g.actor(base,x,foot,height,pose,opt);
    f.mouths=original;
    if(role==='frog_mom') {
      const ax=x+height*(pose===2?.040:0), ay=foot-height*.11;
      g.poly([[ax-height*.27,ay],[ax-height*.22,ay-height*.30],[ax+height*.20,ay-height*.30],
        [ax+height*.26,ay-height*.02],[ax+height*.05,ay+height*.05]],'#fbecd4','#8e8c65',1.4);
      g.line([[ax-height*.08,ay-height*.285],[ax+height*.105,ay-height*.285]],'#b58d6c',1.9);
      const bx=x+height*.25, by=foot-height*.93;
      g.poly([[bx,by],[bx-height*.16,by-height*.10],[bx-height*.19,by-height*.004],
        [bx,by],[bx+height*.15,by-height*.095],[bx+height*.20,by-height*.012]],'#cb5051','#84383e',1.5);
      g.oval(bx,by,height*.037,height*.035,'#ef7d65','#84383e',1.2);
    }
  }

  function ripple(x,y,r,opacity) {
    ctx.save(); ctx.globalAlpha=opacity;
    g.oval(x,y,r,r*.28,null,'#cdf4df',1.65);
    ctx.restore();
  }

  function pond(options={}) {
    plate('pond',options);
    for(let i=0;i<13;i++) {
      const x=(62+i*131+Math.sin(i+f.t*.8)*10)%W;
      const y=344+i*31%123, a=.12+.26*Math.max(0,Math.sin(i*1.7+f.t*1.2));
      ctx.save(); ctx.globalAlpha=a;
      g.line([[x,y],[x+9+i%6,y-.5]],'#fff6cb',1.6);
      ctx.restore();
    }
  }

  function lotus(x,y,rx,ry,pale=true) {
    const fill=pale?'#9abf87':'#527f6d', rim=pale?'#a3cab3':'#679c97';
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,-.15,.25,TAU-.25);
    ctx.lineTo(x+rx*.16,y+ry*.045); ctx.closePath();
    ctx.fillStyle=fill; ctx.fill(); ctx.strokeStyle=rim; ctx.lineWidth=1.35; ctx.stroke();
    for(const a of [.98,2.14,3.28,4.61,5.36]) {
      g.line([[x+rx*.16,y],[x+Math.cos(a)*rx*.84,y+Math.sin(a)*ry*.82]],pale?'#82ab79':'#50796e',1.2);
    }
  }

  function lantern(x,y,s,power=1) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    if(power>0) glow(0,-30,77*power,`rgba(255,205,112,${power*.70})`);
    g.oval(0,1,32,7,'rgba(17,36,39,.30)');
    g.box(-23,-48,46,44,5,'#914143','#522f3b',2);
    g.box(-15,-40,30,28,3,power>.1?'#ffdd8a':'#617985','#bd785a',1.2);
    g.line([[0,-39],[0,-13]],'#b46352',2);
    g.line([[-14,-24],[14,-24]],'#b46352',2);
    g.poly([[-31,-46],[-16,-57],[-9,-68],[9,-68],[17,-57],[31,-46]],'#d06652','#7b3d42',2);
    g.line([[-19,1],[19,1]],'#603c45',5);
    ctx.restore();
  }

  function fog(strength) {
    for(let i=0;i<7;i++) {
      const x=110+(i*172+i*i*31)%1180+90*Math.sin(f.t*.29+i*1.7);
      const y=130+(i*83)%550+15*Math.sin(f.t*.7+i);
      ctx.save(); ctx.translate(x,y); ctx.scale(2.3,1);
      glow(0,0,154+i%3*20,`rgba(208,232,225,${strength*(.60+i%3*.12)})`,'rgba(208,232,225,0)');
      ctx.restore();
    }
  }

  function footprint(x,y,c,opacity) {
    ctx.save(); ctx.globalAlpha=opacity;
    g.oval(x,y,6,4,c);
    for(let i=-1;i<=1;i++) g.oval(x+i*4,y-5,2,2,c);
    ctx.restore();
  }

  function overhead(steps,showWalker=true) {
    const water=ctx.createLinearGradient(0,0,0,H);
    water.addColorStop(0,'#0b263d'); water.addColorStop(.67,'#214c58'); water.addColorStop(1,'#173542');
    tint(water);
    for(let i=0;i<56;i++) {
      const x=(53+i*71+i*i*29)%W, y=75+(i*83+i*i*11)%605;
      ripple(x,y,12+i%7*6,(.04+i%5*.013)*(1+Math.cos(f.t*2+i)*.5));
    }
    const map=(x,y)=>[640+x*88,358-y*72];
    for(let y=-3;y<=3;y++) for(let x=-3;x<=3;x++) {
      const [cx,cy]=map(x,y);
      lotus(cx,cy,35,25,(x+y)%2===0);
    }
    lantern(656,371,.52,.82);
    const walkTime=Math.min(steps,Math.max(0,(f.t-.67)/(f.shot===1?1.22:.64)));
    const index=Math.floor(walkTime), u=walkTime-index;
    for(let i=1;i<=index;i++) {
      const [x,y]=map(...walk[i]);
      footprint(x-8,y+3,directions[i-1],.75);
      footprint(x+9,y-3,directions[i-1],.66);
    }
    const [x0,y0]=map(...walk[index]), [x1,y1]=map(...walk[Math.min(index+1,steps)]);
    const q=g.smooth(u/.66), lift=Math.sin(q*Math.PI)*32;
    if(showWalker) sprite('frog',g.lerp(x0,x1,q),g.lerp(y0,y1,q)+15-lift,.47,index%3===0?3:1);
    if(f.shot===1&&f.p<.235) roulette(318,257,67,TAU*g.smooth(f.p/.20));
    if(u>.67) ripple(x1,y1+7,32+(u-.67)*73,(1-u)*1.5);
    fog(.18+f.p*.46);
  }

  function roulette(x,y,r,angle) {
    ctx.save(); ctx.translate(x,y);
    g.oval(0,0,r+7,r+7,'#573a36','#f3d29b',3);
    ctx.rotate(angle);
    ['#83aa68','#997ab7','#639dc4','#dd8757'].forEach((color,i)=>{
      const a=i*TAU/4;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,r,a-Math.PI/4,a+Math.PI/4); ctx.closePath();
      ctx.fillStyle=color; ctx.fill(); ctx.strokeStyle='#f9eac1'; ctx.lineWidth=1.6; ctx.stroke();
      ctx.save(); ctx.translate(Math.cos(a)*r*.61,Math.sin(a)*r*.61); ctx.rotate(a);
      arrow(-r*.18,0,r*.19,0,'#fff5d1',3.5); ctx.restore();
    });
    ctx.rotate(-angle);
    g.oval(0,0,8,8,gold,'#735442',1.5);
    g.poly([[-9,-r-16],[10,-r-16],[0,-r+12]],gold,'#803e3e',2);
    ctx.restore();
  }

  function arrow(x,y,ex,ey,color,width=3) {
    const a=Math.atan2(ey-y,ex-x), length=4*width;
    g.line([[x,y],[ex,ey]],color,width);
    g.line([[ex-Math.cos(a-.47)*length,ey-Math.sin(a-.47)*length],[ex,ey],
      [ex-Math.cos(a+.47)*length,ey-Math.sin(a+.47)*length]],color,width);
  }

  function detective(x,foot,s,pose=2,angle=0,magnifier=true) {
    sprite('chick',x,foot,s,pose,f,{angle});
    const h=modelHeights.chick*s;
    ctx.save(); ctx.translate(x+h*.025,foot-h*.94); ctx.rotate(-.2+angle);
    ctx.beginPath(); ctx.moveTo(-h*.41,5);
    ctx.quadraticCurveTo(-h*.28,-h*.30,h*.17,-h*.26);
    ctx.quadraticCurveTo(h*.36,-h*.22,h*.43,-h*.11);
    ctx.quadraticCurveTo(h*.28,-h*.10,h*.18,4); ctx.closePath();
    ctx.fillStyle='#537c51'; ctx.fill(); ctx.strokeStyle='#355348'; ctx.lineWidth=2; ctx.stroke();
    g.oval(.13*h,5,.40*h,.055*h,'#679960','#46674f',1.5,-.07);
    g.line([[-.32*h,3],[-.06*h,-.08*h],[.17*h,-.18*h]],'#97b473',2);
    ctx.restore();
    if(magnifier) {
      const mx=x+h*.49, my=foot-h*.62;
      g.line([[mx+h*.035,my+h*.125],[mx-h*.105,my+h*.36]],'#557758',h*.054);
      g.oval(mx,my,h*.16,h*.18,'rgba(170,233,222,.18)','#9bbd73',h*.042,.2);
      g.line([[mx+h*.045,my-h*.079],[mx+h*.087,my-h*.049]],'#e9f2d4',2);
    }
  }

  function titleCard() {
    pond({zoom:1.03,travel:.025});
    tint('rgba(12,39,51,.51)');
    const wash=ctx.createRadialGradient(640,318,140,640,345,690);
    wash.addColorStop(0,'rgba(22,62,64,.12)'); wash.addColorStop(1,'rgba(8,26,42,.60)');
    tint(wash);
    const fade=g.smooth(f.t/.6);
    ctx.save(); ctx.globalAlpha=fade; ctx.translate(0,8*(1-fade));
    g.line([[376,192],[516,192]],'#ecd395',1.5);
    g.line([[764,192],[904,192]],'#ecd395',1.5);
    label('ほとんど確実に ともだち',640,192,29,'#ffe9b3',serif);
    label('第 3 話',640,254,24,'#fae4a6',hand);
    ctx.shadowColor='rgba(6,38,47,.75)'; ctx.shadowBlur=12;
    label('カエルは、おうちにかえる',640,343,74,cream,serif);
    ctx.shadowBlur=0;
    lantern(640,498,.86,.74);
    ripple(640,515,83+f.p*20,.31);
    ctx.restore();
  }

  function daylightGroup() {
    pond({zoom:1.12,pan:.36});
    sprite('rabbit',733,565,1.13,7);
    sprite('bear',963,565,1.13,2);
    sprite('frog',505,565,1.13,7);
    detective(292,565,1.13,2,-.025,false);
    roulette(592,539,27,.1);
  }

  function feather(x,y,r,n) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(n);
    g.oval(0,0,r,r*.26,'rgba(238,247,237,.80)');
    g.line([[-r*.75,0],[r*.65,0]],'#afe0ea',1.1);
    ctx.restore();
  }

  function board(x,y,w,h) {
    g.box(x-9,y-9,w+18,h+18,8,'#9b6c50','#674a42',3);
    g.box(x,y,w,h,2,'#214b43','#d09d6a',2);
    for(let i=0;i<18;i++) {
      const px=x+17+(i*291)%Math.floor(w-30), py=y+10+(i*103)%Math.floor(h-20);
      g.line([[px,py],[px+7+i%5,py]],'rgba(242,245,213,.07)',1.2);
    }
  }

  function chalkThree(x,y,w,h,progress=1) {
    board(x,y,w,h);
    const fs=Math.min(w/13,h/5.4);
    label('1次元　帰れる ✓',x+w*.5,y+h*.30,fs,'#e8f3da',hand);
    label('2次元　帰れる ✓',x+w*.5,y+h*.52,fs,'#e8f3da',hand);
    ctx.save(); ctx.globalAlpha=progress;
    label('3次元　？',x+w*.5,y+h*.77,fs*1.26,'#ffdf91',hand);
    ctx.restore();
  }

  function meal(x,y,s,lid=0,steam=1) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    g.oval(0,19,93,16,'rgba(77,44,29,.42)');
    g.oval(-77,-8,28,8,'#9b5141','#6a3a3c',2);
    g.oval(77,-8,28,8,'#9b5141','#6a3a3c',2);
    g.box(-77,-12,154,34,17,'#a85142','#693a3a',2.5);
    g.oval(0,-12,76,22,'#783d3d','#e1a077',3);
    g.oval(0,-11,64,13,'#ddaa6d');
    for(let i=0;i<5;i++) g.oval(-40+i*20,-8-Math.sin(i)*4,8,4,i%2?'#789559':'#e7c88a');
    for(let i=0;i<4;i++) {
      const u=(f.t*.50+i/4)%1, sy=-30-u*90, sx=-44+i*27+11*Math.sin(u*5+i);
      ctx.save(); ctx.globalAlpha=steam*.51*Math.sin(u*Math.PI);
      ctx.beginPath(); ctx.moveTo(sx,sy+18); ctx.bezierCurveTo(sx+20,sy+5,sx-19,sy-7,sx+1,sy-23);
      ctx.lineWidth=5-u*2; ctx.strokeStyle='#faebc5'; ctx.stroke();
      ctx.restore();
    }
    if(lid>0) {
      ctx.save(); ctx.translate(0,-12-88*(1-lid)); ctx.rotate(-.28*(1-lid));
      g.oval(0,0,78,22,'#c97b5c','#7b4941',2.5);
      g.oval(0,-8,51,12,'#eeae7e');
      g.oval(0,-18,15,7,'#763d38','#5b3435',1.5);
      ctx.restore();
    }
    ctx.restore();
  }

  function die(x,y,s,angle,top='上') {
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
    ctx.scale(s,s);
    g.poly([[-.56,-.24],[0,-.53],[.56,-.24],[0,.03]],'#fff4ca','#886e58',.025);
    g.poly([[-.56,-.24],[0,.03],[0,.58],[-.56,.28]],'#e9c997','#886e58',.025);
    g.poly([[0,.03],[.56,-.24],[.56,.28],[0,.58]],'#e0ad76','#886e58',.025);
    ctx.save();ctx.scale(1,.63); label(top,0,-.39,.22,'#9e5143',hand);ctx.restore();
    label('←',-.30,.15,.26,'#365862',hand); label('↗',.30,.15,.26,'#365862',hand);
    ctx.restore();
  }

  function cloud(x,y,s,alpha) {
    ctx.save(); ctx.translate(x,y); ctx.scale(2.8,1);
    glow(0,0,s,`rgba(223,237,235,${alpha})`,'rgba(218,240,237,0)');
    ctx.restore();
  }

  function sky() {
    const color=ctx.createLinearGradient(0,0,0,H);
    color.addColorStop(0,'#214e7e'); color.addColorStop(.57,'#5e9fc6'); color.addColorStop(1,'#b8d4d4');
    tint(color);
    for(let i=0;i<11;i++) cloud(40+(i*143+i*i*37)%1280+Math.sin(f.t*.31+i)*29,126+i*127%595,28+i%4*21,.37+i%3*.14);
  }

  function sleepEyes(x,foot,s) {
    const h=126*s, y=foot-h*.83;
    for(const dx of [-.28,.25]) {
      g.oval(x+h*dx,y,h*.102,h*.068,'#9ab875');
      g.line([[x+h*(dx-.06),y],[x+h*dx,y+4],[x+h*(dx+.06),y-1]],'#46684b',2);
    }
  }

  function dinnerScene({zoom=1.04,lid=0,cameo='all',steam=1}={}) {
    plate('home',{zoom,pan:.51,y:.68});
    if(cameo==='all'||cameo==='pingu') {
      sprite('chick',249,450,1.27,2);
      sprite('penguin',446,453,1.27,cameo==='pingu'?2:7);
    }
    if(cameo==='frog') {
      const shock=Math.sin(g.smooth(f.p/.72)*Math.PI);
      sprite('frog',454,451-130*shock,1.55,f.p<.20||f.p>.8?1:8,f,{angle:-.10*shock});
    }
    sprite('frog_mom',822,455,cameo==='mom'?1.64:1.27,1);
    meal(640,533,zoom*1.15,lid,steam);
  }

  function drawScenic() {
    const t=f.t,p=f.p;
    switch(f.shot) {
      case 1: overhead(4); break;
      case 2:
        pond({zoom:1.23,pan:.42}); tint('rgba(9,32,55,.56)');
        fog(.25); detective(750,576,2.4,7,.06); break;
      case 3:
        overhead(4,false); fog(.47);
        sprite('frog',640+21*Math.sin(t*1.8),540,1.55,
          f.mouths?.frog>.14?(Math.sin(t*2.9)>0?2:7):(Math.sin(t*2.9)>0?3:5));
        fog(.18); break;
      case 4: {
        pond({zoom:1.11,pan:.28}); tint('rgba(10,31,50,.58)');
        const leap=g.smooth(p/.63);
        ctx.save(); ctx.globalAlpha=1-leap;
        sprite('frog',845+155*leap,475-150*leap,1.32-.43*leap,8); ctx.restore();
        const x=537+144*Math.sin(p*Math.PI*1.35), lean=.13*Math.cos(p*TAU*1.5);
        detective(x,565,1.71,p>.57?7:2,lean,false); fog(.39+p*.20); break;
      }
      case 5:
        pond({zoom:1.43,pan:.88,y:.72});
        lotus(622,535,305,67); ripple(622,565,236+24*p,.35);
        lantern(847,523,1.62,.41);
        sprite('frog',487,529,1.49,1,f,{still:true}); sleepEyes(487,529,1.49);
        sprite('frog_mom',699,533,1.49,1);
        g.oval(566,511,39,11,'#689854','#345c51',1.4);
        g.oval(561,507,17,8,'#ebcb7b');
        for(let i=0;i<3;i++) label('z',441+i*26,331-i*23-5*Math.sin(t*2+i),24+i*5,'#ecf4c7',serif);
        break;
      case 6:
        pond({zoom:1.23,pan:.14}); detective(647,579,2.53,2,-.05,false);
        g.oval(730,322+(t*98)%218,3.8,7.2,'#c4ece7','#74a5b3',1); break;
      case 7: titleCard(); break;
      case 8: daylightGroup(); break;
      case 10:
        pond({zoom:1.26,pan:.21});
        sprite('bear',475,560,1.72,2); sprite('rabbit',777,560,1.72,7);
        break;
      case 11: {
        pond({zoom:1.09,pan:.65});
        const land=g.smooth(t/1.07);
        sprite('chick',340,542,1.29,2); sprite('frog',518,540,1.29,1);
        sprite('blue_bird',g.lerp(1151,785,land),g.lerp(48,548,land)-27*Math.sin(Math.PI*land),1.62,land>.98?1:5,f,{air:land<.97,angle:(1-land)*-.32});
        for(let i=0;i<3;i++) feather(883+46*i-95*land,248+55*i+140*land,17-i*2,.4*i+land);
        if(land>.86&&t<1.65) ripple(785,551,45+36*land,(1.65-t)*.36);
        break;
      }
      case 12:
        pond({zoom:1.22,pan:.16});
        g.oval(446,543,152,39,'#9aab9c','#71877c',2.0,-.06);
        g.oval(443,521,126,28,'#ccd1b3',null,2,-.06);
        sprite('penguin',445,523,1.54,2); sprite('blue_bird',782,556,1.62,7);
        break;
      case 13: {
        pond({zoom:1.18,pan:.75});
        const start=Math.max(.73,f.lineStarts[0]??1.36);
        const slide=g.smooth(t/(start*.78)), rise=g.smooth((t-start*.70)/(start*.30));
        sprite('frog',873,560,1.48,7); roulette(694,527,42,.17);
        sprite('penguin',g.lerp(-174,490,slide),556,1.48,rise>.55?2:13,f,{angle:-.04*(1-rise)});
        if(t>start) arrow(571,424,778,375,'#f7d494',3);
        break;
      }
      case 14:
        pond({zoom:1.20,pan:.47}); sprite('frog',418,558,1.62,2); sprite('penguin',796,558,1.62,7); break;
      case 21:
        g.backdrop('meadow',p,t,f.shot);
        sprite('bear',640,590-10*Math.sin(p*Math.PI),2.46,f.line?.role==='bear'?1:8,f,{angle:.017}); break;
      case 30:
        pond({zoom:1.12,pan:.43}); detective(445,557,1.64,2,.04,false); sprite('penguin',786,557,1.64,7);
        for(let i=0;i<4;i++) {
          const a=i*TAU/4+t*1.4;
          g.oval(445+110*Math.cos(a),299+21*Math.sin(a),5,5,gold);
        }
        break;
      case 37:
        pond({zoom:1.25,pan:.76}); lotus(652,540,247,63);
        lantern(802,522,1.44,.61); ripple(651,566,184+38*p,.42);
        {
          const spin=g.smooth(t/Math.max(.45,f.lineStarts[0]??.85));
          sprite('frog',607,522,2.12,spin<.23?2:spin<.50?4:spin<.73?7:f.line?1:8,
            f,{angle:.09*Math.sin(spin*TAU)});
        }
        break;
      case 41: dinnerScene(); break;
      case 44:
        dinnerScene({zoom:1.137,cameo:'pingu'});
        if(p>.47) {
          ctx.save(); ctx.globalAlpha=g.smooth((p-.47)/.17);
          g.box(345,87,590,91,7,'rgba(23,54,60,.90)','#e7c492',2);
          label('帰宅時間の期待値　＝　∞',640,133,40,cream,hand); ctx.restore();
        }
        break;
      case 45: {
        const cover=g.smooth((p-.50)/.24);
        dinnerScene({zoom:1.24,cameo:'mom',lid:Math.max(.01,cover),steam:1-cover}); break;
      }
      case 46: dinnerScene({cameo:'frog',lid:1,steam:0}); break;
      case 47:
        pond({zoom:1.27,pan:.66}); roulette(813,499,82,.17+Math.sin(t)*.025);
        sprite('blue_bird',510,575,2.52,f.line?.role==='blue_bird'?2:8);
        glow(430,352,18,'rgba(255,243,173,.72)'); glow(516,349,17,'rgba(255,243,173,.71)'); break;
      case 48: {
        sky();
        const grip=g.smooth((p-.11)/.34), a=Math.sin(p*Math.PI), x=g.lerp(245,660,grip), y=442-a*105;
        die(g.lerp(775,x+78,grip),g.lerp(274,y-25,grip),123,-.16+.2*grip);
        sprite('blue_bird',x,y,1.96,grip>.97?7:5,f,{air:grip<.97,angle:.12*a});
        if(p>.45) {
          ctx.save(); ctx.globalAlpha=g.smooth((p-.45)/.18);
          g.box(339,92,602,90,8,'rgba(27,68,89,.85)','#c7ded5',1.5);
          label('上・下・前・後・左・右　各 1/6',640,136,34,cream,hand); ctx.restore();
        }
        break;
      }
      case 49:
        pond({zoom:1.14,pan:.43}); chalkThree(681,112,453,267,g.smooth(p/.36));
        sprite('penguin',426,589,2.37,2); break;
      case 50: {
        sky();
        const roll=g.smooth(p/.44), fly=g.smooth((p-.40)/.54);
        die(g.lerp(385,640,roll),437-53*Math.sin(roll*Math.PI),138,(1-roll)*TAU*.75);
        sprite('blue_bird',g.lerp(805,622,fly),g.lerp(457,38,fly),g.lerp(1.85,.27,fly),p<.40?7:5,f,{air:p>=.40,angle:-.72*fly});
        cloud(623,104,49,.73*fly); break;
      }
      case 51: {
        pond({zoom:1.20,pan:.55});
        chalkThree(742,150,377,243,1);
        const wing=.60*Math.sin(Math.PI*g.smooth((p-.12)/.77));
        sprite('penguin',458,588,2.3,7,f,{wingLift:wing,angle:-.025}); break;
      }
      case 52: {
        sky();
        const vx=642,vy=254;
        for(let j=1;j<=10;j++) {
          const q=(j-.3-p)*.115, span=850*q;
          g.poly([[vx-span,vy+282*q],[vx-525*q,vy-348*q],[vx+461*q,vy-367*q],[vx+span,vy+233*q]],null,'rgba(228,243,232,.44)',1.4);
        }
        for(const [x,y] of [[-161,662],[139,-84],[1179,-90],[1470,600]]) g.line([[vx,vy],[x,y]],'rgba(221,243,231,.43)',1.8);
        g.oval(g.lerp(947,vx,p),g.lerp(498,vy,p),g.lerp(9,2,p),g.lerp(9,2,p),'#244a93','#e5f6ed',1.2);
        if(p>.44) {
          ctx.save(); ctx.globalAlpha=g.smooth((p-.44)/.16);
          chalkThree(291,72,698,438,1); ctx.restore();
        }
        if(p>.63) tint(`rgba(6,21,32,${g.smooth((p-.63)/.18)})`);
        if(p>.79) {
          ctx.save(); ctx.globalAlpha=g.smooth((p-.79)/.12); label('つづく',640,360,56,cream,serif); ctx.restore();
        }
        break;
      }
      case 54:
        plate('village',{zoom:1.03,travel:.05}); tint('rgba(5,24,42,.18)');
        for(let i=0;i<6;i++) lantern(178+i*178,489+27*Math.sin(i*.9),.56,
          (1-g.smooth((p-i*.105-.07)/.09))*.86);
        label('次回',640,164,27,'#efdba9',serif);
        label('うさぎ、ふえるか きえるか',640,252,62,cream,serif);
        sprite('rabbit',426,561,1.16,2); sprite('chick',867,561,1.16,7);
        if(p>.89) tint(`rgba(6,21,31,${g.smooth((p-.89)/.11)})`);
        break;
      default: throw new Error('Missing Story 3 cut '+f.shot);
    }
  }

  window.episodeScene = {
    async prepare(load) {
      await Promise.all([
        ...['pond','home','village'].map(async name=>{paintings[name]=await load(new URL(`art/${name}.jpg`,root));}),
        window.Story3Diagrams?.prepare()
      ]);
    },
    draw(state,tools) {
      f=state; g=tools; ctx=tools.ctx;
      ctx.save();
      const drawn=window.Story3Diagrams?.draw(ctx,state,{sprite});
      ctx.restore();
      if(!drawn) drawScenic();
    }
  };
})();
