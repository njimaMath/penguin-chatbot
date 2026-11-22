/* Episode four uses the original model sheets and episode one's paper stage. */
(() => {
  'use strict';
  const W=1280, H=720, tau=2*Math.PI;
  const ink='#584932', cream='#fff0ca', wood='#b98250';
  const pictures={}, elders={}, sadRabbits={};
  let night, twilight;
  const clip=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clip(x);return x*x*(3-2*x);};
  const phase=(x,a,b)=>ease((x-a)/(b-a));
  const mix=(a,b,x)=>a+(b-a)*x;
  function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function crop(image){
    const c=surface(image.width,image.height), k=c.getContext('2d',{willReadFrequently:true});
    k.drawImage(image,0,0);
    const data=k.getImageData(0,0,c.width,c.height); let l=c.width,r=0,t=c.height,b=0;
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      const a=(y*c.width+x)*4+3;
      if(data.data[a]<22){data.data[a]=0;continue;}
      if(data.data[a]>120){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
    }
    k.putImageData(data,0,0);const out=surface(r-l+1,b-t+1);
    out.getContext('2d').drawImage(c,l,t,out.width,out.height,0,0,out.width,out.height);
    return out;
  }
  function specialRabbit(im,pose,sad){
    const c=surface(im.width,im.height), k=c.getContext('2d',{willReadFrequently:true});
    const w=c.width,h=c.height;
    if(sad){
      const base=Math.round(h*.325), mid=Math.round(w*.48);
      for(let y=0;y<base;y++){
        const u=1-y/base,off=12*u*u;
        k.drawImage(im,0,y,mid,1,4*u*u,y+off,mid,1.6);
        k.drawImage(im,mid,y,w-mid,1,mid-3*u*u,y+off,w-mid,1.6);
      }
      k.drawImage(im,0,base,w,h-base,0,base,w,h-base);
    }else{
      k.drawImage(im,0,0);
      const pix=k.getImageData(0,0,w,h);
      for(let j=0;j<pix.data.length;j+=4){
        const r=pix.data[j],g=pix.data[j+1],b=pix.data[j+2];
        if(r-g<9 || r<66 || !pix.data[j+3])continue;
        const l=.37*r+.42*g+.21*b, amt=Math.min(1,(r-g-9)/17);
        pix.data[j]=mix(r,l*.91+20,amt);pix.data[j+1]=mix(g,l*.91+12,amt);pix.data[j+2]=mix(b,l*.93+18,amt);
      }k.putImageData(pix,0,0);
    }
    k.save();k.scale(w,h);k.lineCap='round';k.lineJoin='round';
    const xy=pose===2?[[.495,.48],[.844,.46]]:[[.205,.482],[.568,.478]];
    for(const [idx,[x,y]] of xy.entries()){
      const lift=sad?(idx?-.018:.018):0;
      k.beginPath();k.moveTo(x-.055,y-.077-lift);k.quadraticCurveTo(x,y-.096,x+.058,y-.080+lift);
      k.strokeStyle=sad?'#9b6776':'#80767c';k.lineWidth=sad?.018:.029;k.stroke();
    }
    if(!sad){
      const mx=pose===2?.705:.365;
      for(const sign of [-1,1]){
        k.beginPath();k.moveTo(mx+sign*.015,.562);
        k.bezierCurveTo(mx+sign*.066,.541,mx+sign*.094,.580,mx+sign*.146,.568);
        k.bezierCurveTo(mx+sign*.105,.619,mx+sign*.060,.594,mx+sign*.013,.581);
        k.fillStyle='#e2ddd2';k.fill();k.lineWidth=.009;k.strokeStyle='#8d8180';k.stroke();
      }
      k.beginPath();k.moveTo(.19,.69);k.quadraticCurveTo(.48,.734,.77,.68);
      k.lineTo(.73,.729);k.quadraticCurveTo(.45,.776,.18,.726);k.closePath();
      k.fillStyle='#6a8290';k.fill();k.lineWidth=.013;k.strokeStyle='#43575d';k.stroke();
      k.beginPath();k.moveTo(.28,.729);k.lineTo(.29,.815);k.lineTo(.39,.793);k.lineTo(.359,.741);k.fill();k.stroke();
    }
    k.restore();return c;
  }
  function twilightMeadow(im,dark){
    const c=surface(im.width,im.height),k=c.getContext('2d',{willReadFrequently:true});
    k.drawImage(im,0,0);
    const d=k.getImageData(0,0,c.width,c.height);
    for(let y=0;y<c.height;y++){
      const grad=1-y/c.height;
      for(let x=0;x<c.width;x++){
        const i=4*(y*c.width+x),r=d.data[i],g=d.data[i+1],b=d.data[i+2];
        if(dark){
          d.data[i]=14+r*.21+b*.045;d.data[i+1]=22+g*.28;d.data[i+2]=42+b*.37+grad*10;
        }else{
          d.data[i]=31+r*.74+grad*12;d.data[i+1]=18+g*.65;d.data[i+2]=36+b*.63;
        }
      }
    }k.putImageData(d,0,0);return c;
  }
  function dimCottage(im,night){
    const c=surface(660,440),k=c.getContext('2d',{willReadFrequently:true});
    k.drawImage(im,0,0,c.width,c.height);const d=k.getImageData(0,0,c.width,c.height);
    for(let i=0;i<d.data.length;i+=4){
      d.data[i]=d.data[i]*(night?.49:.75)+(night?13:14);
      d.data[i+1]=d.data[i+1]*(night?.56:.74)+(night?19:12);
      d.data[i+2]=d.data[i+2]*(night?.68:.81)+(night?30:17);
    }k.putImageData(d,0,0);return c;
  }
  async function prepare(load){
    await Promise.all([
      ...['cottage','moon-ridge'].map(async file=>pictures[file]=await load('/story/story4/art/'+file+'.png')),
      ...[2,7].map(async pose=>{
        const im=crop(await load('/characters/rabbit/0'+pose+'.png'));
        elders[pose]=specialRabbit(im,pose,false);sadRabbits[pose]=specialRabbit(im,pose,true);
      }),
      load('/production/art/meadow.png').then(im=>{night=twilightMeadow(im,true);twilight=twilightMeadow(im,false);})
    ]);
    pictures.cottageDusk=dimCottage(pictures.cottage,false);
    pictures.cottageNight=dimCottage(pictures.cottage,true);
  }
  function lantern(g,x,y,r,on=1,t=0){
    const k=g.ctx; const a=clip(on);
    k.save(); k.translate(x,y);
    if(a>0){
      const rad=r*2.35,glow=k.createRadialGradient(0,0,r*.14,0,0,rad);
      glow.addColorStop(0,'rgba(255,211,116,'+(.29*a)+')');glow.addColorStop(.45,'rgba(255,201,102,'+(.15*a)+')');glow.addColorStop(1,'rgba(255,201,95,0)');
      k.fillStyle=glow;k.fillRect(-rad,-rad,rad*2,rad*2);
    }
    k.scale(r,r);k.lineJoin='round';k.lineCap='round';
    k.beginPath();k.moveTo(-.38,-.8);k.bezierCurveTo(-.5,-1.73,.53,-1.71,.38,-.8);
    k.strokeStyle='#63553c';k.lineWidth=.089;k.stroke();
    const gradient=k.createLinearGradient(-1,0,1,0);
    const color=(low,high)=>'rgb('+low.map((v,i)=>Math.round(mix(v,high[i],a))).join(',')+')';
    gradient.addColorStop(0,color([85,88,76],[220,154,66]));gradient.addColorStop(.42,color([132,133,111],[255,239,167]));
    gradient.addColorStop(.63,color([131,127,104],[255,230,150]));gradient.addColorStop(1,color([89,91,78],[216,142,68]));
    k.beginPath();k.moveTo(-.49,-.9);k.bezierCurveTo(-1.03,-.57,-1.04,.48,-.53,.85);
    k.quadraticCurveTo(0,1,.53,.85);k.bezierCurveTo(1.04,.47,1.03,-.57,.49,-.9);k.closePath();
    k.fillStyle=gradient;k.fill();k.strokeStyle=a>.4?'#8b663c':'#5b5c4c';k.lineWidth=.055;k.stroke();
    for(const v of [-.52,-.12,.30,.63]){
      const half=.84-.28*v*v;k.beginPath();k.moveTo(-half,v);k.quadraticCurveTo(0,v+.09,half,v-.02);
      k.strokeStyle='rgba(111,86,55,.35)';k.lineWidth=.036;k.stroke();
    }
    k.fillStyle='#796043';k.fillRect(-.50,-.96,1,.13);k.fillRect(-.49,.84,.98,.11);
    k.restore();
  }
  function ground(g,role,x,y,lens,pose=1,options={}){
    const depth=(y-277)/(565-277);
    g.actor(role,x,y,g.modelHeight(role)*lens*depth,pose,options);
  }
  function elder(g,x,y,lens,pose,angle=0){
    ground(g,'rabbit',x,y,lens,pose,{model:elders[pose],voiceRole:'elder',angle});
  }
  function cane(g,x,y,h,angle){
    const k=g.ctx;k.save();k.translate(x,y);k.rotate(angle);k.scale(h,h);
    const path=new Path2D('M0 0 Q .006 -.40 -.04 -.83 Q -.058 -1.04 .095 -1.01 Q .205 -.99 .165 -.88 Q .133 -.84 .108 -.88');
    k.lineCap='round';k.strokeStyle='#4e452f';k.lineWidth=.078;k.stroke(path);
    k.strokeStyle='#ad7950';k.lineWidth=.045;k.stroke(path);k.restore();
  }
  function nightSky(g,f,light=false){
    const k=g.ctx, im=light?twilight:night,zoom=1.028+.017*f.p;
    k.drawImage(im,-(zoom-1)*W*.48,-(zoom-1)*H*.44,W*zoom,H*zoom);
    if(!light){
      for(let i=0;i<26;i++){
        const x=326+(i*59%884),y=20+i*31%185;
        k.globalAlpha=.18+.23*(.5+.5*Math.sin(f.t*.8+i));
        g.oval(x,y,i%4===0?2.1:1.2,i%4===0?2.1:1.2,'#fff3ca');
      }k.globalAlpha=1;
    }
  }
  function pennants(g,t,onlySides=false){
    const k=g.ctx,colors=['#ceb26d','#bd7c65','#7d9d90','#9eafbc'];
    k.beginPath();k.moveTo(-51,30);k.quadraticCurveTo(592,135,1340,43);
    k.strokeStyle='#756246';k.lineWidth=2.8;k.stroke();
    for(let i=0;i<16;i++){
      if(onlySides&&i>3&&i<12)continue;
      const x=-20+90*i, u=(x+51)/1391,y=(1-u)*(1-u)*30+2*(1-u)*u*135+u*u*43;
      g.poly([[x-15,y],[x+16,y+1],[x+2*Math.sin(t*1.6+i),y+23]],colors[i%4]);
    }
  }
  const homes=[];
  for(const [row,x0,y,w,gap] of [[0,121,347,129,195],[1,148,482,179,193]]){
    const shift=[-11,12,-6,8,-9,8],level=row?[9,-12,4,-15,8,-4]:[4,-8,10,-7,5,11];
    for(let i=0;i<6;i++)homes.push({x:x0+i*gap+shift[i],y:y+level[i],w:w+[2,9,-7,4,-5,2][i],flip:(i+row)%2===1});
  }
  function house(g,h,lit,t,dark=false){
    const k=g.ctx,w=h.w,ht=w*2/3;
    k.save();k.translate(h.x,h.y);if(h.flip)k.scale(-1,1);
    g.oval(0,-1,w*.38,ht*.055,'rgba(47,46,36,.20)');
    k.drawImage(dark?pictures.cottageNight:pictures.cottageDusk,-w/2,-ht,w,ht);
    const wx=-w*.268,wy=-ht*.447,ww=w*.187,wh=ht*.236;
    k.fillStyle='rgba(28,36,43,.65)';k.fillRect(wx,wy,ww,wh);
    if(lit>0){k.fillStyle='rgba(250,185,84,'+(.91*lit)+')';k.fillRect(wx,wy,ww,wh);}
    for(const q of [1/3,2/3])g.line([[wx+ww*q,wy],[wx+ww*q,wy+wh]],'#69604a',Math.max(.8,w*.009));
    g.line([[wx,wy+wh*.5],[wx+ww,wy+wh*.5]],'#69604a',Math.max(.8,w*.008));
    const x=w*.008,y=-ht*.35,r=w*.085;
    g.line([[x,-ht*.60],[x,y-r*1.2]],'#5e503a',Math.max(.9,r*.08));
    lantern(g,x,y,r,lit,t);k.restore();
  }
  function eventSign(g){
    const k=g.ctx;k.save();k.translate(638,88);k.rotate(-.012);
    g.poly([[-176,-24],[171,-27],[162,28],[-167,27]],'#faf0cf','#927957',1.8);
    g.text('ご先祖さまの日',0,1,31,'#38574b','"UD Digi Kyokasho N-R","Yu Mincho",serif','center');k.restore();
  }
  const originalLights=[0,2,4,7,10], newLights=[5,8,1,9,3,6,11];
  function village(g,f,fill){
    nightSky(g,f,!fill);pennants(g,f.t);if(!fill)eventSign(g);
    const k=g.ctx;
    k.save();k.beginPath();k.moveTo(635,299);
    k.bezierCurveTo(521,371,809,386,657,456);k.bezierCurveTo(563,510,448,577,298,721);
    k.lineTo(173,721);k.bezierCurveTo(391,563,564,505,649,452);
    k.bezierCurveTo(798,380,525,370,635,299);
    k.fillStyle=fill?'rgba(158,142,120,.13)':'rgba(203,164,119,.20)';k.fill();
    k.restore();
    for(const [i,h] of homes.entries()){
      const idx=newLights.indexOf(i);let light=originalLights.includes(i)?1:0;
      if(fill&&idx>=0)light=phase(f.p,.10+idx*.105,.17+idx*.105);
      house(g,h,light,f.t,fill);
    }
    if(!fill){ground(g,'rabbit',118,629,.89,2);return;}
    for(const [i,x,y] of [[0,216,515],[1,566,527],[2,911,521]]){
      const move=phase(f.p,.06+i*.08,.76+i*.06),hop=Math.abs(Math.sin(move*Math.PI*3))*(1-move)*5;
      const xx=x+60*move;
      ground(g,'rabbit',xx,y-hop,.77,i===1?7:2);lantern(g,xx+(i===1?-15:14),y-26-hop,9,1,f.t);
    }
  }
  function scroll(g,x,y,w,h,progress){
    const k=g.ctx,u=.18+.82*ease(progress), visible=w*u, left=x-w/2;
    k.save();k.translate(left,y);k.rotate(-.037);
    g.box(5,9,visible,h,5,'rgba(64,48,31,.20)');
    g.box(0,0,visible,h,4,'#f6e5b9','#a59065',2);
    k.save();k.beginPath();k.rect(8,4,Math.max(0,visible-20),h-8);k.clip();
    const nodes=[[.51,.12],[.27,.39],[.68,.40],[.12,.66],[.35,.64],[.60,.64],[.82,.62],[.08,.83],[.62,.84]];
    for(const [i,j] of [[0,1],[0,2],[1,3],[1,4],[2,5],[2,6],[3,7],[5,8]]){
      const a=nodes[i],b=nodes[j];g.line([[a[0]*w,a[1]*h],[b[0]*w,b[1]*h]],'#887756',2.7);
    }
    for(let i=0;i<nodes.length;i++){const [xx,yy]=nodes[i];g.oval(xx*w,yy*h,5.5,5.5,i>5?'#ae755d':'#829879');}
    k.restore();g.box(visible-10,-3,18,h+7,5,'#d7bb87','#957b53',2);k.restore();
  }
  function table(g){
    g.poly([[168,506],[940,506],[1111,625],[63,625]],'#e7d9aa','#a99270',2);
    const k=g.ctx;k.save();k.beginPath();k.moveTo(169,506);k.lineTo(940,506);k.lineTo(1111,625);k.lineTo(63,625);k.closePath();k.clip();
    for(let i=-3;i<16;i++){g.line([[i*83,505],[(i-6)*150+836,628]],'#cbac8e',1.7);}
    for(let i=1;i<5;i++){const y=506+i*i*4.5;g.line([[0,y],[1190,y]],'#c9af91',1.6);}k.restore();
  }
  function token(g,x,y,r,leaf,flip=1){
    const k=g.ctx;k.save();k.translate(x,y);k.scale(1,Math.max(.08,Math.abs(flip)));
    g.oval(0,3,r,r*.78,'#a27349',ink,2.6);g.oval(0,0,r,r*.77,'#efc892',ink,2.6);
    g.oval(0,0,r*.82,r*.60,null,'#b5895d',1.1);
    k.rotate(.55);const q=r/28;k.scale(q,q);
    if(!leaf){
      k.beginPath();k.moveTo(-3,-5);k.bezierCurveTo(-15,-7,-10,5,-1,15);k.quadraticCurveTo(9,-1,5,-5);k.closePath();k.fillStyle='#cf8244';k.fill();k.strokeStyle='#815d3c';k.lineWidth=1.5;k.stroke();
    }
    for(let i=-1;i<2;i++){k.save();k.translate(0,leaf?11:-4);k.rotate(i*.48);k.beginPath();k.moveTo(0,0);k.quadraticCurveTo(-10,-10,0,leaf?-25:-12);k.quadraticCurveTo(8,-9,0,0);k.fillStyle='#718d59';k.fill();k.restore();}
    k.restore();
  }
  function game(g,f,n){
    g.backdrop('meadow',f.p,f.t,n);pennants(g,f.t,true);table(g);
    const at={frog:321,bear:600,chick:862};
    const needle=n===11?'frog':n===12?'bear':n===13?'chick':'';
    const beat=n>=11?phase(f.t,.13,1.14):0;
    for(const [role,x] of Object.entries(at)){
      const toss=role===needle?Math.sin(Math.PI*beat):0;
      const pose=role==='frog'?2:role==='bear'?1:7;
      ground(g,role,x,510-toss*4,2.12,pose,{angle:role===needle?-.045*toss:0});
    }
    for(const [role,x] of Object.entries(at)){
      const active=role===needle, xx=x+(active?Math.sin(Math.PI*beat)*31:0), yy=548-(active?Math.sin(Math.PI*beat)*148:0);
      if(active)g.oval(xx,552,22*(1-.45*Math.sin(Math.PI*beat)),4,'rgba(78,61,40,.17)');
      token(g,xx,yy,26,active&&n!==11&&beat>.37,active?Math.cos(beat*3*tau):.85);
    }
    if(n===9){
      token(g,1005,571,21,true,.75);
      const t=f.lineStarts?.[2]??f.duration*.65;if(f.t>t){g.ctx.save();g.ctx.globalAlpha=phase(f.t,t,t+.65)*.57;g.oval(1005,571,37,18,null,'#967e57',1.7);g.ctx.restore();}
    }
  }
  function shutter(g,f){
    nightSky(g,f,true);
    const k=g.ctx;k.drawImage(pictures.cottage,566,90,722,481);
    const shake=(Math.sin(f.t*39)+.35*Math.sin(f.t*64))*Math.exp(-Math.pow((f.t-1.05)/.47,2));
    k.save();k.translate(750,406);k.rotate(.02+.025*shake);
    g.poly([[-43,-43],[-4,-46],[-4,43],[-42,40]],'#998469','#615343',3);
    for(let i=0;i<4;i++)g.line([[-39,-34+i*19],[-9,-37+i*19]],'#6d604b',1.6);k.restore();
    ground(g,'rabbit',418,566,2.05,2,{model:sadRabbits[2]});
  }
  function littleMarks(g,x,y,color){
    for(const [i,[a,b]] of [[0,[-15,-14]],[1,[-3,-22]],[2,[9,-15]]]){
      g.line([[x+a*.55,y+b*.5],[x+a,y+b]],color,i===1?4:3);
    }
  }
  function friends(g,f,n){
    g.backdrop('meadow',f.p,f.t,n);
    const nod=-.027*Math.sin(f.t*1.65);
    ground(g,'chick',448,554,2.08,2,{angle:n===10?-.046:nod});
    ground(g,'penguin',789,566,1.83,7,{angle:n===10?.024:-.013});
    if(n===10&&f.t<1.4)littleMarks(g,523,325,'#ab8050');
  }
  function projection(g,f){
    nightSky(g,f);
    const k=g.ctx;k.save();
    g.poly([[180,61],[1101,65],[1116,579],[169,585]],'#334b51','#8a8063',3);
    g.line([[168,60],[1112,63]],'#765e46',8);g.line([[159,586],[1128,580]],'#765e46',7);
    k.restore();
    if(f.shot===14)ground(g,'rabbit',87,557,1.08,2);
    else ground(g,'chick',87,557,1.44,2);
    ground(g,'penguin',1189,555,1.14,7);
  }
  function lanternHold(g,f,role,x,y,lens,pose,r,lit,model){
    ground(g,role,x,y,lens,pose,model?{model}:{});
    const h=g.modelHeight(role)*lens*(y-277)/288,side=pose===7?-1:1;
    const lx=x+side*h*(role==='rabbit'?.21:.34),ly=y-h*.27;
    lantern(g,lx,ly,r,lit,f.t);
  }
  function garden(g,f){
    g.backdrop('meadow',f.p,f.t,f.shot);
    const k=g.ctx;k.save();
    g.poly([[116,497],[872,476],[1187,601],[63,607]],'#bc9b71','#8c7659',2);
    for(let row=0;row<4;row++){
      const yy=505+row*25;g.line([[123-row*9,yy],[894+row*60,yy-7]],'#997952',3.5);
      for(let i=0;i<9;i++){
        const x=173+i*85+row*13,v=yy-4;
        for(let j=-1;j<=1;j++){
          k.save();k.translate(x,v);k.rotate(j*.56+Math.sin(f.t*1.4+i+row)*.055);
          g.oval(0,-6.5,2.9,8.2,'#6b8b54');k.restore();
        }
      }
    }k.restore();
    ground(g,'frog',266,483,1.61,2);ground(g,'bear',495,496,1.74,2);
    ground(g,'chick',736,477,1.72,7);ground(g,'rabbit',952,502,1.65,7);
    const a=.44+.27*Math.sin(f.t*2.1);
    k.save();k.translate(549,437);k.rotate(a);
    g.line([[0,-35],[0,81]],'#70593e',7);g.poly([[-8,79],[21,78],[35,91],[-8,92]],'#6c7469','#536056',2);k.restore();
    k.save();k.translate(304,451);k.rotate(-.11);
    g.box(-20,-6,34,24,5,'#99ae9e','#647e73',2);g.poly([[10,1],[32,-12],[35,-9],[15,12]],'#9cae9e','#647e73');k.restore();
    for(let i=0;i<11;i++){const q=(f.t*.84+i/11)%1;g.line([[339+32*q+i%3*3,436+61*q*q],[341+32*q+i%3*3,440+61*q*q]],'#acd1d2',1.7);}
  }
  function ridge(g,f){
    const k=g.ctx,zoom=1.02+.012*f.p;
    k.drawImage(pictures['moon-ridge'],-12-4*f.p,-5,W*zoom,H*zoom);
    const floor=628, lens=1.32;
    ground(g,'penguin',847,floor,lens,5,{angle:-.036});
    for(let i=0;i<4;i++)g.line([[713+i*11,640],[718+i*11,625]],'#b3a889',2.5);
    if(f.shot===38){
      const end=f.lineStarts?.[0]??f.duration*.57,u=phase(f.t,.12,Math.max(.95,end-.17));
      const perchX=845,perchY=floor-g.modelHeight('penguin')*lens*(floor-277)/288+5;
      const x=mix(608,perchX,u)+Math.sin(u*tau*1.9)*45*(1-u),y=mix(77,perchY,u)+8*Math.sin(u*tau);
      k.save();k.translate(x,y);k.rotate(.67+Math.sin(u*tau*1.5)*.81);
      k.beginPath();k.moveTo(0,15);k.bezierCurveTo(-13,-2,-8,-20,3,-32);k.quadraticCurveTo(15,-4,0,15);
      k.fillStyle='#75b9d0';k.fill();k.lineWidth=1.5;k.strokeStyle='#446c82';k.stroke();
      g.line([[0,17],[2,-24]],'#d4e4dc',1.4);k.restore();
    }
  }
  function draw(f,g){
    const n=f.shot;
    switch(n){
      case 1:case 35:village(g,f,n===35);break;
      case 2:
        nightSky(g,f,true);pennants(g,f.t,true);
        ground(g,'frog',320,537,1.91,2);ground(g,'bear',521,543,2.08,2);
        ground(g,'rabbit',710,550,1.89,7);ground(g,'chick',893,553,1.99,7);
        scroll(g,625,486,493,110,(f.t-.03)/1.16);break;
      case 3:{
        nightSky(g,f,true);pennants(g,f.t,true);
        ground(g,'rabbit',374,552,1.72,2);
        const u=phase(f.t,0,1.07),x=811-43*u;elder(g,x,563,2.16,7,mix(.035,-.01,u));
        cane(g,x-99,566,112,.015+Math.sin(f.t*1.8)*.009);break;}
      case 4:shutter(g,f);break;
      case 8:case 10:friends(g,f,n);break;
      case 9:case 11:case 12:case 13:game(g,f,n);break;
      case 14:case 15:projection(g,f);break;
      case 21:
        nightSky(g,f);house(g,{x:1045,y:500,w:339,flip:false},0,f.t,true);
        lanternHold(g,f,'rabbit',540,565,2.14,2,33,0,sadRabbits[2]);break;
      case 22:{
        nightSky(g,f);elder(g,590,552,2.12,2);ground(g,'rabbit',971,527,1.38,7);
        const u=phase(f.t,.06,.50), bounce=clip((f.t-.50)/.38);
        const lift=Math.sin(Math.PI*bounce);
        cane(g,665+44*u,565-6*lift,125,.03+1.52*u-lift*.24);break;}
      case 23:
        nightSky(g,f);ground(g,'chick',475,551,2.34,f.t<.40?8:2,{angle:-.021});
        ground(g,'penguin',824,559,1.80,7);break;
      case 25:
        g.backdrop('meadow',f.p,f.t,n);ground(g,'bear',405,565,2.29,f.t<1.0?8:2);
        ground(g,'penguin',880,548,1.57,7);
        g.oval(495,315,5,5,cream,'#b19c79',1.5);g.oval(517,295,9,8,cream,'#b19c79',1.8);
        g.oval(642,236,118,57,'#faf0d6','#b19c79',2.5);
        for(const [x,y,w] of [[606,244,54],[665,246,56],[637,217,50]]){
          window.drawStoryProp(g.ctx,'honey',x,y,w,0);
        }break;
      case 26:{
        nightSky(g,f);const u=phase(f.t,.07,1.28);
        elder(g,mix(589,505,u),558,2.01,2,.16*(1-u));ground(g,'penguin',874,550,1.64,7);
        cane(g,mix(505,564,u),561,117,mix(1.55,.03,u));break;}
      case 28:garden(g,f);break;
      case 32:
        g.backdrop('meadow',f.p,f.t,n);ground(g,'frog',1041,473,1.66,7);
        ground(g,'chick',662,490,1.66,2);lanternHold(g,f,'rabbit',856,561,2.04,7,34,1);break;
      case 34:{
        nightSky(g,f);pennants(g,f.t,true);
        ground(g,'bear',392,506,1.65,2);ground(g,'penguin',937,518,1.48,7);
        const u=phase(f.t,.2,1.8);
        ground(g,'rabbit',628,558,1.84,2);
        ground(g,'frog',466+33*u,568,1.39,2,{angle:.048*u});
        ground(g,'chick',791-40*u,569,1.44,7,{angle:-.044*u});break;}
      case 36:
        nightSky(g,f);pennants(g,f.t,true);
        ground(g,'frog',286,521,1.53,2);ground(g,'rabbit',497,548,1.57,2);
        lanternHold(g,f,'chick',724,565,1.94,7,30,1);ground(g,'penguin',989,558,1.52,7);break;
      case 37:case 38:ridge(g,f);break;
      default:break;
    }
  }
  window.seriesActing={prepare,draw,lantern};
})();
