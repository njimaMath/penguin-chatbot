/* Hand-animated rescue sequence. The ice and shore contacts are registered
   to the painted gap, and all dialogue timing is in shot-local seconds. */
(() => {
  'use strict';
  let coast;
  const limit = (x, lo=0, hi=1) => Math.min(hi, Math.max(lo, x));
  const mix = (a, b, t) => a + (b-a)*t;
  const ease = t => { t = limit(t); return t*t*(3-2*t); };
  const ramp = (t,a,b) => ease((t-a)/(b-a));
  const pulse = (t, center, radius) => Math.exp(-(((t-center)/radius)**2));
  const PI = Math.PI;
  window.prepareStory6Rescue = async loadImage => {
    coast = await loadImage('/story/story6/art/rescue-coast.jpg');
  };

  // Rounded pen strokes and the shallow ochre shading are sampled from
  // Goro's original model. The cutout face itself stays in the same pose.
  const bearInk='#211508', bearCoat='#cc8a35', pawShadow='#b9782c';
  function painted(c, outline, fill, stroke=bearInk, width=3.5) {
    const path=new Path2D(outline);
    if (fill) {c.fillStyle=fill;c.fill(path);}
    if (stroke) {c.lineWidth=width;c.strokeStyle=stroke;c.lineJoin='round';c.lineCap='round';c.stroke(path);}
  }
  function bearHead(g,s,x,y,size,turn=0) {
    const c=g.ctx, im=g.castImage('bear',7);
    c.save();c.translate(x,y);c.rotate(turn);c.scale(size/100,size/100);
    // Follow the jaw, cutting away the upright model's shoulders and feet.
    const edge=new Path2D('M -2 -2 L 102 -2 L 102 56 Q 95 72 78 73 Q 50 85 24 74 Q 5 71 -2 57 Z');
    c.save();c.clip(edge);c.drawImage(im,0,0,100,100*im.height/im.width);c.restore();
    painted(c,'M 12 68 Q 20 74 30 74 M 82 72 Q 88 69 92 65',null,bearInk,2.4);
    const jaw=voice(s,'bear');
    if(jaw>.12) {
      oval(c,37.7,56.7,4.2,1.1+2.4*jaw,'#36231b');
      if(jaw>.7)oval(c,37.5,58.3,2,.75,'#dd9f83');
    }
    c.restore();
  }

  function voice(s, role){
    return limit(s.mouths?.[role] || (s.line?.role===role?s.mouth:0));
  }
  function ink(c,points,color,width){
    c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
    c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke();
  }
  function shape(c,points,fill){
    c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
    c.closePath();c.fillStyle=fill;c.fill();
  }
  function oval(c,x,y,rx,ry,color){
    c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,2*PI);c.fillStyle=color;c.fill();
  }
  function camera(c,zoom,cx,cy){
    cx=limit(cx,640/zoom,1280-640/zoom);
    cy=limit(cy,360/zoom,720-360/zoom);
    c.translate(640,360);c.scale(zoom,zoom);c.translate(-cx,-cy);
  }
  function scenery(c,s){
    c.drawImage(coast,0,0,1280,720);
    c.save();
    for(let i=0;i<22;i++) {
      const v=i/21, y=355+v*34, x=(i*67.1+s.t*2.8)%410+408;
      c.globalAlpha=.27*(.5+.5*Math.sin(s.t*1.6+1.7*i))**2;
      ink(c,[[x,y],[x+2+v*6,y-.24]],'#fff2cd',.9);
    }
    c.restore();
  }
  function bridgeShard(c,x1,x2,y,drop,angle){
    c.save(); c.translate(x1,y+drop);c.rotate(angle);
    const d=x2-x1;
    shape(c,[[0,-1],[d,-5],[d-2,4],[d*.55,6],[1,7]],'#50a7b9');
    shape(c,[[0,-6],[d*.39,-10],[d,-9],[d-1,-4],[d*.6,0],[0,2]],'#e8fcf8');
    ink(c,[[0,-4],[d*.27,-6],[d*.4,-5]],'#a3d8e0',1.4);c.restore();
  }
  function splash(c,x,y,t,mag=1){
    if(t<=0||t>1.25) return;
    c.save(); c.globalAlpha=1-ramp(t,.5,1.25);
    for(let i=0;i<17;i++){
      const k=(i+.5)/17, dx=(k-.5)*239*mag*t;
      const vy=(120+95*Math.sin(k*PI)+20*Math.sin(i*9))*mag;
      const yy=y-vy*t+191*mag*t*t;
      if(yy<y+3) oval(c,x+dx,yy,(1.8+i%3)*mag,(3+i%4)*mag,'#c8f0ee');
    }
    for(let i=0;i<3;i++) {
      const u=t-i*.13;if(u<=0)continue;
      c.beginPath();c.ellipse(x,y+5+i*3,5+97*u*mag,(2+8*u)*mag,0,0,PI*2);
      c.lineWidth=2.8*(1-Math.min(.89,u*.7));c.strokeStyle='#d2f7f5';c.stroke();
    } c.restore();
  }
  const offsets=[0,10,-5,5,-2];
  function kid(g,s,i,x,feet,h,options={}){
    const shadeWidth=options.shadow===false?0:h*.23;
    if(shadeWidth) oval(g.ctx,x,feet+1,shadeWidth,Math.max(1.5,h*.031),'#11354d36');
    const active=voice(s,'children');
    const actorState={...s,mouths:{...s.mouths,rabbit:active}};
    g.actor('rabbit',x,feet,h,{state:actorState,shadow:false,pose:options.pose||2,look:options.look??1,
      turn:options.turn||0,walk:options.walk||0,phase:s.t*4.8+i*1.1});
  }
  function guard(g,s,x,y,h,turn=0) {
    g.actor('chick',x,y,h,{pose:2,look:1,turn,shadowOpacity:.19});
  }

  function loss(g,s) {
    const c=g.ctx,t=s.t,p=t/s.duration,breakAt=.89;
    const reveal=ramp(t,1.05,2.35), z=mix(2.04,1.32,reveal)+.045*ease(p);
    camera(c,z,mix(636,501,reveal),mix(391,347,reveal));
    scenery(c,s);
    const fall=limit((t-breakAt)/.65);
    if(fall<1){
      bridgeShard(c,525,644,409,fall*fall*109,fall*.42);
      bridgeShard(c,644,772,408,fall*fall*104,-fall*.42);
      if(t>.48){
        const u=ramp(t,.48,breakAt);
        ink(c,[[637,400],[643,402],[640,405],[649,407+u*2]],'#376d88',1.65);
      }
    }
    splash(c,647,525,t-1.53,.75);
    for(let i=0;i<5;i++)kid(g,s,i,198+i*48,403+offsets[i]*.33,65+offsets[i]*.35);
    const recoil=pulse(t,1.09,.25);
    guard(g,s,474-recoil*6,410,114,-.09*recoil);
  }

  function shelter(g,s) {
    const c=g.ctx,t=s.t,p=t/s.duration;
    camera(c,1.9+.24*ramp(p,.18,.87),436,337);
    scenery(c,s);
    const settle=ramp(p,.17,.72), shiver=(1-settle)*Math.sin(t*19)*1.3;
    const x=459+shiver;
    const seats=[[328,397,74],[370,387,80],[410,390,74],[351,414,80],[397,419,81]];
    seats.slice(0,3).forEach(([a,b,h],i)=>kid(g,s,i,a+settle*10,b,h,{turn:.05*Math.sin(i-t*.9)}));
    guard(g,s,x,410,136+.6*Math.sin(t*3),mix(-.05,.028,settle));
    seats.slice(3).forEach(([a,b,h],j)=>kid(g,s,j+3,a+settle*12,b,h,{look:1,turn:.08*settle}));
  }

  function lying(g,s,x,y,width,load=0,rotation=0) {
    const c=g.ctx, scale=width/328;
    const sag=load*.62+1.6*Math.sin(s.t*2.75);
    c.save();c.translate(x,y);c.rotate(rotation);c.scale(scale,scale);c.translate(-164,0);
    // Back legs and forepaws overlap the two ledges. Only the span in
    // between flexes when each child lands on his back.
    painted(c,'M 231 -64 Q 247 -81 269 -66 Q 280 -57 282 -45 Q 291 -38 306 -41 Q 316 -44 321 -37 Q 328 -29 321 -22 Q 315 -17 303 -18 Q 282 -19 269 -27 Q 252 -29 237 -42 Z',pawShadow);
    painted(c,'M 92 -42 Q 72 -27 53 -21 L 24 -15 Q 13 -16 12 -9 Q 11 -3 28 -4 L 74 -11 Q 107 -15 122 -34 Z',pawShadow);
    const body=new Path2D();
    body.moveTo(83,-52);body.bezierCurveTo(94,-78,130,-94+sag,172,-90+sag);
    body.bezierCurveTo(195,-89+sag,221,-88,244,-81);body.bezierCurveTo(263,-76,273,-62,273,-47);
    body.bezierCurveTo(273,-29,253,-20,229,-21);body.quadraticCurveTo(206,-16+sag,179,-18+sag);
    body.bezierCurveTo(143,-18+sag,104,-22,88,-33);body.closePath();
    const wash=c.createLinearGradient(0,-85,0,-15);
    wash.addColorStop(0,'#d0933d');wash.addColorStop(.8,bearCoat);wash.addColorStop(1,'#bf7e2d');
    c.fillStyle=wash;c.fill(body);c.strokeStyle=bearInk;c.lineWidth=4;c.lineJoin='round';c.stroke(body);
    c.save();c.translate(179,-36+sag);c.rotate(.035);
    oval(c,0,0,38,12,'#d7a25f');oval(c,-1,-1,35,10,'#f1d5a7');c.restore();
    // A small round tail and two blunt, overlapping hind paws belong to
    // distinct limbs. They read as feet even in the widest crossing shot.
    painted(c,'M 257 -75 Q 264 -88 275 -81 Q 285 -74 277 -63 Q 272 -59 266 -60',bearCoat);
    painted(c,'M 240 -51 Q 254 -59 267 -50 Q 275 -44 278 -31 Q 284 -20 296 -20 Q 311 -22 316 -13 Q 323 -3 311 2 Q 297 7 281 1 Q 269 -4 260 -14 Q 241 -18 234 -31',bearCoat);
    painted(c,'M 304 -18 Q 309 -17 310 -12 M 311 -15 Q 314 -14 315 -10 M 312 -39 Q 316 -39 318 -35',null,'#65431f',1.8);
    painted(c,'M 111 -55 Q 94 -62 80 -51 Q 70 -45 65 -32 Q 49 -22 31 -22 Q 19 -25 11 -20 Q -1 -19 1 -10 Q 2 -2 13 -2 Q 21 1 32 -2 Q 64 -4 87 -13 Q 115 -21 124 -38',bearCoat);
    painted(c,'M 5 -13 Q 7 -17 11 -17 M 13 -9 Q 15 -13 19 -13',null,'#775022',1.8);
    bearHead(g,s,47,-111,116,.035+.014*Math.sin(s.t*2.1));
    c.restore();
  }
  function takeoff(g,s){
    const c=g.ctx,p=s.t/s.duration,t=s.t;
    if(p<.51){
      const run=ramp(p,.05,.47),x=mix(1090,824,run),stride=Math.sin(run*PI*6.1);
      camera(c,1.54,mix(1001,841,run),344);
      scenery(c,s);
      oval(c,x,405,43,6,'#19334633');
      g.actor('bear',x,405-6*Math.abs(stride),134-(p>.41?7*pulse(p,.47,.035):0),
        {look:-1,pose:2,walk:1,turn:mix(-.05,-.14,run),phase:run*PI*6.1});
      for(let i=0;i<5;i++){
        const v=(p*9+i*.16)%1;
        if(run>.15)oval(c,x+20+v*46,404-18*Math.sin(PI*v),3*(1-v),2*(1-v),'#e5cca3');
      }
    }else{
      const u=ramp(p,.51,1),x=mix(825,654,u),y=mix(391,388,u)-128*Math.sin(PI*u);
      camera(c,1.54-.16*ease(u)+.035*Math.sin(PI*u),mix(841,660,u),344-26*u-18*Math.sin(PI*u));
      scenery(c,s);
      for(let i=0;i<5;i++)kid(g,s,i,213+46*i,403+offsets[i]*.35,62);
      guard(g,s,479,406,105,-.03);
      if(u<.10) {
        g.actor('bear',x,y,131,{look:-1,pose:7,turn:-.12-3.4*u,shadow:false});
      }else{
        const stretch=ramp(u,.10,1);
        lying(g,s,x,y-23+51*stretch,mix(193,327,stretch),1,-.33*(1-stretch));
      }
    }
  }
  function bridge(g,s){
    const c=g.ctx,p=s.t/s.duration;
    const thud=Math.sin(s.t*23)*Math.exp(-s.t*4.5);
    camera(c,1.43+.35*ramp(p,.17,.82),mix(652,615,ramp(p,.26,.81)),330);
    scenery(c,s);
    for(let i=0;i<5;i++)kid(g,s,i,212+46*i,403+offsets[i]*.35,62);
    guard(g,s,472,407,104);
    lying(g,s,652,416+2.5*thud,327,7*thud);
    for(let i=0;i<6;i++){
      const a=.2*i+s.t*1.5;
      if(a<1)oval(c,538-i*3+8*a,409+a*a*26,2.6*(1-a),2.3*(1-a),'#e4f4eb');
    }
  }
  function hop(a,b,ya,yb,t,height){
    return [mix(a,b,t),mix(ya,yb,t)-4*t*(1-t)*height];
  }
  function crossing(g,s){
    const c=g.ctx,t=s.t,p=t/s.duration;
    camera(c,1.24+.12*Math.sin(PI*p),mix(606,689,ramp(p,.2,.85)),338);
    scenery(c,s);
    let cushion=0;
    const paths=[];
    for(let i=0;i<6;i++){
      const u=(t-.14-i*.82)/2.55, chick=i===5;
      const start=chick?220:458-i*39, finish=chick?837:1080-i*43;
      let pos,tilt=0;
      if(u<.24){
        const q=ramp(u,-.35,.24);
        pos=[mix(start,478,q),406-4*Math.abs(Math.sin(q*PI*2))];
      }else if(u<.53){
        const q=limit((u-.24)/.29);
        pos=hop(478,654,406,326,q,80);tilt=.15*Math.sin(2*PI*q);
      }else if(u<.81){
        const q=limit((u-.53)/.28);
        cushion+=12*pulse(u,.53,.057);
        pos=hop(654,817,326,403,q,64);tilt=.13*Math.sin(2*PI*q);
      }else {
        const q=ramp(u,.81,1.25);
        pos=[mix(817,finish,q),403-6*Math.abs(Math.sin(q*PI*3))];
      }
      paths.push({pos,tilt,chick,i});
    }
    lying(g,s,652,416,327,cushion);
    for(const {pos:[x,y],tilt,chick,i} of paths){
      if(chick) guard(g,s,x,y,94,tilt);
      else kid(g,s,i,x,y,64+offsets[i]*.32,{turn:tilt,shadow:false});
    }
  }
  function rescue(g,s){
    const c=g.ctx,t=s.t,p=t/s.duration,cut=.29;
    if(p<cut){
      const drop=ramp(p,.025,.255);
      camera(c,1.53,691,371);
      scenery(c,s);
      for(let i=0;i<5;i++)kid(g,s,i,867+i*40,403+offsets[i]*.3,60,{look:-1,pose:2});
      guard(g,s,819,406,91,-.13);
      c.save();c.beginPath();c.rect(0,0,1280,510);c.clip();
      lying(g,s,652,415+153*drop,327,7,drop*.42);
      c.restore();
      splash(c,653,521,t-.72,1.35);
      g.actor('frog',mix(982,802,ramp(p,0,cut)),406-17*Math.sin(p/cut*PI),118,{look:-1,pose:2,walk:1,phase:p*30});
    }else if(p<.76){
      const u=(p-cut)/(.76-cut), pull=ramp(u,.14,.95);
      camera(c,1.79,mix(770,792,pull),366-10*pull);
      scenery(c,s);
      const effort=Math.sin(u*PI*3)*(1-.65*pull), bx=715+26*pull, by=500-48*pull+3*effort;
      const fx=802+15*pull, fy=407, gripX=764+13*pull, gripY=415-26*pull+2*effort;
      // Kero's feet stay planted. Keep the shared grip fixed at the end
      // of both limbs throughout each pull, even as Goro breaks the surface.
      c.save();c.beginPath();c.rect(0,0,1280,507);c.clip();
      function arm(x1,y1,qx,qy,x2,y2,fill,thickness){
        c.beginPath();c.moveTo(x1,y1);c.quadraticCurveTo(qx,qy,x2,y2);
        c.lineCap='round';c.lineJoin='round';c.lineWidth=thickness+4;c.strokeStyle=bearInk;c.stroke();
        c.lineWidth=thickness;c.strokeStyle=fill;c.stroke();
      }
      arm(bx+34,by-48,bx+49,by-52,gripX,gripY,bearCoat,17);
      g.actor('bear',bx,by,116,{pose:2,turn:.04-.12*pull,look:1,shadow:false});
      c.restore();
      arm(fx-24,fy-22-9*pull,fx-30,fy-6-11*pull,gripX,gripY,'#88bd31',15);
      c.save();c.translate(fx,fy);c.scale(1.05,.64+.23*pull);
      g.actor('frog',0,0,117,{look:-1,pose:7,turn:-.21+.14*pull,shadow:false});
      c.restore();
      oval(c,gripX,gripY,8.6,7.4,bearInk);oval(c,gripX,gripY-1,6.8,5.6,'#8ac136');
      for(let i=0;i<3;i++){
        const phase=(u*1.55+i*.30)%1;
        c.save();c.globalAlpha=.78*(1-phase);
        c.beginPath();c.ellipse(bx,504+1.5*i,26+phase*44,3+4*phase,0,.04*PI,.94*PI);
        c.strokeStyle='#e7f1d9';c.lineWidth=2;c.stroke();c.restore();
      }
      splash(c,686,512,(t-1.4)*1.75,.7);
    }else{
      const u=(p-.76)/.24, lift=ramp(u,0,.63);
      camera(c,1.86,896,358);scenery(c,s);
      for(let i=0;i<5;i++)kid(g,s,i,1045+i*33,400+offsets[i]*.25,56,{look:-1});
      g.actor('frog',mix(917,947,lift),405,108,{look:-1,pose:2,turn:.13*(1-lift)});
      const bx=mix(773,829,lift), by=407-28*Math.sin(PI*lift);
      g.actor('bear',bx,by,117-8*pulse(u,.65,.12),{look:1,pose:2,turn:mix(-.35,.04,lift),shadow:false});
      for(let i=0;i<6;i++){
        const v=(u*.97+i*.17)%1;
        oval(c,bx-37+i*13,by-74+v*81,1.6,2.8,'rgba(164,222,231,'+(1-v)*.88+')');
      }
    }
  }
  function steam(c,x,y,t){
    c.save();c.lineWidth=2;
    for(let i=0;i<3;i++){
      const q=(t*.43+i/3)%1;c.globalAlpha=Math.sin(PI*q)*.7;
      c.beginPath();c.moveTo(x+i*3+3*Math.sin(t+i),y-2-q*27);
      c.bezierCurveTo(x-9,y-11-q*25,x+10,y-17-q*28,x-2,y-25-q*28);
      c.strokeStyle='#fff7e7';c.stroke();
    } c.restore();
  }
  function warmth(g,s){
    const c=g.ctx,t=s.t,p=t/s.duration;
    const reply=s.lineStarts?.[1]??s.duration*.75;
    const reverse=t>=reply-.18;
    // Both perspectives stay on the same side of the eye line.
    const z=reverse?2.52-.13*ramp(t,reply,reply+1.4):2.13-.20*ramp(t,1.1,3.4);
    camera(c,z,reverse?1030:989,reverse?335:347);scenery(c,s);
    const shiver=2.1*Math.sin(27*t)*Math.exp(-t*1.6);
    const bH=163+1.3*Math.sin(t*2.4),bX=928+shiver;
    const approach=ramp(t,1.2,3.5),rX=1101-52*approach;
    const rH=164, bow=reverse?.07*pulse(t,reply+.63,.49):0;
    g.actor('bear',bX,411,bH,{pose:2,look:1,turn:-.015});
    c.save();c.translate(bX,411);
    // A woven sky-blue blanket wraps from the far shoulder to his lap.
    painted(c,'M -49 -75 Q -28 -59 -7 -56 Q 19 -52 37 -65 Q 44 -70 51 -71 Q 57 -53 61 -26 L 55 -15 L 48 -20 L 43 -12 L 37 -17 L 31 -12 Q 12 -27 -8 -31 Q -34 -33 -50 -43 Q -58 -53 -58 -67 Z','#80a9a2','#354c49',2.6);
    painted(c,'M -51 -66 Q -29 -48 -7 -46 Q 15 -44 35 -56 M -53 -59 Q -32 -42 -12 -39 M 42 -53 Q 49 -38 51 -25',null,'#bed1ba',2.3);
    painted(c,'M 32 -17 L 31 -11 M 38 -18 L 37 -12 M 45 -20 L 44 -14 M 51 -21 L 50 -15',null,'#384e48',1.4);
    c.restore();
    g.actor('rabbit',rX,411,rH,{pose:7,look:-1,turn:-bow,walk:.42*Math.sin(PI*approach),phase:approach*PI*4});
    const offer=ramp(t,2.65,4.65),cupX=rX-32-43*offer, cupY=367-6*offer-3*Math.sin(PI*offer);
    c.save();c.translate(cupX,cupY);c.rotate(-.045*(1-offer));
    painted(c,'M 8 -6 Q 22 -10 21 -1 Q 22 8 9 9 L 9 5 Q 17 5 17 -1 Q 17 -4 10 -2 Z','#bd7858','#48382c',1.8);
    painted(c,'M -13 -8 Q 0 -11 13 -8 L 11 7 Q 9 14 0 14 Q -10 14 -11 7 Z','#d6a175','#48382c',2);
    oval(c,0,-8,12,2.8,'#533c2c');
    painted(c,'M -8 -1 Q -9 3 -7 6',null,'#f0caa0',1.8);
    c.restore();
    steam(c,cupX,cupY-11,t);
  }

  const staging={24:loss,25:shelter,26:takeoff,27:bridge,28:crossing,29:rescue,30:warmth};
  window.drawStory6Rescue=(g,spec,s)=>{
    const stage=staging[spec.shot];
    if(!stage)return false;
    g.ctx.save();stage(g,s);g.ctx.restore();
    return true;
  };
})();
