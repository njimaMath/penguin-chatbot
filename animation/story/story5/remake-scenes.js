/* The dramatic cuts. Camera coordinates, blocking and action are authored per shot. */
(() => {
  'use strict';
  const pi=Math.PI, right=[1,0,0], up=[0,1,0], forward=[0,0,1];
  const pips=[[],[[0,0]],[[-1,-1],[1,1]],[[-1,-1],[0,0],[1,1]],[[-1,-1],[1,-1],[-1,1],[1,1]],[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]];
  const faces=[[forward,right,up,5],[right,up,forward,3],[up,forward,right,1],[[0,0,-1],right,up,2],[[-1,0,0],up,forward,4],[[0,-1,0],right,forward,6]];
  function die(g,x,y,size,rx,ry,rz,opacity=1){
    const sx=Math.sin(rx),cx=Math.cos(rx),sy=Math.sin(ry),cy=Math.cos(ry),sz=Math.sin(rz),cz=Math.cos(rz);
    function rotate([a,b,d]){const v=b*cx-d*sx,w=b*sx+d*cx,xx=a*cy+w*sy,zz=-a*sy+w*cy;return [xx*cz-v*sz,xx*sz+v*cz,zz];}
    function convert(vec){const q=rotate(vec),mag=size*.50/(1-q[2]*.075);return [x+q[0]*mag,y+q[1]*mag];}
    g.c.save();g.c.globalAlpha*=opacity;
    faces.map(([n,u,v,f])=>({n,u,v,f,depth:rotate(n)[2]})).filter(o=>o.depth>.005).sort((a,b)=>a.depth-b.depth).forEach(({n,u,v,f,depth})=>{
      const uv=(a,b)=>convert(n.map((d,i)=>d+a*u[i]+b*v[i]));
      const warm=Math.round(188+depth*60);g.poly([uv(-1,-1),uv(1,-1),uv(1,1),uv(-1,1)],'rgb('+warm+','+(warm-5)+','+(warm-22)+')','#786e63',1.35);
      for(const [px,py] of pips[f]){
        const dot=[];for(let i=0;i<12;i++){const a=i*pi/6;dot.push(uv(px*.51+.125*Math.cos(a),py*.51+.125*Math.sin(a)));}
        g.poly(dot,f===1?'#9b4d48':'#374a57');
      }
    });g.c.restore();
  }
  function curve(g,from,p1,p2,to,color,w=2,dash=[]){
    const c=g.c;c.save();c.beginPath();c.moveTo(...from);c.bezierCurveTo(...p1,...p2,...to);
    c.lineCap='round';c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=w;c.stroke();c.restore();
  }
  function arrow(g,x,y,ex,ey,col,w=2.3){
    const a=Math.atan2(ey-y,ex-x),h=10;
    g.stroke([[x,y],[ex,ey]],col,w);g.poly([[ex,ey],[ex-h*Math.cos(a-.46),ey-h*Math.sin(a-.46)],[ex-h*Math.cos(a+.46),ey-h*Math.sin(a+.46)]],col);
  }
  function flag(g,x,y,size,t){
    g.stroke([[x,y],[x,y-size*1.35]],'#f8ebcb',size*.045);
    g.poly([[x,y-size*1.35],[x+size*.67,y-size*1.24+3*Math.sin(t*2)],[x+size*.51,y-size*.97],[x,y-size*1.03]],'#fbefc9');
  }
  function tide(g,s){g.shade();g.motes(s.t,'pollen',.48,560);}
  function village(g,s,zoom=1.12,ax=.47){g.plate('empty-perch',s.p,zoom,zoom+.055,ax,.56,-.045,-.01);tide(g,s);}
  function coast(g,s,zoom=1.05,ax=.5){g.plate('clifftop',s.p,zoom,zoom+.07,ax,.55,-.04,-.01);tide(g,s);}
  function sky(g,s,night=false,zoom=1.02,ax=.5){g.plate(night?'night-sky':'sky-day',s.p,zoom,zoom+.085,ax,.46,.06,-.04);g.shade();if(night)g.motes(s.t,'stars',.74,350);}
  function ice(g,s,zoom=1.07,ax=.5){g.plate('ice',s.p,zoom,zoom+.065,ax,.51,-.05,.015);g.shade();g.veil(s.t,.20);g.motes(s.t,'snow',.64);}
  function sunset(g,s,zoom=1.05){g.plate('hill',s.p,zoom,zoom+.05,.45,.45,-.08,.02);g.shade();g.motes(s.t,'pollen',.56,580);}
  function groundFeet(g,x,y,t){for(let i=0;i<8;i++)g.ellipse(x-i*24,y+i*3.1+(i%2?3:-3),5.3,2.2,'rgba(60,95,125,'+(.32-i*.027)+')',null,1,i%2?-.4:.4);}
  const startLine=(s,i,fallback)=>(s.lines||[])[i]?.start??s.lineStarts?.[i]??fallback;
  const hero=(g,key,x,y,w,h,angle=0)=>{
    const im=g.textures[key];if(!im)return false;
    g.c.save();g.c.translate(x,y);g.c.rotate(angle);g.c.drawImage(im,-w/2,-h,w,h);g.c.restore();return true;
  };
  function closeActor(g,s,role,side,scale=1,opt={}){
    g.portrait(role,side,s,scale,undefined,opt);
  }
  function track(g,s,x,y,scale=1,direction=1,rate=5.8){
    // The flight cycle changes the contour of both wings at each exposure.
    g.actor('blue_bird',x,y,scale, direction===1?3:5,s,
      {air:true,flight:true,flip:direction<0,hz:rate,phase:.4,angle:Math.sin(s.t*1.8)*.043,wingSize:1.42});
  }
  function yarn(g,x,y,r){
    g.ellipse(x+1,y+r*.85,r*1.03,r*.19,'rgba(43,54,68,.16)');
    g.ellipse(x,y,r,r,g.grad(x-r,y-r,x+r,y+r,[[0,'#e89a9a'],[.45,'#c16577'],[1,'#913f5c']]),'#8d4e60',1.5);
    const c=g.c;c.save();c.beginPath();c.arc(x,y,r-.5,0,2*pi);c.clip();
    for(let i=-4;i<=4;i++){
      const offset=i*r*.23;curve(g,[x-r*1.12,y+offset+r*.45],[x-r*.50,y+offset-r*.65],[x+r*.31,y+offset-r*.80],[x+r*1.05,y+offset],i%2?'#e9a0a0':'#a34e65',Math.max(1,r*.04));
    }c.restore();
  }
  function peg(g,x,y,k=1,tied=true){
    g.poly([[x-7*k,y],[x-9*k,y-79*k],[x-3*k,y-91*k],[x+9*k,y-84*k],[x+7*k,y]],'#8aaeb8','#658394',1.3);
    g.stroke([[x-2*k,y-84*k],[x+2*k,y-6*k]],'#c3dedf',2*k);
    if(tied)for(let j=0;j<3;j++)g.stroke([[x-11*k,y-(55+j*4)*k],[x+10*k,y-(61+j*4)*k]],'#a44661',3*k);
  }
  function horn(g,x,y,sz,tilt){
    const c=g.c;c.save();c.translate(x,y);c.rotate(tilt);c.scale(sz,sz);
    c.beginPath();c.moveTo(0,-3);c.quadraticCurveTo(46,-6,92,-27);c.lineTo(93,29);c.quadraticCurveTo(51,9,0,4);c.closePath();
    c.fillStyle='#7a9c66';c.fill();c.strokeStyle='#485e4f';c.lineWidth=2;c.stroke();
    g.stroke([[3,0],[84,1]],'#bed190',2.3);for(let i=1;i<5;i++)g.stroke([[i*16,0],[i*16+11,-i*4.2]],'#9eb67b',1.5);
    g.ellipse(92,0,7.4,28,'#496b54','#aaba7c',2);c.restore();
  }
  function pancakes(g,x,y,r,portion=false){
    g.ellipse(x,y,r*1.44,r*.37,'#d2ad8e');g.ellipse(x,y-3,r*1.42,r*.36,'#faf0d0');
    for(let i=0;i<4;i++){g.ellipse(x,y-5-i*r*.09,r*(1-.025*i),r*.27,'#ae7649');
      g.ellipse(x-1,y-9-i*r*.09,r*(1-.025*i),r*.25,i===3?'#e5ba75':'#d79c62');}
    g.ellipse(x-10,y-r*.37,r*.24,r*.06,'#cc9562');
    g.poly([[x-12,y-r*.48],[x+6,y-r*.55],[x+18,y-r*.45],[x-1,y-r*.37]],'#fce2a2');
    if(portion)g.poly([[x+r*.7,y+1],[x+r*1.18,y-5],[x+r*1.30,y+3],[x+r*.86,y+12]],'#edc786','#a8815a',1);
  }
  // Locally bend a painted pose on a triangle grid while its surroundings stay pinned.
  // The edges have zero displacement and match the surrounding painted background exactly.
  function living(g,key,s,box,nudge,zoom=1.03,anchor=.5,facialZones=[]){
    const im=g.textures[key];if(!im)return false;
    const c=g.c,f=g.ease(s.p),fit=Math.max(1280/im.width,720/im.height)*(zoom+.05*f);
    const w=im.width*fit,h=im.height*fit,ox=(1280-w)*(anchor+.04*f),oy=(720-h)*.5;
    c.save();c.translate(ox,oy);c.scale(w,h);c.drawImage(im,0,0,1,1);
    const [x0,y0,x1,y1]=box,nx=6,ny=5,nodes=[];
    for(let j=0;j<=ny;j++){nodes[j]=[];
      for(let i=0;i<=nx;i++){
        const u=i/nx,v=j/ny,x=g.lerp(x0,x1,u),y=g.lerp(y0,y1,v);
        const envelope=Math.sin(pi*u)*Math.sin(pi*v),d=nudge(u,v,s.t);
        nodes[j][i]={x,y,X:x+d[0]*envelope,Y:y+d[1]*envelope};
      }}
    function triangle(a,b,d){
      const cx=b.x-a.x,cy=b.y-a.y,dx=d.x-a.x,dy=d.y-a.y,den=cx*dy-cy*dx;
      const e=b.X-a.X,ee=b.Y-a.Y,ff=d.X-a.X,fff=d.Y-a.Y;
      const A=(e*dy-ff*cy)/den,C=(cx*ff-dx*e)/den,B=(ee*dy-fff*cy)/den,D=(cx*fff-dx*ee)/den;
      c.save();c.beginPath();c.moveTo(a.X,a.Y);c.lineTo(b.X,b.Y);c.lineTo(d.X,d.Y);c.closePath();c.clip();
      c.transform(A,B,C,D,a.X-A*a.x-C*a.y,a.Y-B*a.x-D*a.y);
      const l=Math.min(a.x,b.x,d.x)-.001,t=Math.min(a.y,b.y,d.y)-.001,
        ww=Math.max(a.x,b.x,d.x)-l+.001,hh=Math.max(a.y,b.y,d.y)-t+.001;
      c.drawImage(im,l*im.width,t*im.height,ww*im.width,hh*im.height,l,t,ww,hh);c.restore();
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      let a=nodes[j][i],b=nodes[j][i+1],d=nodes[j+1][i],e=nodes[j+1][i+1];
      triangle(a,b,d);triangle(d,b,e);
    }
    // A finer patch can articulate the original painted jaw beneath its ink outline.
    // Its boundary follows the surrounding head mesh and stays fixed to the face.
    for(const {area,amount,offset} of facialZones){
      if(amount<=.03)continue;
      const sub=[];const [l,t,r,b]=area;
      for(let j=0;j<=4;j++){sub[j]=[];
        for(let i=0;i<=4;i++){
          const u=i/4,v=j/4,x=g.lerp(l,r,u),y=g.lerp(t,b,v);
          const bu=g.clamp((x-x0)/(x1-x0)),bv=g.clamp((y-y0)/(y1-y0));
          const whole=nudge(bu,bv,s.t),baseEnvelope=Math.sin(pi*bu)*Math.sin(pi*bv);
          const local=offset(u,v),jawEnvelope=Math.sin(pi*u)*Math.sin(pi*v)*amount;
          sub[j][i]={x,y,X:x+whole[0]*baseEnvelope+local[0]*jawEnvelope,
            Y:y+whole[1]*baseEnvelope+local[1]*jawEnvelope};
        }}
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        const a=sub[j][i],b=sub[j][i+1],d=sub[j+1][i],e=sub[j+1][i+1];
        triangle(a,b,d);triangle(d,b,e);
      }
    }
    c.restore();return true;
  }
  const shots={};
  shots[1]=(g,s)=>{
    if(s.t<1.35&&g.textures['night-flight']){
      living(g,'night-flight',s,[.40,.10,.99,.78],(u,v,t)=>[.003*Math.sin(t*4),-.015*Math.sin(t*5+u*2)*(1-v)],1.03,.76);
      g.shade();g.motes(s.t,'stars',.6);g.legend('四日目の夜');return;
    }
    sky(g,s,true,1.19,.56);
    const path=[[328,374],[534,407],[385,407],[385,252],[573,252],[573,405]],moves=['前','左','上','右','下'];
    const f=g.clamp((s.t-1.35)/(s.duration-1.35),0,.99999)*5,k=Math.floor(f),p=g.ease(f-k);
    const a=path[k],b=path[k+1],x=g.lerp(a[0],b[0],p),y=g.lerp(a[1],b[1],p);
    flag(g,328,374,33,s.t);g.stroke([...path.slice(0,k+1),[x,y]],'#e2e3ce9e',2,[4,8]);
    track(g,s,x,y-12*Math.sin(p*pi),1.00,k===1?-1:1,8.8);
    const bounce=Math.abs(Math.sin((f-k)*pi));die(g,879,350-65*bounce,62,1.07+p*pi*2,.55+p*pi*1.9,.03+p*.3);
    g.text(moves[k],879,428,30,'#fff1d1','center',g.serif,600);g.legend('四日目の夜');
  };
  shots[2]=(g,s)=>{
    sky(g,s,true,1.40,.33);const p=g.ramp(s.t,.55,3.05);
    for(const [x,y] of [[341,486],[381,499],[425,475],[469,493],[520,480]]){
      g.glow(x,y,23,14,'rgba(255,206,128,.85)');g.ellipse(x,y,2,2,'#ffe5ae');}
    track(g,s,587+138*p,366-360*p,1.36,1,8.2);
    const f=g.ramp(s.t,.88,s.duration-.19);g.feather(606+100*Math.sin(f*6.9)-78*f,244+351*f,57-10*f,-.49+f*4.8);
    if(s.t<2.6){g.c.save();g.c.globalAlpha=1-g.ramp(s.t,1.65,2.6);die(g,872,393-65*p,53,.45,.73,.23);g.text('上',874,458,25,'#fff1cc','center');g.c.restore();}
  };
  shots[3]=(g,s)=>{sky(g,s,false,1.07,.22);g.legend('七日目');if(s.p<.32)track(g,s,826-59*g.ease(s.p/.32),373,1.03,-1,5.4);
    else {sky(g,s,false,1.18,.7);closeActor(g,s,'blue_bird','right',.92,{floor:629,angle:.03});g.legend('七日目');}g.veil(s.t,.13);};
  shots[4]=(g,s)=>{sky(g,s,false,1.44,.14);closeActor(g,s,'blue_bird','left',1.01,{floor:660,angle:.055});die(g,492,534+2*Math.sin(s.t*1.6),58,.22,.42,-.25);g.veil(s.t,.15);};
  shots[5]=(g,s)=>{
    g.plate('night-sky',s.p,1.12,1.21,.36,.46,-.05,-.03);g.rect(0,0,1280,720,g.grad(0,0,1280,650,[[0,'#102a439c'],[.45,'#102b44bc'],[1,'#1b34464f']]));
    const t=g.ramp(s.t,.05,1.34),bounce=(1-t)*Math.abs(Math.sin(8.8*s.t));
    die(g,890+145*t,461-bounce*75,65,.28+(1-t)*4.7,.52+(1-t)*6.3,-.1);
    g.feather(978+28*Math.cos(s.t*.63),243+25*Math.sin(s.t*.71),133,-.3+.17*Math.sin(s.t));
    g.text('第 五 話',147,211,25,'#f0cf92','left',g.serif,600);
    g.stroke([[149,250],[205,250]],'#ead3a3',1.8);
    g.c.save();g.c.shadowBlur=12;g.c.shadowColor='#152c41';g.text('青い鳥は、',141,343,77,'#fff3d8','left',g.serif,600);
    g.text('かえれない',221,453,81,'#fff3d8','left',g.serif,600);g.c.restore();g.motes(s.t,'stars',.75);
  };
  shots[6]=(g,s)=>{village(g,s,s.p<.34?1.42:1.07,.08);g.legend('七日目');
    if(s.p>.28){g.actor('rabbit',918,590,1.73,7,s,{angle:-.025});g.actor('chick',578,591,1.45,2,s);}
    g.c.save();g.c.translate(397,304);g.c.rotate(-.045);g.rect(-62,-63,124,121,'#f6e4bb',3);g.rect(-62,-63,124,22,'#995a57',2);
    g.text('ルリの帰り',0,-52,13,'#fff0d3','center');for(let i=0;i<7;i++){const x=-40+(i%4)*25,y=-12+Math.floor(i/4)*37;g.text(String(i+1),x,y,15,'#69564a','center');
      if(i<6||s.t>.90)g.stroke([[x-7,y-7],[x+8,y+7]],'#b5615e',2);
      if(i<6||s.t>1.18)g.stroke([[x-7,y+7],[x+8,y-7]],'#b5615e',2);}
    g.c.restore();};
  shots[7]=(g,s)=>{village(g,s,1.24,.35);const alt=s.t>=startLine(s,1,s.duration*.45);
    if(!alt){g.actor('frog',442,623,2.17,2,s);g.actor('chick',964,665,2.1,7,s,{angle:.045});}
    else{g.actor('frog',242,724,2.1,3,s,{alpha:.82});g.actor('chick',787,626,2.62,7,s,{walk:.17});}};
  shots[8]=(g,s)=>{coast(g,s,1.05,.3);g.actor('penguin',833,581,1.28,4,s);g.feather(845,257,62,.31+.17*Math.sin(s.t*1.2));
    if(s.p>.57){g.c.save();g.c.globalAlpha=g.ramp(s.p,.57,.76);coast(g,s,1.49,.76);g.actor('penguin',863,801,2.48,4,s);g.feather(887,183,98,.46+.13*Math.sin(s.t*1.2));g.c.restore();}};
  shots[15]=(g,s)=>{village(g,s,1.27,.48);if(s.t<startLine(s,1,2.4)){g.actor('rabbit',232,560,1.27,2,s);g.actor('chick',434,559,1.1,7,s);g.actor('bear',867,642,2.48,1,s,{angle:.035});}
    else{closeActor(g,s,'penguin','right',1.06,{floor:700});g.actor('bear',274,609,1.4,3,s);}};
  shots[16]=(g,s)=>{const c=g.c;g.plate('night-sky',s.p,1.20,1.29,.36,.60);g.rect(0,0,1280,720,'#1426369d');
    c.save();c.translate(640,302);c.rotate(-.023+.012*s.p);g.ellipse(0,189,480,30,'#14263177');
    g.poly([[-481,-177],[-35,-162],[0,-148],[38,-162],[475,-181],[478,186],[35,196],[0,210],[-38,193],[-480,178]],'#dfcaa0','#bca57d',3);
    g.poly([[-469,-180],[-36,-168],[0,-151],[0,197],[-35,181],[-467,169]],'#f0e2bf');
    g.poly([[0,-151],[38,-168],[464,-178],[467,171],[36,185],[0,197]],'#f6edce');
    curve(g,[0,-146],[-8,-24],[8,94],[0,192],'#bbab89',2.3);
    g.text('“A drunk man will find',-233,-35,28,'#424943','center','Georgia,serif',500);
    g.text('his way home,',-234,14,37,'#424943','center','Georgia,serif',500);
    g.text('but a drunk bird may',235,-35,29,'#424943','center','Georgia,serif',500);
    g.text('get lost forever.”',232,14,38,'#424943','center','Georgia,serif',500);
    g.feather(331,105,88,.73);g.text('角谷静夫のことばとして伝わる',-225,112,17,'#7b705a','center',g.serif);c.restore();};
  shots[17]=(g,s)=>{village(g,s,1.33,.81);const a=g.ramp(s.t,0,.97);
    g.actor('penguin',930,635,1.82,7,s);g.actor('chick',329+254*a,609-10*Math.sin(pi*a),2.02,2,s,{angle:-.07+.06*a,walk:1-a});
    const tear=g.ramp(s.p,.42,.77);if(tear>0)g.ellipse(611,476+tear*23,2.4,4.6,'#c6e9f1');};
  shots[19]=(g,s)=>{coast(g,s,1.10,.17);g.actor('penguin',303,579,1.11,2,s);const k=g.ramp(s.t,0,.73);
    g.actor('bear',830,597-25*Math.sin(pi*k),1.78,k<.36?2:8,s,{angle:-.055*Math.sin(pi*k)});};
  shots[21]=(g,s)=>{const change=startLine(s,1,3.5);coast(g,s,s.t<change?1.27:1.42,s.t<change?.4:.76);
    if(s.t<change){g.actor('penguin',1021,714,2.00,5,s);g.actor('chick',424,617,2.51,2,s);}
    else{closeActor(g,s,'penguin','right',1.04,{floor:702,angle:-.045});g.feather(927,167,66,.72);}};
  shots[22]=(g,s)=>{if(!living(g,'memory-flight',s,[.10,.08,.61,.78],(u,v,t)=>[.005*Math.sin(t*2.1+u),-.013*Math.sin(t*2.2+u*4)*(1-v)],1.02,.29)){
      sky(g,s);g.actor('penguin',446+185*s.p,373,1.1,16,s,{air:true});}
    g.shade('#b9843515','#6f432c36');g.motes(s.t,'pollen',.64);g.legend('ピーの記憶');};
  shots[23]=(g,s)=>{sky(g,s,false,1.48,.69);g.rect(0,0,1280,720,g.grad(0,80,1100,650,[[0,'#5e7189a0'],[.46,'#9ba3a588'],[1,'#dbcdac98']]));
    const x=804-391*g.ease(s.p),y=332+58*Math.sin(s.p*4);
    g.actor('penguin',x,y,.91,7,{...s,mouths:{},line:null},{air:true,angle:-.05+.08*Math.sin(s.p*5.1)});
    const blade=Math.cos(s.t*18)*31;g.stroke([[x-blade,y-222],[x+blade,y-222]],'#a68557',5);
    g.veil(s.t,1.35);g.legend('ピーの記憶');};
  shots[24]=(g,s)=>{ice(g,s,1.19,.58);const fall=g.ramp(s.t,.1,s.duration*.50),b=1-g.ramp(s.p,.49,.68);
    const x=555+187*fall,y=g.lerp(160,539,fall*fall)-Math.abs(Math.sin((s.p-.5)*17))*28*(1-b)*(1-fall*.8);
    g.actor('penguin',x,y,1.06,13,s,{air:fall<1,angle:-.6+.56*fall});const f=g.ramp(s.p,.50,.78);
    g.stroke([[x+26+104*f,y-91+70*f],[x+58+115*f,y-104+76*f]],'#a78353',6);
    if(s.p>.50)g.veil(s.t*1.4,.68);
    g.glow(114,57,386,164,'rgba(16,40,58,.90)');
    g.legend('帰還確率　0.34');};
  shots[25]=(g,s)=>{ice(g,s,1.17,.47);const d=g.ramp(s.t,.65,s.duration*.91),x=473+367*d;
    groundFeet(g,x,548,s.t);g.actor('penguin',x,539,1.03,3,s,{walk:.52,tempo:5.1,angle:.028});
    g.stroke([[389,529],[424,520],[441,524]],'#986e4c',6);g.stroke([[417,522],[410,534]],'#7d604b',5);g.veil(s.t,.4);};
  shots[26]=(g,s)=>{coast(g,s,1.33,.24);closeActor(g,s,'penguin','left',1.015,{floor:691,angle:-.025});};
  shots[28]=(g,s)=>{coast(g,s,1.21,.6);g.actor('penguin',913,569,1.23,7,s);
    g.actor('rabbit',425,644,2.04,2,s,{angle:.037-.035*Math.sin(s.p*pi)});};
  shots[31]=(g,s)=>{
    const alt=s.t>=startLine(s,1,1.25);coast(g,s,alt?1.25:1.08,alt?.63:.24);
    if(!alt){
      g.actor('frog',337,565,2.00,8,s,{lift:9*Math.abs(Math.sin(s.t*7))});g.soundRings(406,401,s.t,'#f7eabd',150);
      g.actor('bear',754,571,1.77,8,s,{angle:.037*Math.sin(s.t*8)});
      drum(g,762,515,1.14,s.t);g.actor('chick',1056,547,1.17,2,s);horn(g,1082,453,.70,-.37);
    }else{
      g.actor('bear',270,552,1.47,8,s);drum(g,275,512,.95,s.t);
      g.actor('chick',829,634,2.77,2,s,{angle:-.075});horn(g,905,428,1.17,-.36);
      g.soundRings(1027,382,s.t,'#fff0ca',153);
    }
  };
  function drum(g,x,y,sc,t){
    const c=g.c;c.save();c.translate(x,y);c.scale(sc,sc);
    g.rect(-48,-8,96,67,'#a96152',7);g.ellipse(0,57,48,9,'#af7558');
    g.ellipse(0,-7,48,13,'#f2cf92','#9e7254',2);g.stroke([[-45,9],[-32,48],[-16,9],[0,48],[16,9],[31,48],[45,9]],'#f6cc99',3);
    for(let side of [-1,1]){
      const by=-14-(.5+.5*Math.sin(t*11+side*pi/2))*44;
      g.stroke([[side*57,-29],[side*22,by]],'#795742',5);g.ellipse(side*22,by,6,5,'#996f4e');
    }c.restore();
  }
  shots[32]=(g,s)=>{
    sky(g,s,false,1.18,.68);
    if(s.t<startLine(s,1,2.15)){track(g,s,773-58*s.p,414,1.27,-1,6.1);for(const x of [163,252,1040])g.soundRings(x,341,s.t+x*.002,'#f9e9b9',119);}
    else{closeActor(g,s,'blue_bird','right',.91,{floor:674,angle:-.045});g.veil(s.t,.18);}
  };
  shots[33]=(g,s)=>{
    sky(g,s,false,1.52,.78);closeActor(g,s,'blue_bird','right',1.03,{floor:691,angle:-.055});
    const hold=g.ramp(s.t,.04,.9);die(g,750,529-13*hold+2*Math.sin(s.t*1.8),65,-.23,.44,-.17);
  };
  shots[34]=(g,s)=>{
    coast(g,s,1.31,.48);g.actor('chick',286,573,1.22,2,s);
    closeActor(g,s,'penguin','right',.96,{floor:706,angle:-.02});
    // Pi's painted face looks left; the rolled leaf opens toward the sky.
    const t=g.ramp(s.t,.04,.55);horn(g,824,390+8*(1-t),1.13,pi+.46);g.soundRings(735,336,s.t,'#fff0b8',93);
  };
  shots[35]=(g,s)=>{
    if(s.p<.48){
      sky(g,s,false,1.24,.31);
      const dropped=g.ramp(s.t,startLine(s,0,.4)+.20,s.duration*.47);
      track(g,s,637+28*dropped,328+126*dropped,1.20,1,7.4);
      die(g,716+76*dropped,299+525*dropped*dropped,59-31*dropped,.31+dropped*7,.48+dropped*9,.22+dropped*4);
    }else{
      if(!living(g,'descent',s,[.14,.02,.90,.76],(u,v,t)=>[.003*Math.sin(t*2.5),.015*Math.sin(t*4-u*4)*(1-v)],1.13,.63))sky(g,s);
      g.shade();for(let i=0;i<9;i++){let x=58+i*161,y=(s.t*144+i*73)%780-100;g.stroke([[x,y],[x-21,y-42]],'#eaf4ee79',1.2);}
    }
  };
  shots[36]=(g,s)=>{
    ice(g,s,1.16,.62);const land=g.ramp(s.t,0,2.3),y=170+352*land;
    g.ellipse(705,523,12+38*land,3+4*land,'rgba(65,91,104,'+(.10+.15*land)+')');
    if(s.t<2.30)track(g,s,652+53*land,y,1.1,1,8.2);
    else g.actor('blue_bird',705,525,1.12,2,s,{noShadow:true,angle:.04*(1-g.ramp(s.t,2.3,2.7))});
    const q=g.ramp(s.t,2.3,2.95);if(q>0&&q<1)for(let i=0;i<13;i++){
      const sign=i%2?1:-1;g.ellipse(705+sign*(18+q*(31+i*3)),522-17*Math.sin(q*pi),3.8*(1-q),2.2*(1-q),'#edf7ee');
    }
  };
  shots[37]=(g,s)=>{
    if(s.t<2.35&&g.textures['yarn-knot']){
      living(g,'yarn-knot',s,[.08,.13,.92,.88],(u,v,t)=>[(.53-u)*.011*Math.sin(t*1.9),.006*Math.sin(t*2.5-u*3)],1.05,.52);
      g.shade();g.motes(s.t,'snow',.25);return;
    }
    ice(g,s,s.p<.47?1.22:1.08,.32);const knot=g.ramp(s.t,.3,2.55);
    if(s.p<.47){
      for(const [x,y,r] of [[159,489,43],[209,503,36],[123,520,39]])yarn(g,x,y,r);
      g.actor('penguin',767,546,1.68,7,s);
      g.actor('rabbit',492,548,1.65,2,s,{angle:.04});
      curve(g,[215,512],[322,544],[408,543],[466,535],'#a74660',3.3);
      curve(g,[466,535],[568,563],[665,523],[743,537],'#a74660',3.4);
      g.ellipse(744,537,18,4.7,null,'#aa4c66',3,-.09);
      curve(g,[741,537],[720-8*knot,514],[721,513],[741,536],'#ad4e64',3);
    }else{
      g.actor('rabbit',417,588,1.55,2,s);g.actor('penguin',783,581,1.43,7,s);
      for(const [x,y,r] of [[230,520,35],[188,537,39],[261,552,36]])yarn(g,x,y,r);
      curve(g,[228,545],[411,606],[636,573],[756,574],'#a74660',3);
    }
  };
  shots[38]=(g,s)=>{ice(g,s,1.18,.28);const u=g.ease(s.p),x=1074-768*u,y=553-113*u;
    curve(g,[1117,562],[1001,548],[x+149,y+22],[x+26,y-6],'#a74660',3.1);
    g.actor('penguin',x,y,1.23-.39*u,13,s,{noShadow:true,angle:-.045-.04*Math.sin(pi*u)});
    for(let i=0;i<5;i++)g.stroke([[x+60+i*8,y-20+i*4],[x+123+i*11,y-16+i*4]],'#b6d3d7a8',1.4);
    g.veil(s.t,.38+u*.4);};
  function compass(g,x,y,dx,dy){
    g.c.save();g.c.translate(x,y);
    g.ellipse(1,3,70,70,'#203c4cbb');g.ellipse(0,0,66,66,'#284b59cc','#e0d6b5',1.4);
    for(let i=0;i<16;i++){let a=i*pi/8;g.stroke([[Math.cos(a)*57,Math.sin(a)*57],[Math.cos(a)*61,Math.sin(a)*61]],'#dcd6b8bb',1);}
    g.stroke([[-42,0],[42,0]],'#91a5a7',1);g.stroke([[0,-40],[0,40]],'#91a5a7',1);
    if(Math.abs(dx)+Math.abs(dy)<.01){g.glow(0,0,39,39,'#f5d086cc');g.ellipse(0,0,6,6,'#ffdf93');}
    else{const mag=Math.hypot(dx,dy),f=Math.min(6.2,44/mag);arrow(g,0,0,dx*f,dy*f,'#f6dba2',2.3);}
    g.text('二人の差',0,-87,19,'#fff3d5','center',g.sans,600);g.c.restore();
  }
  shots[39]=(g,s)=>{
    ice(g,s,1.13,.41);const path=window.remakeWalk;const iMax=path.length-2;
    const f=g.clamp(s.p*1.04)*iMax,i=Math.floor(f),j=Math.min(iMax,i+1),q=g.ease(f-i);
    const bounds=path.flatMap(p=>p);const xs=bounds.map(p=>p[0]),ys=bounds.map(p=>p[1]);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const step=Math.min(64,625/Math.max(1,maxX-minX),263/Math.max(1,maxY-minY));
    const pos=([x,y])=>[595+(x-(minX+maxX)/2)*step,371+(y-(minY+maxY)/2)*step*.75];
    const terrain=g.ramp(s.p,.13,.245)*(1-g.ramp(s.p,.47,.55));
    g.rect(0,0,1280,720,'rgba(13,31,67,'+(.12+.74*terrain)+')');
    if(terrain>.25){g.c.save();g.c.globalAlpha=terrain*.93;g.motes(s.t,'stars',1,236);
      g.glow(935,130,39,39,'rgba(238,228,188,.36)');g.ellipse(935,130,12,12,'#e7e4ca');g.c.restore();}
    const actors=[];
    for(let k=0;k<2;k++){
      const a=path[i][k],b=path[j][k],point=[g.lerp(a[0],b[0],q),g.lerp(a[1],b[1],q)];
      const [x,y]=pos(point);const trace=path.slice(0,i+1).map(v=>pos(v[k]));
      g.stroke([...trace,[x,y]],k?'#477ea9':'#ac5770',3.6,[6,6]);
      // Keep both markers legible even when their paths cross in projection.
      g.ellipse(x,y,9,4,k?'#79badb':'#db8795');actors.push({k,x,y,point,flip:b[0]>a[0]});
    }
    for(const o of actors.slice().sort((a,b)=>a.y-b.y)){
      g.actor(o.k?'blue_bird':'penguin',o.x,o.y,o.k?.65:.52,o.k?(o.flip?3:5):13,s,{noShadow:true,flip:!o.k&&o.flip,walk:o.k?.42:0});
    }
    compass(g,1112,400,actors[1].point[0]-actors[0].point[0],actors[1].point[1]-actors[0].point[1]);
    yarn(g,158,490,43-32*s.p);g.legend(['昼','夜','雪','晴れ'][Math.min(3,Math.floor(s.p*4))]);
    if(s.p>.48&&s.p<.78)g.motes(s.t*2.1,'snow',1.55);
  };
  shots[40]=(g,s)=>{village(g,s,1.39,.15);
    let a=g.ramp(s.t,.01,2.6);yarn(g,465,515,34-18*a);
    curve(g,[468,528],[585,570],[850,556],[1220,548],'#a64e67',3.5);
    g.actor('chick',855,623,2.23,7,s,{angle:-.06});
  };
  shots[41]=(g,s)=>{ice(g,s,1.39,.6);const k=g.ramp(s.p,.29,.74);g.actor('penguin',761+42*k,592,1.55,7,s,{angle:.08*(1-k)});
    peg(g,554,533,1.2,k>.62);
    curve(g,[37,558],[238,546],[403,548],[553,500],'#a64e67',4.6);
    curve(g,[553,500],[603,510],[g.lerp(672,559,k),g.lerp(585,465,k)],[g.lerp(747,552,k),g.lerp(580,459,k)],'#a64e67',3.8);};
  shots[42]=(g,s)=>{ice(g,s,1.13,.72);const p=g.ease(s.p),x=847-571*p,y=561-154*p;
    peg(g,938,551,.80);curve(g,[1274,555],[1120,533],[1053,565],[938,509],'#a64e67',3);
    g.actor('penguin',x,y,1.28-.75*p,13,s,{noShadow:true,alpha:1-.43*p,angle:-.09});g.veil(s.t,.56+.53*p);};
  shots[43]=(g,s)=>{
    ice(g,s,1.29,.56);
    const hit=Math.min(.43,Math.max(.22,startLine(s,0,.46)-.06)),q=g.ramp(s.t,0,hit),bounce=Math.sin(g.clamp((s.t-hit)/.54)*pi);
    const x=g.lerp(445,623,q)-18*bounce,xx=g.lerp(904,706,q)+19*bounce;
    g.actor('penguin',x,572-3*bounce,1.49,s.t<hit?3:2,s,{angle:-.065*bounce});
    g.actor('blue_bird',xx,548-13*bounce,1.37,s.t<hit?5:7,s,{angle:.08*bounce});
    compass(g,1101,432,q>=1?0:2*(1-q),0);
    if(s.t>=hit&&s.t<hit+.55){const z=(s.t-hit)/.55;g.c.save();g.c.globalAlpha=1-z;
      for(let i=0;i<6;i++){let ang=pi+i*pi/5;g.stroke([[681+(17+14*z)*Math.cos(ang),381+(17+14*z)*Math.sin(ang)],[681+(29+28*z)*Math.cos(ang),381+(29+28*z)*Math.sin(ang)]],'#f8e6b8',2.4);}g.c.restore();}
  };
  shots[44]=(g,s)=>{if(!living(g,'reunion',s,[.21,.05,.75,.84],(u,v,t)=>{
      const breath=Math.sin(t*2.8),sob=Math.sin(t*7.9)*Math.exp(-t*.55);
      const speech=s.mouths?.blue_bird||0, chest=Math.exp(-((u-.60)**2/.037+(v-.61)**2/.070));
      return [(.55-u)*.014*(.5+.5*breath)-.003*speech*chest,(.005*breath+.009*sob)*(1-v)+.009*speech*chest];
    },1.08,.49,[{area:[.466,.426,.510,.483],amount:s.mouths?.blue_bird||0,offset:(u,v)=>[-.0015*(1-u),.012*v]}])){
      ice(g,s);g.actor('penguin',646,576,1.77,2,s);g.actor('blue_bird',717,577,1.58,7,s);}
    g.shade();g.motes(s.t,'snow',.62);};
  shots[45]=(g,s)=>{ice(g,s,1.13,.47);const a=g.ramp(s.t,0,s.duration*.72),x=344+276*a;
    peg(g,879,543,1.01);curve(g,[880,485],[1001,528],[1088,510],[1267,538],'#a84b63',3.8);
    g.actor('penguin',x,563,1.22,3,s,{walk:1-.82*a,tempo:6.8});g.actor('blue_bird',x+104,561,1.14,3,s,{walk:1-.73*a,tempo:7.2});
    if(s.p<.45)g.veil(s.t,.65-.6*s.p);};
  shots[46]=(g,s)=>{sunset(g,s,1.15);g.actor('bear',284,534,1.03,2,s);g.actor('frog',1044,524,.91,7,s);
    g.actor('rabbit',811,585,1.58,7,s);g.actor('chick',442,562,1.14,2,s);
    g.poly([[376,544],[783,529],[938,605],[276,622]],'#ba7c77');for(let i=0;i<7;i++)g.stroke([[390+55*i,549],[345+65*i,606]],'#e1ba994f',9);
    pancakes(g,617,574,70,true);};
  shots[47]=(g,s)=>{sunset(g,s,1.13);let a=g.ease(s.p),x=813-188*a,y=397+96*a;
    g.actor('chick',284,720,2.59,4,s,{angle:-.045});curve(g,[496,593],[651,500],[x-33,y+18],[x,y-1],'#a44c61',2.4);
    g.actor('penguin',x+71,y,.55+.30*a,3,s,{walk:.72,flip:true,tempo:6.8});g.actor('blue_bird',x-5,y,.56+.29*a,7,s,{walk:.60});};
  shots[48]=(g,s)=>{sunset(g,s,1.14);const q=g.ramp(s.t,.1,1.12),friends=g.ramp(s.t,startLine(s,1,1.48)-.2,2.26);
    const cast=[['rabbit',301,520,1.08,2],['bear',410,539,1.14,2],['frog',277,558,1.04,2],['chick',487,571,1.08,2],['penguin',944,544,1.14,7]];
    for(const [r,x,y,k,pos] of cast){
      const xx=g.lerp(x,x<600?x+106:x-59,friends);
      g.actor(r,xx,y-13*Math.sin(friends*pi),k,friends>.29?8:pos,s,{walk:(friends>0&&friends<1)?.72:0});
    }
    const x=g.lerp(891,668,q);g.actor('blue_bird',x,543-58*Math.sin(pi*q),1.18,q<.93?5:8,s,{walk:1-q});
    g.motes(s.t,'pollen',.9);};
  shots[49]=(g,s)=>{sunset(g,s,1.25);const answer=s.t>=startLine(s,1,s.duration*.64);
    if(!answer){g.actor('penguin',1029,641,1.68,7,s);
      closeActor(g,s,'blue_bird','left',.83,{floor:649,angle:.005});}
    else{g.actor('blue_bird',373,580,1.37,2,s);closeActor(g,s,'penguin','right',1.00,{floor:689,angle:.028});
      const f=s.t-startLine(s,1,s.duration*.64);if(f>.2&&f<2.1){g.c.save();g.c.globalAlpha=.56*Math.sin((f-.2)/1.9*pi);
        g.c.beginPath();g.c.ellipse(906,62,49,9,-.12,.5+f*2,2.7+f*2);g.c.strokeStyle='#f5da99';g.c.lineWidth=2;g.c.stroke();g.c.restore();}}
  };
  shots[50]=(g,s)=>{
    const bird=s.mouths?.blue_bird||0,bear=s.mouths?.bear||0;
    if(!living(g,'supper',s,[.12,.14,.99,.85],(u,v,t)=>{
      const peck=Math.exp(-((u-.468)**2/.015+(v-.36)**2/.056));
      const laugh=Math.exp(-((u-.860)**2/.011+(v-.42)**2/.089));
      return [.0013*Math.sin(t*3+u*11)-.009*peck*bird,
        .005*Math.sin(t*3+u*14)*(1-v)+.009*peck*bird-.006*laugh*bear];
    },1.03,.49,[{area:[.490,.369,.545,.446],amount:bird,offset:(u,v)=>[-.006*(1-u),.014*v]},
      {area:[.839,.371,.884,.446],amount:bear,offset:(u,v)=>[0,.014*v]}])){
      sunset(g,s);g.actor('bear',374,582,1.52,8,s);g.actor('blue_bird',749,534,1.46,8,s);pancakes(g,627,561,74,true);}
    g.shade();g.motes(s.t,'pollen',.80);
  };
  shots[52]=(g,s)=>{
    ice(g,s,1.13,.47);const c=g.c;
    const cracks=[[[0,497],[167,470],[224,481],[322,438],[439,449],[555,411],[655,425],[743,391],[854,396]],
      [[322,438],[288,395],[323,371],[346,330]],[[439,449],[415,497],[449,528],[391,601]],[[655,425],[701,461],[672,507]]];
    for(let j=0;j<cracks.length;j++){const a=cracks[j],f=g.ramp(s.p,j*.08,.39+j*.07)*(a.length-1),i=Math.floor(f),b=a[Math.min(i+1,a.length-1)];
      const last=[g.lerp(a[i][0],b[0],f-i),g.lerp(a[i][1],b[1],f-i)];g.stroke([...a.slice(0,i+1),last],'#567c88',2.4);}
    const split=g.ramp(s.p,.27,.56);
    g.poly([[199,484],[322,438],[438,449],[556,411],[655,425],[738,394],[654,425+14*split],[557,414+15*split],[438,451+21*split],[324,440+17*split]],'#547c8d');
    const sink=g.ramp(s.p,.51,.64);
    if(sink<1)g.poly([[431,447+sink*14],[461,436+sink*14],[499,437+sink*14],[476,451+sink*14],[449,461+sink*13]],'#d4edef','#88aeb9',1.2);
    else{const z=g.ramp(s.p,.63,.86);if(z<1){c.save();c.globalAlpha=1-z;g.ellipse(469,452,6+59*z,3+11*z,null,'#e3f6ed',2);c.restore();}}
    g.actor('bear',898,557,1.24,8,s);g.actor('chick',1081,559,1.06,8,s);
    g.glow(198,75,850,240,'rgba(13,35,48,.95)');g.glow(428,103,467,141,'rgba(14,32,46,.64)');
    g.legend('次回　最終話');g.c.save();g.c.shadowColor='#253544';g.c.shadowBlur=4;
    g.text('ほとんど確実に、ともだち',79,135,37,'#fff2d3','left',g.serif,600);g.c.restore();
  };
  window.drawRemakeScene=(g,shot,s)=>{const draw=shots[shot.shot];if(!draw)throw Error('Unstaged shot '+shot.shot);draw(g,s);};
})();
