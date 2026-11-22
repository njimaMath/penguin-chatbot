/* Original episode-two paintings are framed in 480 x 270 layout coordinates. */
(() => {
  'use strict';
  const width=1280, height=720, tau=Math.PI*2, unit=width/480;
  const ink='#293c36', honey='#f2b646', paper='#fff2d0', chalk='#fff4d8', mint='#a6dfc6';
  const serif='"Yu Mincho","BIZ UDMincho",serif', hand='"UD Digi Kyokasho N-R","Yu Mincho",serif';
  const sans='Meiryo,"Yu Gothic",sans-serif';
  const files={
    prayer:'c001-003_10th-toss', book:'c006-007_goros-notebook', arrival:'c008_ruri-arrives',
    win:'c012-015_first-win', mountain:'c018-020_jar-mountain',
    stake:'c024-028_last-stake', edge:'c029-030_coin-on-edge', sigh:'c031-032_sigh-and-tails',
    empty:'c033_empty-square', board:'c034-040_fair-game', stall:'c042-045_game-stall',
    prayer2:'c046-048_same-prayer', payout:'c049_16-jar-payout', refund:'c053_refund-at-the-stall', return:'c053_returning-the-jars',
    gift:'c054-055_gift-of-honey', tasting:'c055_tasting-honey', flight:'c056_farewell-flight'
  };
  // Centers of the mouths on the painted cels. Local feathered patches keep
  // the original linework while the recorded envelope opens each syllable.
  const faces={
    prayer:{bear:[190,156,10,11]},book:{bear:[238,138,14,13],chick:[313,158,5,6],frog:[149,170,6,8]},
    arrival:{blue_bird:[250,101,12,9]},
    win:{bear:[254,166,7,6],rabbit:[132,179,5,4],frog:[195,192,6,5],chick:[389,179,4,4]},
    mountain:{bear:[335,200,6,5],rabbit:[400.77,199.70,2.8,3.2]},stake:{bear:[158,167,6,7],rabbit:[269,150,5,5],chick:[384,184,6,4]},
    edge:{frog:[195,184,11,12]},sigh:{bear:[213,173,9,13]},board:{penguin:[405,139,6,5]},
    stall:{bear:[159,148,9,8],blue_bird:[322,145,5,4]},prayer2:{bear:[194,140,11,9]},
    payout:{bear:[120,152,11,6],blue_bird:[319,103,6,6]},return:{rabbit:[363,162,8,8],bear:[121,181,6,4],blue_bird:[309,114,7,6]},
    refund:{bear:[174,176,7,4]},gift:{frog:[172,132,12,5],bear:[287,140,7,5]},tasting:{rabbit:[346,147,8,8]}
  };
  const pictures={}, mouthPatches={}, formulae={};
  let bareGround;
  let f, g, ctx, farewellBird, clearSky;
  const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
  const mix=(a,b,p)=>a+(b-a)*p;
  const ease=p=>{p=limit(p,0,1);return p*p*(3-2*p);};
  const beat=(a,b,p)=>ease((p-a)/(b-a));
  function feather(im,x,y,rx,ry) {
    const c=document.createElement('canvas'), s=im.width/480;
    c.width=Math.ceil(2*rx*s);c.height=Math.ceil(2*ry*s);
    const k=c.getContext('2d');
    k.drawImage(im,(x-rx)*s,(y-ry)*im.height/270,2*rx*s,2*ry*im.height/270,0,0,c.width,c.height);
    k.save();k.scale(c.width/2,c.height/2);
    const mask=k.createRadialGradient(1,1,.58,1,1,1);
    mask.addColorStop(0,'black');mask.addColorStop(1,'transparent');
    k.globalCompositeOperation='destination-in';k.fillStyle=mask;k.fillRect(0,0,2,2);k.restore();
    return c;
  }
  function removeConnectedSky(patch){
    const w=patch.width,h=patch.height,k=patch.getContext('2d');
    const raster=k.getImageData(0,0,w,h),pixels=raster.data;
    const seen=new Uint8Array(w*h),queue=[];
    function visit(i){
      if(seen[i])return;
      seen[i]=1;
      const j=4*i,r=pixels[j],g=pixels[j+1],b=pixels[j+2];
      if(pixels[j+3]<16 || (r>150 && r-b>45 && r>g+5)){
        pixels[j+3]=0;queue.push(i);
      }
    }
    for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}
    for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1);}
    for(let pos=0;pos<queue.length;pos++){
      const i=queue[pos],x=i%w;
      if(x>0)visit(i-1);if(x<w-1)visit(i+1);
      if(i>=w)visit(i-w);if(i<w*(h-1))visit(i+w);
    }
    k.putImageData(raster,0,0);
    return patch;
  }
  function groundUnderCoin(im){
    // Reuse the adjacent painted soil for the area the flat coin will reveal.
    const patch=document.createElement('canvas'),s=im.width/480;
    patch.width=Math.ceil(176*s);patch.height=Math.ceil(80*s);
    const k=patch.getContext('2d');
    k.scale(s,s);
    for(let i=0;i<3;i++){
      k.save();k.translate(i*62+(i%2?62:0),0);k.scale(i%2?-1:1,1);
      k.drawImage(im,251*s,176*im.height/270,54*s,80*im.height/270,0,0,62,80);
      k.drawImage(im,329*s,176*im.height/270,49*s,17*im.height/270,0,0,62,17);
      k.restore();
    }
    k.translate(88,40);k.scale(88,40);
    const mask=k.createRadialGradient(0,0,.79,0,0,1);
    mask.addColorStop(0,'black');mask.addColorStop(1,'transparent');
    k.globalCompositeOperation='destination-in';k.fillStyle=mask;k.fillRect(-1,-1,2,2);
    return patch;
  }
  async function prepare(load) {
    await Promise.all(Object.entries(files).map(async ([key,file])=>{
      const im=await load('keyframes/'+file+'.png'); pictures[key]=im;
      mouthPatches[key]={};
      for(const [role,[x,y,rx,ry]] of Object.entries(faces[key]||{}))
        mouthPatches[key][role]=feather(im,x,y,rx*1.7,ry*1.7);
    }));
    bareGround=groundUnderCoin(pictures.sigh);
    farewellBird=removeConnectedSky(feather(pictures.flight,386,54,21,16));
    clearSky=feather(pictures.flight,337,79,39,32);
    await MathJax.startup.promise;
    const equations=[...document.querySelectorAll('#equations > div')];
    await MathJax.typesetPromise(equations);
    await Promise.all(equations.map(async el=>{
      const svg=el.querySelector('svg').cloneNode(true);
      const parts=svg.getAttribute('viewBox').split(/\s+/).map(Number);
      const h=170,w=Math.ceil(h*parts[2]/parts[3]);
      svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
      svg.setAttribute('width',String(w));svg.setAttribute('height',String(h));
      svg.setAttribute('style','color:'+chalk);
      const xml=new XMLSerializer().serializeToString(svg).replace(/currentColor/g,chalk);
      formulae[el.id]=await load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml));
    }));
  }
  function picture(key,z=1,cx=240,cy=135,extra) {
    ctx.save();
    const dx=limit(640-cx*unit*z,width*(1-z),0),dy=limit(360-cy*unit*z,height*(1-z),0);
    ctx.translate(dx,dy);ctx.scale(unit*z,unit*z);
    ctx.drawImage(pictures[key],0,0,480,270);
    for(const [role,vals] of Object.entries(faces[key]||{})){
      const a=f.mouths?.[role]||0;
      if(a<.035)continue;
      const [x,y,rx,ry]=vals;
      const w=rx*3.4*(1-.035*a),h=ry*3.4*(1+.23*a);
      ctx.drawImage(mouthPatches[key][role],x-w/2,y-h/2+.55*ry*.19*a,w,h);
    }
    if(extra)extra();
    ctx.restore();
  }
  function paint(kind){g.backdrop(kind,f.p,f.t,f.shot);}
  function stand(role,x,feet,scale,pose=1,opt={}){
    g.actor(role,x,feet,g.modelHeight(role)*scale,pose,opt);
  }
  function grounded(role,x,feet,lens,pose=1,opt={}){
    const depth=(feet-275)/(564-275);
    stand(role,x,feet,lens*depth,pose,opt);
  }
  function movingActor(role,x,floor,lens,pose,lift,angle=0){
    const scale=lens*(floor-275)/(564-275);
    const shadowRadius=g.modelHeight(role)*scale*(role==='penguin'?.23:.34);
    const spread=1-lift*.004;
    g.oval(x,floor+1,shadowRadius*spread,Math.max(3,shadowRadius*.10)*spread,
      'rgba(52,48,36,'+(.18-lift*.0015)+')');
    stand(role,x,floor-lift,scale,pose,{shadowless:true,angle});
  }
  // The sleeping pose is already painted at the summit in cut 20.
  // Clip that cel at its ink outline so the same frog can ride the changing pile.
  const napOutline=new Path2D(
    'M 6.0 25.0 C 4.9 23.5 4 20.6 4.6 19.2 C 5.7 16.8 8.0 17.4 9.2 20.2 '+
    'Q 10.3 19.0 11.7 19.0 L 12.2 16.7 Q 9.2 14.0 11.3 12.3 Q 12.6 11 13.8 11.7 '+
    'Q 15.1 10.7 16.5 13.3 Q 17.8 12.8 19.5 12.9 Q 19 8.6 23.4 8.0 '+
    'C 25.0 4.4 30.2 4.8 31.0 8.4 Q 33 8.7 34.1 9.8 C 39.9 7.0 42.6 13.2 39.5 16.8 '+
    'L 39.6 18.4 Q 41.4 17.5 41.9 18.9 Q 44 19.4 43 20.8 Q 43.9 21.9 42.3 22.5 '+
    'Q 37.1 21.5 32.0 23.0 Q 30 26.7 24.3 27.0 Q 22.8 27.4 20.0 27.7 '+
    'Q 17.9 29.8 16.2 28.2 Q 14.8 27.1 15.3 24.9 Q 13.5 24.9 13.1 23.5 '+
    'Q 12.1 24.6 10 24.6 Q 8.1 26.5 6 25 Z');
  function sleepingFrog(x,surfaceY,w){
    const scale=w/39;
    g.oval(x,surfaceY+3,w*.17,3,'rgba(65,45,25,.19)');
    ctx.save();ctx.translate(x,surfaceY);ctx.rotate(.07);
    ctx.scale(scale,scale*(1+.012*Math.sin(f.t*1.8)));
    ctx.translate(-24,-25);ctx.clip(napOutline);
    ctx.drawImage(pictures.mountain,-244,-11,480,270);
    ctx.restore();
  }
  function pen(path,colour,lineWidth=3) {
    ctx.beginPath();path(ctx);ctx.strokeStyle=colour;ctx.lineWidth=lineWidth;ctx.stroke();
  }
  function glint(x,y,r,a=1){
    if(r<.15||a<=0)return;
    ctx.save();ctx.globalAlpha*=limit(a,0,1);
    g.poly([[x,y-r],[x+r*.15,y-r*.14],[x+r*.67,y],[x+r*.14,y+r*.12],[x,y+r],
            [x-r*.13,y+r*.13],[x-r*.67,y],[x-r*.13,y-r*.13]],'#fff9da');
    ctx.restore();
  }
  function coin(x,y,r,turn=.2,tilt=0,head=false,flat=1){
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
    ctx.scale(Math.max(.12,Math.abs(Math.cos(turn))),flat);
    const grad=ctx.createLinearGradient(-r,-r,r,r);
    grad.addColorStop(0,'#fff099');grad.addColorStop(.38,'#f7c155');grad.addColorStop(.67,'#d99730');grad.addColorStop(1,'#ffe28a');
    g.oval(0,3,r,r, '#bb7624','#63411e',Math.max(1,r*.08));
    g.oval(0,0,r,r,grad,'#70461e',Math.max(.8,r*.054));
    g.oval(0,0,r*.78,r*.78,null,'#a46b28',Math.max(.8,r*.035));
    g.oval(-r*.015,-r*.025,r*.72,r*.72,null,'#ffe18b',Math.max(.65,r*.018));
    if(head){
      g.oval(0,0,r*.22,r*.22,'#f5c456','#9c6425',r*.045);
      for(let i=0;i<8;i++){const a=i*tau/8;
        g.line([[r*.31*Math.cos(a),r*.31*Math.sin(a)],[r*.48*Math.cos(a),r*.48*Math.sin(a)]],'#a46724',r*.045);}
    }else{
      ctx.beginPath();ctx.moveTo(-r*.45,r*.33);
      ctx.quadraticCurveTo(-r*.34,-r*.39,r*.46,-r*.4);
      ctx.quadraticCurveTo(r*.36,r*.38,-r*.45,r*.33);
      ctx.fillStyle='#e2a335';ctx.fill();ctx.strokeStyle='#996325';ctx.lineWidth=r*.042;ctx.stroke();
      g.line([[-r*.5,r*.42],[-r*.04,0],[r*.31,-r*.25]],'#976027',r*.034);
    }
    ctx.restore();
  }
  function jar(x,y,s=1){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    g.oval(0,0,38,5,'rgba(49,46,25,.2)');
    const glaze=ctx.createLinearGradient(-30,-45,32,-15);
    glaze.addColorStop(0,'#b66b29');glaze.addColorStop(.32,'#ebac4a');glaze.addColorStop(.7,'#ce8735');glaze.addColorStop(1,'#995a29');
    ctx.beginPath();ctx.moveTo(-21,-53);ctx.bezierCurveTo(-21,-41,-37,-33,-35,-18);
    ctx.quadraticCurveTo(-34,1,-16,0);ctx.lineTo(16,0);
    ctx.bezierCurveTo(39,0,40,-30,27,-39);ctx.quadraticCurveTo(18,-49,21,-53);ctx.closePath();
    ctx.fillStyle=glaze;ctx.fill();ctx.strokeStyle='#614325';ctx.lineWidth=2.1;ctx.stroke();
    g.oval(-19,-24,4.5,9,'rgba(255,234,172,.74)',null,1,.45);
    g.poly([[-23,-54],[-26,-49],[-23,-46],[-18,-48],[-12,-44],[-5,-48],[2,-45],[10,-48],[18,-45],[26,-48],[21,-55]],'#f4dab0','#795c37',1.6);
    g.oval(0,-55,23,6,'#f5dfbc','#80613a',1.7);
    pen(c=>{c.moveTo(-20,-49);c.quadraticCurveTo(0,-44,19,-50);c.bezierCurveTo(35,-59,30,-38,19,-48);c.lineTo(25,-39);},'#70492d',2.1);
    ctx.restore();
  }
  function megaphone(x,y,s=1,angle=0) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(s,s);
    g.poly([[0,-5],[-42,-27],[-55,-20],[-57,-4],[-48,9],[0,5]],'#83a342','#3d552e',2.5);
    g.oval(-50,-9,8,18,'#a1b95b','#4f692e',2,-.30);
    g.line([[-44,-10],[-13,-2]],'#566e36',1.6);ctx.restore();
  }
  // Trace Mimi from the mountain painting, where her pencil, open ledger and
  // paws were drawn together. The front cel lets her duck behind the pages.
  const mimiHead = new Path2D(
    'M117 190 C99 178 93 158 99 137 Q108 101 156 96 '+
    'C158 69 176 41 193 43 C216 43 213 65 204 83 '+
    'C219 62 239 54 251 62 C269 75 252 107 219 124 '+
    'C233 146 235 177 218 195 Q203 209 176 210 L159 207 L119 204 Z');
  const mimiLedger = new Path2D(
    'M97 240 L80 237 Q74 222 64 190 Q63 186 70 185 Q69 181 74 180 '+
    'L80 180 L76 163 Q76 151 83 155 L87 161 L93 181 Q109 183 118 190 '+
    'Q139 179 154 182 L159 189 Q165 188 166 196 L167 212 L172 212 '+
    'Q178 201 187 207 Q199 210 199 234 Q212 224 222 224 Q231 224 230 240 '+
    'Q230 254 224 253 L211 253 Q222 258 229 269 L215 279 Q210 282 204 270 '+
    'Q210 288 202 299 L200 313 Q197 324 165 324 Q150 325 151 315 L152 307 '+
    'L142 307 Q141 319 117 319 Q90 321 94 307 L100 298 L81 291 Q79 283 85 262 Z');
  let mimiCels;
  function prepareMimi(){
    const cel=mask=>{
      const c=document.createElement('canvas');c.width=205;c.height=287;
      const k=c.getContext('2d');k.translate(-60,-40);k.clip(mask);
      k.drawImage(pictures.mountain,1320,588,205,287,60,40,205,287);
      return c;
    };
    const portrait=new Path2D(mimiHead);portrait.addPath(mimiLedger);
    mimiCels={portrait:cel(portrait),head:cel(mimiHead),front:cel(mimiLedger)};
  }
  function bookkeeper(x,feet,lens,hide=false,shiver=false){
    const h=g.modelHeight('rabbit')*lens*(feet-275)/(564-275);
    drawBookkeeper(x,feet,h,hide,shiver);
  }
  function drawBookkeeper(x,feet,h,hide=false,shiver=false){
    if(!mimiCels)prepareMimi();
    const s=h/281,breath=Math.sin(f.t*1.8)*.004;
    g.oval(x,feet+1,h*.23,h*.023,'rgba(52,48,36,.18)');
    ctx.save();ctx.translate(x,feet);
    ctx.rotate(shiver?Math.sin(f.t*15)*.009:Math.sin(f.t*1.1)*.006);
    ctx.scale(s,s*(1+breath));ctx.translate(-153,-324);
    if(hide){
      ctx.save();ctx.translate(-30,52+2*Math.sin(f.t*2.1));ctx.drawImage(mimiCels.head,60,40);
      ctx.restore();ctx.drawImage(mimiCels.front,60,40);
    }else{
      ctx.drawImage(mimiCels.portrait,60,40);
      const voice=f.mouths?.rabbit??0;
      if(voice>.035){
        const patch=mouthPatches.mountain.rabbit,w=33,h=38*(1+.14*voice);
        ctx.drawImage(patch,136-w/2,148-h/2,w,h);
      }
    }
    ctx.restore();
  }
  function label(txt,x,y,sz=31,col=ink,font=hand,align='center'){
    g.text(txt,x,y,sz,col,font,align);
  }
  function tag(kicker,value,x=65,y=55){
    ctx.font='18px '+sans;
    const titleWidth=ctx.measureText(kicker).width;
    ctx.font='38px '+hand;
    const w=Math.max(200,titleWidth+46,ctx.measureText(value).width+54);
    g.box(x+2,y+4,w,91,5,'rgba(49,39,24,.21)');
    g.box(x,y,w,91,5,'#fff0cf','#84643a',1.4);
    g.box(x,y,7,91,2,'#c18235');label(kicker,x+23,y+23,18,'#73613f',sans,'left');
    label(value,x+23,y+59,38,'#493e29',hand,'left');
  }
  function formula(id,x,y,maxW,maxH){
    const im=formulae[id],s=Math.min(maxW/im.width,maxH/im.height);
    const w=im.width*s,h=im.height*s;ctx.drawImage(im,x-w/2,y-h/2,w,h);
  }
  function linedBoard(x,y,w,h){
    g.box(x+5,y+7,w,h,8,'rgba(51,34,23,.23)');
    g.box(x,y,w,h,6,'#ab7849','#61482f',2);
    g.box(x+9,y+9,w-18,h-18,2,'#23544a','#795938',2);
    g.line([[x+12,y+h-11],[x+w-13,y+h-11]],'#527363',2);
  }
  function standingBoard(x,y,w,h,floor){
    const legWidth=19, legTop=y+h-8;
    for(const foot of [x+53,x+w-53]){
      g.oval(foot+5,floor+2,30,4,'rgba(58,45,29,.21)');
      g.box(foot-legWidth/2,legTop,legWidth,floor-legTop,3,'#a77546','#725032',2);
      g.line([[foot+3,legTop+4],[foot+3,floor-4]],'#c0935e',1.5);
    }
    linedBoard(x,y,w,h);
  }
  function accountBook(title,rows,x,y,w){
    const h=79+rows.length*52;
    g.box(x+3,y+5,w,h,7,'rgba(54,40,25,.24)');
    g.box(x,y,w,h,7,'#fff0cc','#805e39',2);
    g.box(x+10,y+3,5,h-6,2,'#d39c60');
    label(title,x+34,y+34,31,ink,hand,'left');
    g.line([[x+31,y+64],[x+w-30,y+64]],'#ab8658',1.7);
    rows.forEach(([name,value],i)=>{
      const cy=y+91+i*52;
      label(name,x+34,cy,25,'#66563c',hand,'left');
      label(value,x+w-34,cy,32,ink,hand,'right');
      if(i+1<rows.length)g.line([[x+33,cy+25],[x+w-32,cy+25]],'#d7bf93',1);
    });
  }
  function boardText(heading,mathId,note,mathH=87){
    picture('board',1);
    label(heading,640,176,33,chalk,hand);
    g.line([[405,214],[875,214]],'#78a68e',1.3);
    formula(mathId,638,310,690,mathH);
    if(note)label(note,637,412,24,mint,sans);
  }
  function stripFormula(head,id,note){
    standingBoard(198,72,884,346,506);
    label(head,640,150,37,chalk,hand);formula(id,640,254,775,99);
    if(note)label(note,640,357,27,mint,sans);
  }
  function speakingPart(){
    return Math.max(0,f.lineStarts.filter(start=>start<=f.t+.08).length-1);
  }
  function doublingLesson(){
    const question=f.shot===10;
    const page=question?4:speakingPart();
    const start=f.lineStarts[page]??0;
    const end=f.lineStarts[page+1]??f.duration;
    const progress=(f.t-start)/Math.max(.1,end-start);
    paint('meadow');
    for(const x of [359,1013])g.box(x,511,21,69,3,'#9c6941','#67482c',2);
    linedBoard(314,82,759,464);
    grounded('bear',163,575,2.08,question&&!heard('bear')?2:8);
    if(question){
      const entrance=beat(0,.95,f.t);
      movingActor('penguin',mix(1375,1141,entrance),555,2.08,7,
        9*Math.sin(3*Math.PI*entrance)**2,-.023*Math.sin(3*tau*entrance));
      if(speakingPart()===2){
        label('まずは練習',694,216,47,chalk);
        label('終わったら、壺は元の持ち主へ',694,317,33,mint);
        return;
      }
    }
    if(page===0){
      label('倍かけ法',694,157,45,chalk);
      label('裏が出たら、次の賭けは2倍',694,220,31,mint);
      formula('betLadder',694,315,638,70);
      label('1壺から始め、表が出たところで止める',694,438,28,chalk);
    }else if(page===1){
      label('たとえば、3回続けて裏',694,151,37,chalk);
      for(const [i,amount] of [1,2,4].entries()){
        const x=409+i*194;
        ctx.save();ctx.globalAlpha*=beat(i*.13,i*.13+.12,progress);
        g.box(x,212,180,100,4,'#2c6558','#508e7c',1.5);
        label('裏',x+90,236,22,'#eec291');
        label(amount+' 壺',x+90,279,34,chalk);
        ctx.restore();
      }
      ctx.save();ctx.globalAlpha*=beat(.37,.49,progress);
      label('ここまでの負け',541,374,25,mint);
      formula('lossSeven',541,436,298,58);
      ctx.restore();
      ctx.save();ctx.globalAlpha*=beat(.65,.76,progress);
      label('次の賭け',881,374,25,mint);
      label('8 壺',881,436,48,chalk);
      ctx.restore();
    }else if(page===2){
      label('8壺を賭けて表。受け取りは16壺',694,148,34,chalk);
      ctx.save();ctx.globalAlpha*=beat(.10,.24,progress);
      label('戻る賭け分',510,237,27,mint);
      label('8 壺',510,285,45,chalk);
      ctx.restore();
      ctx.save();ctx.globalAlpha*=beat(.27,.39,progress);
      label('勝ってもらう分',879,237,27,mint);
      label('8 壺',879,285,45,'#f6cf85');
      ctx.restore();
      g.line([[385,332],[1002,332]],'#78a68e',1.5);
      ctx.save();ctx.globalAlpha*=beat(.51,.68,progress);
      label('勝ち分から、前の負け7壺を引く',694,372,27,mint);
      formula('exampleGain',694,447,492,66);
      ctx.restore();
    }else{
      const general=page===4;
      label(general?'差はいつも1壺':'もし8壺でも負けたら',694,145,37,chalk);
      label('それまでの負け',622,210,24,mint);
      label('次の賭け',914,210,24,mint);
      g.line([[364,237],[1024,237]],'#78a68e',1.5);
      const rows=general?[['はじめ',0,1],['裏が3回',7,8],['裏が4回',15,16]]
                        :[['裏が3回',7,8],['裏が4回',15,16]];
      rows.forEach(([result,lost,next],i)=>{
        const y=269+i*(general?63:125);
        const alpha=i===0||general?1:beat(.25,.43,progress);
        ctx.save();ctx.globalAlpha*=alpha;
        label(result,440,y,25,chalk);
        label(lost+' 壺',622,y,31,chalk);
        label(next+' 壺',914,y,31,'#f6cf85');
        ctx.restore();
      });
      if(general){
        ctx.save();ctx.globalAlpha*=question?1:beat(.50,.68,progress);
        label('賭け続けて表が出たら、もうけは1壺',694,465,29,'#f6cf85');
        ctx.restore();
      }else{
        ctx.save();ctx.globalAlpha*=beat(.44,.61,progress);
        label('負けの合計も次の賭けも、8壺増える',694,465,28,mint);
        ctx.restore();
      }
    }
  }
  function morningGroup(){
    const widen=beat(0,1.20,f.t),enter=beat(.12,2.15,f.t);
    picture('book',mix(1.18,1.015,widen),mix(233,241,widen),144,()=>{
      const feet=242-1.8*Math.sin(3*Math.PI*enter)**2;
      ctx.save();ctx.translate(mix(519,417,enter),feet);
      ctx.rotate(-.025*Math.sin(6*Math.PI*enter));
      drawBookkeeper(0,0,116);ctx.restore();
    });
  }
  function flying(x,y,h=140,angle=-.1,flip=false){
    g.actor('blue_bird',x,y,h,flip?3:5,{air:true,angle});
  }
  function ruriWithCoin(x,y,h,angle,flip,r,grip,draw,carryBag=false){
    g.actor('blue_bird',x,y,h,flip?3:5,{
      air:true,angle,showFeet:grip==='foot',
      flightProp(w,h){
        if(carryBag){
          ctx.save();ctx.translate(.244*w,-.67*h);ctx.scale(h/130,h/130);
          jar(-11,2,.44);jar(8,0,.48);
          ctx.beginPath();ctx.moveTo(-24,-10);ctx.quadraticCurveTo(-29,16,-16,25);
          ctx.quadraticCurveTo(5,34,21,22);ctx.quadraticCurveTo(31,8,22,-12);
          ctx.quadraticCurveTo(0,-5,-24,-10);ctx.closePath();
          ctx.fillStyle='#a77338';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#593c22';ctx.stroke();
          pen(c=>{c.moveTo(-21,-7);c.quadraticCurveTo(0,1,22,-9);},'#e6ba79',3);
          ctx.restore();
        }
        // The profile drawing faces left. Keep the top of the disk inside
        // the toes, or its rim between the tips of the beak.
        const foot=grip==='foot';
        const point=ctx.getTransform().transformPoint(new DOMPoint(
          foot?-.211*w:-.494*w-.65*r,foot?-.044*h+.80*r:-.645*h+.26*r));
        ctx.save();ctx.resetTransform();draw(point.x,point.y);ctx.restore();
      }
    });
  }
  function caughtToss(x,y,h,angle,flip,u,heads,lift,roll=0){
    const r=h*.145,arc=4*u*(1-u),direction=flip?1:-1;
    ruriWithCoin(x,y,h,angle+roll,flip,r,'beak',(cx,cy)=>{
      // The bird can roll beneath the free coin during the montage.
      const dx=cx-x,dy=cy-y;
      const px=x+dx*Math.cos(roll)+dy*Math.sin(roll)+direction*lift*.48*arc;
      const py=y-dx*Math.sin(roll)+dy*Math.cos(roll)-lift*arc;
      const turn=(1-u)*tau*2;
      coin(px,py,r,turn,-.09+direction*.32*arc,Math.cos(turn)>=0?heads:!heads);
    });
  }
  function coinFall(dusk=true,freeze=false){
    paint(dusk?'dusk':'meadow');
    const u=freeze?mix(.73,.995,beat(0,.19,f.p)):.73*f.p;
    const x=mix(877,606,u),r=45+12*u,y=mix(61,552-57-13,u*u);
    if(!freeze||f.p<.19)for(let k=1;k<4;k++){
      ctx.save();ctx.globalAlpha=.20/k;
      g.line([[x+8*k,y-12*k],[x+15*k,y-25*k]],'#fff5ce',3);ctx.restore();
    }
    g.oval(x+18*(1-u),552,33+8*u,3+2*u,'rgba(80,46,22,'+(.03+.20*u)+')');
    coin(x,y,r,u*16.2,-.22+.33*u,Math.cos(u*16.2)<0);
    glint(x+18,y-31,13*(.56+.44*Math.cos(24*u)));
  }
  function saleResult(n,heads=false){
    paint(n>=24?'dusk':'meadow');
    grounded('bear',270,565,2.1,n===21&&f.t>1.2?8:2);grounded('chick',991,565,2.1,7);
    const time=n===13?f.t-(f.lineStarts[1]-.15):f.t;
    const catchTime=n===13?1.32:n===12?.57:1.01;
    const flightTime=n===13?1.23:n===12?.53:.68;
    const u=limit(1+(time-catchTime)/flightTime,0,1),arc=4*u*(1-u);
    const bx=655+13*Math.sin(f.t*1.1),by=374+5*Math.sin(f.t*1.6);
    caughtToss(bx,by,130,.02+.15*arc,true,u,heads,n===13?173:127,
      n===13?tau*ease(u):0);
    jar(431,564,.88);
    if(n===12||n===13)jar(498,566,.89);
  }
  function heard(role){return f.line?.role===role;}
  function titleCard(){
    picture('book',1.14+f.p*.045,145,137);
    ctx.save();
    const shift=16*(1-beat(0,.35,f.p));
    ctx.translate(-shift,0);
    g.poly([[0,0],[600,0],[568,104],[585,200],[558,317],[580,431],[547,566],[553,720],[0,720]],'#f7e8c5');
    g.line([[563,0],[532,720]],'#c89d5c',1);
    label('ほとんど確実に ともだち',61,97,24,'#61735b',serif,'left');
    g.line([[65,140],[460,140]],'#b69462',1);
    label('第 2 話',63,218,32,'#936426',hand,'left');
    label('クマの',58,308,78,'#293f39',serif,'left');
    label('はちみつ必勝法',58,406,67,'#293f39',serif,'left');
    coin(99,539,25,0,-.19,true);g.line([[140,540],[406,540]],'#b69462',1);
    ctx.restore();
  }
  function openingCrew(){
    paint('dusk');
    bookkeeper(371,544,2.16,true);
    ctx.save();
    ctx.beginPath();
    ctx.rect(780,290,226,170);
    ctx.rect(827,455,132,96);
    ctx.ellipse(893,544,72,24,0,0,tau);
    ctx.clip();
    grounded('frog',893,552,2.16,1);
    ctx.restore();
    jar(893,550,1.91);
    // Both forearms curl from the sides around the front of the last jar.
    for(const side of [-1,1]){
      ctx.save();ctx.translate(893,550);ctx.scale(side,1);
      ctx.beginPath();ctx.moveTo(79,-91);
      ctx.bezierCurveTo(92,-75,86,-53,73,-48);
      ctx.bezierCurveTo(65,-44,53,-47,47,-55);
      ctx.bezierCurveTo(42,-65,49,-72,60,-71);
      ctx.quadraticCurveTo(71,-71,73,-83);
      ctx.fillStyle='#9dca28';ctx.fill();ctx.strokeStyle='#202516';ctx.lineWidth=4;
      ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();ctx.restore();
    }
    grounded('chick',598,571,2.16,7,{angle:-.07});megaphone(526,459,1.17,-.16);
  }
  function replyPair(roleA,roleB,kind='meadow',aPose=2,bPose=7,lens=2.45){
    paint(kind);grounded(roleA,433,552,lens,aPose);grounded(roleB,842,559,lens,bPose);
  }
  function practicePile(left){
    for(let row=0;row<3;row++){
      for(let i=0;i<5-row;i++)jar(left+i*71+row*35,562-row*49,.95);
    }
    sleepingFrog(left+142,408,178);
  }
  function byThePile(){
    const answer=f.lineStarts[1]??3.5;
    const turn=beat(answer-.33,answer+.47,f.t);
    ctx.save();
    const zoom=1+.10*turn;
    ctx.translate(640-640*zoom-32*turn,390-390*zoom);ctx.scale(zoom,zoom);
    paint('meadow');
    grounded('penguin',438,568,2.02,2,{angle:.023});
    practicePile(645);
    ctx.restore();
  }
  function quietCommentary(){
    replyPair('chick','penguin','dusk',2,7,2.25);
    // The wing holds the middle of the leaf while the bell turns down.
    const lower=beat(.12,1.32,f.t);
    ctx.save();ctx.translate(513+7*lower,440+20*lower);
    ctx.rotate(Math.PI+.10+.98*lower);megaphone(39,0,1.08);ctx.restore();
  }
  function loanRun(){
    paint('meadow');
    grounded('frog',345,528,1.92,7);
    grounded('chick',694,528,1.92,7);
    bookkeeper(1050,528,1.92);
    for(const x of [378,726,1086])jar(x,534,.68);
    const arrival=f.lineStarts[1]??5.2;
    const first=beat(0,1.12,f.t),second=beat(1.65,3.06,f.t);
    const third=beat(3.46,arrival-.17,f.t);
    const x=-47+200*first+349*second+350*third;
    const stride=2*first+4*second+4*third;
    movingActor('bear',x,587,1.85,2,12*Math.sin(Math.PI*stride)**2,.037*Math.sin(tau*stride));
  }
  function lossStack(){
    const u=Math.min(.9999,f.p),turn=4+Math.floor(u*5);paint('meadow');
    if(u>.30){
      ctx.save();ctx.globalAlpha*=beat(.30,.98,u);paint('dusk');ctx.restore();
    }
    const before=1024-2**(turn-1),after=1024-2**turn;
    const slide=beat(.18,.82,(u*5)%1);
    // Scale the whole pile to the actual balance. After eight tails, 768 jars remain.
    const remaining=mix(before,after,slide), units=45*remaining/1023;
    let index=0,surfaceY=507;
    for(let row=0;row<6;row++){
      const count=10-row;
      const loaded=limit(units-index,0,count);
      if(loaded>0){
        const support=beat(.18,.72,loaded);
        surfaceY=mix(507-(row-1)*37,507-row*37,support);
      }
      // Take jars from the outside first so the middle still supports the frog.
      const columns=Array.from({length:count},(_,col)=>col);
      columns.sort((a,b)=>Math.abs(2*a-count+1)-Math.abs(2*b-count+1));
      for(let rank=0;rank<count;rank++){
        const col=columns[rank],visible=limit(loaded-rank,0,1);
        if(!visible)continue;
        ctx.save();ctx.globalAlpha*=visible;
        const direction=col<count/2?-1:1;
        jar(287+(col+row*.5)*56+direction*70*(1-visible),555-row*37,.8);
        ctx.restore();
      }
      index+=count;
    }
    sleepingFrog(539,surfaceY,156);
    bookkeeper(1011,556,1.74,false,true);
    tag('第'+turn+'投　'+(2**(turn-1))+'壺を賭ける',slide<.5?'手元 '+before+'壺':'裏　残り '+after+'壺');
  }
  function birdAndCoin(){
    paint('dusk');
    const climb=beat(.02,.69,f.p),q=limit((f.p-.61)/.39,0,1);
    const x=290+487*climb+22*q,y=533-382*climb+19*q;
    const h=143-50*climb,r=h*.155;
    ruriWithCoin(x,y,h,-.38+.46*q,true,r,'foot',(cx,cy)=>{
      coin(cx+155*q,cy-114*4*q*(1-q),r,tau*1.7*q,.16+.24*q);
    });
  }
  function edgeLanding(){
    if(f.t>2.34){picture('edge',1.03+f.p*.06,276,177);return;}
    paint('dusk');
    const hits=[.73,1.46,1.80,2.05,2.17];
    const bounce=[75,39,17,7];
    const u=limit(f.t/hits[4],0,1);
    let lift=0;
    if(f.t<hits[0]){
      lift=365*(1-(f.t/hits[0])**2);
    }else{
      const landing=hits.findIndex(time=>f.t<time);
      if(landing>0){
        const arc=(f.t-hits[landing-1])/(hits[landing]-hits[landing-1]);
        lift=4*bounce[landing-1]*arc*(1-arc);
      }
    }
    // Ruri narrowly misses the disk, pulls up and flies out of the shot.
    const chase=f.t/1.82;
    if(chase<1.13)flying(172+1130*chase,194+235*Math.sin(Math.PI*chase),
      131,.66*Math.cos(Math.PI*chase),true);
    const x=mix(420,846,1-(1-u)**1.7),ground=549;
    const r=32,turn=mix(.1,Math.PI*3+.99,u);
    g.oval(x+lift*.04,ground+2,14+lift*.047,3+lift*.005,'rgba(52,36,27,'+(.25-.19*lift/365)+')');
    coin(x,ground-r-2-lift,r,turn,-.10*(1-u),Math.cos(turn)>0);
  }
  function fallingSide(){
    const hit=.36*f.duration;
    if(f.t>=hit+.10){
      picture('sigh',1);
      tag('10投目の結果','裏　10連敗',847,68);
      return;
    }
    picture('sigh',1,240,135,()=>ctx.drawImage(bareGround,281,176,176,80));
    // The bottom rim remains the pivot until the face hits the ground.
    const u=limit((f.p-.12)/.24,0,1),theta=Math.PI*.5*u*u,r=132;
    const reach=.95*Math.sin(theta),rise=.96*Math.cos(theta)-.08*Math.sin(theta);
    const x=835+r*reach,y=566-r*rise;
    g.oval(x,568+10*u,22+104*reach,5+15*reach,'rgba(54,40,24,.24)');
    ctx.save();ctx.transform(.30,-.25,-reach,rise,x,y);
    coin(0,0,r,0,0,false);
    ctx.restore();
    if(f.t>hit){
      ctx.save();ctx.globalAlpha=beat(hit,hit+.10,f.t);
      picture('sigh',1);ctx.restore();
    }
  }
  function ledgerShot(){
    picture('win',2.48+.07*f.p,123,184,()=>{
      const im=pictures.win;
      ctx.save();ctx.scale(480/im.width,270/im.height);
      // Stretch adjoining strips of the painting around the moving finger
      // and first bead. The wrist and the abacus frame stay registered.
      const tap=(1-Math.cos(f.t*6.2))*.5;
      for(const [left,right,top,hinge,bottom,travel] of [
        [403,458,663,684,708,5],[466,480,673,689,704,2.6]
      ]){
        for(let x=left;x<right;x++){
          const weight=Math.sin(Math.PI*(x-left)/(right-left))**2;
          const bend=hinge+travel*weight*tap;
          ctx.drawImage(im,x,top,1,hinge-top,x,top,1,bend-top);
          ctx.drawImage(im,x,hinge,1,bottom-hinge,x,bend,1,bottom-bend);
        }
      }
      ctx.restore();
    });
  }
  function notebook(){
    // The overhead insert has its own tabletop. Its edge and the book's cast
    // shadow establish the plane underneath both covers.
    const wood=ctx.createLinearGradient(0,0,0,height);
    wood.addColorStop(0,'#aa724a');wood.addColorStop(.65,'#c79869');wood.addColorStop(1,'#96633f');
    ctx.fillStyle=wood;ctx.fillRect(0,0,width,height);
    for(let i=0;i<7;i++){
      const y=18+i*118;
      g.line([[0,y+8],[width,y-12]],'rgba(89,54,34,.28)',2);
      for(let k=0;k<3;k++)pen(c=>{
        const gy=y+21+26*k;
        c.moveTo(0,gy);c.bezierCurveTo(320,gy-26,740,gy+13,width,gy-18);
      },'rgba(112,71,42,.19)',1.2);
    }
    ctx.save();ctx.translate(638,348);ctx.rotate(-.044);
    ctx.save();ctx.shadowBlur=15;ctx.shadowOffsetX=4;ctx.shadowOffsetY=9;
    ctx.shadowColor='rgba(50,31,23,.40)';g.box(-383,-199,766,393,13,'#445647');ctx.restore();
    g.box(-383,-199,766,393,13,'#386b60','#29483e',5);
    g.poly([[-363,-179],[-14,-168],[0,169],[-356,160]],'#f7e6be','#a88e61',2);
    g.poly([[-14,-168],[356,-180],[354,161],[0,169]],'#ffedc6','#a88e61',2);
    for(let i=0;i<7;i++)g.line([[-326,-126+39*i],[-47,-118+39*i]],'#cfbc94',1.6);
    label('ゴローの必勝法',-192,-69,32,'#615c43',hand);
    label('勝つまでやめない',173,-7,34,'#514f3e',hand);
    pen(c=>c.ellipse(172,-5,159,49,-.05,0,tau*beat(.12,1.65,f.t)),'#b7563e',4.5);
    ctx.restore();
  }
  function assembleStall(complete=false){
    paint('meadow');
    drawStall(complete?1:beat(.12,1.56,f.t),true);
  }
  function stallYard(){
    paint('meadow');
    ctx.save();ctx.translate(-120,194);ctx.scale(.55,.55);drawStall(1,false);ctx.restore();
  }
  function drawStall(open,shopkeeper){
    g.oval(588,578,239,11,'rgba(64,49,26,.18)');
    for(const x of [366,801])g.box(x,104,22,471,3,'#bb8a4f','#704e31',2.5);
    g.box(342,93,501,20,4,'#d09e60','#795435',2);
    if(shopkeeper)stand('bear',553,517,2.22,8);
    g.box(373,471,446,103,3,'#d6a468','#755437',3);
    for(const y of [497,530,558])g.line([[382,y],[806,y]],'#b88753',2);
    g.box(347,453,496,24,5,'#dfb579','#775133',3);
    const sway=.045*Math.sin(open*Math.PI*2)*(1-open);
    ctx.save();ctx.translate(591,109);ctx.rotate(sway);
    g.line([[-144,0],[-144,76]],'#795c3a',3);
    g.line([[144,0],[144,76]],'#795c3a',3);
    g.box(-166,73,333,78,6,'#f0d398','#7d5835',2.5);
    label('期待値 ∞ のゲーム',0,97,27,'#5d452b');
    label('参加料 100壺',0,128,25,'#5d452b');
    ctx.restore();
    // The back of the fabric stays fastened to the crossbeam as it unrolls.
    ctx.save();ctx.translate(594,97);
    const reach=16*open, drop=6+55*open;
    for(let i=0;i<9;i++){
      const x=-257+i*57;
      g.poly([[x,0],[x+57,0],[x+57+reach,drop],[x+reach,drop]],
        i%2?'#f4cf68':'#fff1c3','#a77b43',1.5);
      g.box(x+reach,drop-2,57,10+12*open,8,i%2?'#efc45d':'#fff1c3','#b28349',1.5);
    }
    ctx.restore();
  }
  function stallRules(){
    paint('meadow');
    standingBoard(204,70,872,387,529);
    label('表が初めて出たときの賞金',640,132,37,chalk);
    for(const [i,amount] of [2,4,8,16].entries()){
      const x=343+i*198;
      label((i+1)+'投目で表',x,209,25,mint);
      label(amount+' 壺',x,257,39,chalk);
    }
    if(speakingPart()===0){
      label('裏が出るたび、次の賞金が2倍',640,366,30,'#f6cf85');
    }else{
      g.line([[281,302],[999,302]],'#78a68e',1.5);
      label('約束した賞金をすべて払える場合',640,331,24,mint);
      formula('payout',640,393,740,78);
    }
    grounded('bear',210,599,1.30,8);
  }
  function stallTosses(){
    const hits=[.65,1.73,3.00], count=hits.filter(time=>f.t>=time).length;
    stallYard();
    const hop=Math.max(0,...hits.map(time=>Math.sin(Math.PI*limit((f.t-time+.13)/.45,0,1))));
    grounded('bear',294,556,1.82,2);
    movingActor('chick',990,552,1.98,7,38*hop,-.035*hop);
    megaphone(917,456-38*hop,1.02,-.11);
    const next=hits.find(time=>time+.07>f.t)??hits[2];
    const u=limit((f.t-next+.43)/.50,0,1);
    caughtToss(623,325,115,-.04,false,u,false,108);
    const x=375,y=436;
    for(const leg of [x+31,x+438])g.box(leg,y+68,13,56,3,'#a27749','#755333',2);
    g.box(x-8,y+64,492,19,3,'#c4955e','#785433',2);
    for(let i=0;i<=count;i++){
      g.box(x+i*122,y,109,79,4,i===count?'#fff1c8':'#e9d7ab','#8a683e',2);
      label(2**(i+1)+'壺',x+i*122+54,y+40,32,ink,hand);
    }
    tag('次に表なら',String(2**(count+1))+'壺');
  }
  function threeLosses(){
    paint('meadow');
    grounded('chick',337,564,2.32,2);
    megaphone(398,444,1,-2.94);
    const hits=[0,.68,1.53];
    const w=114,x=478,y=337;
    for(const [i,hit] of hits.entries()){
      const q=i===0?1:beat(hit,hit+.13,f.t);
      if(!q)continue;
      ctx.save();ctx.globalAlpha=q;
      const px=x+i*(w+14);g.box(px,y-8*(1-q),w,86,4,'#fff0cc','#956b3b',2);
      label((i+1)+'投目',px+w/2,y-24,21,'#4b6b4e',sans);
      label('裏',px+w/2,y+43,36,'#6c4c2e',hand);
      ctx.restore();
    }
    const next=hits.slice(1).find(time=>time>f.t)??hits[2];
    caughtToss(1010,371,116,-.04,false,limit(1+(f.t-next)/.45,0,1),false,100);
    if(f.t>=hits[2])tag('コインの結果','3連敗');
  }
  function stallResult(){
    if(f.t<.66){
      stallYard();
      caughtToss(696,420,153,-.05,false,limit((f.t-.04)/.48,0,1),true,142);
      return;
    }
    if(speakingPart()<2){
      // Twelve jars on the tray and four beside it must stay in the shot.
      picture('payout',1+.017*f.p,239,151);
      tag('裏・裏・裏・表（4投目）','賞金 16壺',64,45);
      return;
    }
    paint('meadow');
    standingBoard(287,74,706,414,542);
    label('屋台でゴローの手元に残った壺',640,143,34,chalk);
    label('参加料　　　　賞金　　　　残り',640,219,28,mint);
    formula('stallBalance',640,296,532,82);
    label('84壺がゴローの手元に',640,411,34,'#f6cf85');
    grounded('bear',207,586,1.75,2);
    grounded('blue_bird',1072,568,1.75,2);
  }
  function countStallAndLoss(){
    paint('meadow');
    grounded('chick',285,562,1.96,2);grounded('penguin',1051,569,1.96,7);
    accountBook('ゴローの帳簿　返金する前',[
      ['屋台の手元にある壺','84壺'],
      ['きのう借りた壺','1023壺'],
      ['全部返すのに足りない分','939壺']
    ],348,72,584);
  }
  function returnHoney(){
    const part=speakingPart();
    if(part===0){
      const settle=beat(0,f.lineStarts[1],f.t);
      picture('refund',1.045+.055*settle,231,160);
      const refund=mix(f.lineStarts[0],f.lineStarts[1],.445);
      if(f.t>=refund){
        ctx.save();ctx.globalAlpha=beat(refund,refund+.32,f.t);
        linedBoard(846,45,369,122);
        label('賞金と返金を合わせて',1030,78,24,mint);
        formula('feeReturned',1030,125,287,46);
        ctx.restore();
      }
    }else if(part===1){
      picture('return',1.024+.052*f.p,257,154);
      tag('ルリから元の持ち主へ','きのうの1023壺',763,49);
    }else{
      paint('dusk');
      bookkeeper(867,576,2.14);
      accountBook('ミミの借用帳',[
        ['みんなが貸した壺','1023壺'],
        ['戻った壺','1023壺'],
        ['ゴローの借金','0壺']
      ],161,98,516);
    }
  }
  function endPond(){
    ctx.drawImage(g.plates.dusk,0,0,width,height);
    const night=ctx.createLinearGradient(0,0,0,height);
    night.addColorStop(0,'rgba(12,31,52,.94)');night.addColorStop(.59,'rgba(21,52,64,.87)');night.addColorStop(1,'rgba(22,53,60,.98)');
    ctx.fillStyle=night;ctx.fillRect(0,0,width,height);
    g.oval(995,127,45,45,'#efdfaf');g.oval(1013,118,42,42,'#1d394c');
    for(let i=0;i<7;i++){
      const x=90+i*173+Math.sin(f.t*.33+i)*32,y=390+i*37%143;
      g.oval(x,y,116+i%3*22,3.2,'rgba(158,191,179,.20)');
    }
    for(const [x,y,w] of [[245,530,126],[863,476,92],[1091,565,75],[513,619,97]]){
      ctx.beginPath();ctx.ellipse(x,y,w,w*.20,-.07,.28,6.09);ctx.lineTo(x,y);ctx.closePath();
      ctx.fillStyle='#344f4b';ctx.fill();ctx.strokeStyle='#6b8374';ctx.lineWidth=1.6;ctx.stroke();
    }
    ctx.save();ctx.filter='brightness(0.18) saturate(0.4)';
    stand('frog',255,518,1.46,5,{angle:-.07});ctx.restore();
    const fog=ctx.createLinearGradient(0,340,0,480);
    fog.addColorStop(0,'transparent');fog.addColorStop(.54,'rgba(178,208,200,.10)');fog.addColorStop(1,'transparent');
    ctx.fillStyle=fog;ctx.fillRect(0,340,width,140);
    label('次 回',155,134,32,'#c8d7bd',serif,'left');
    g.line([[155,172],[679,172]],'#849e93',1.3);
    label('カエルは、おうちにかえる',151,243,55,'#fff1cd',serif,'left');
  }
  function scene(){
    const {shot:n,t,p}=f;
    switch(n){
      case 1:coinFall();break;
      case 2:picture('prayer',1.14+.10*p,163,153);tag('10投目の賭け','最後の512壺',57,49);break;
      case 3:openingCrew();break;
      case 4:coinFall(true,true);
        if(p>.22){ctx.save();ctx.globalAlpha=beat(.22,.34,p);g.box(381,239,518,111,3,'rgba(34,47,41,.86)');
          label('その日の朝',642,291,49,paper,serif);ctx.restore();}break;
      case 5:titleCard();break;
      case 6:picture('book',1.06+.12*p,233,144);break;
      case 7:morningGroup();break;
      case 8:
        if(t<.78){
          paint('meadow');const u=beat(0,.78,t),h=96+86*u,r=h*.145;
          ruriWithCoin(209+412*u,17+450*u,h,.25-.36*u,true,r,'foot',
            (x,y)=>coin(x,y,r,.34,-.14),true);
        }
        else picture('arrival',1.015+.04*p,229,131);
        if(t>1.05){
          g.box(777,40,449,132,6,paper,'#84643a',1.5);
          g.line([[798,110],[1202,110]],'#bca476',1.4);
          label('表',814,75,31,'#2d6653');
          label('賭けた分が戻り、同じ数をもらう',851,75,23,ink,hand,'left');
          label('裏',814,140,31,'#956134');
          label('賭けた分を失う',851,140,23,ink,hand,'left');
        }break;
      case 9:case 10:doublingLesson();break;
      case 11:saleResult(11);tag('練習　1投目','1壺を賭ける');break;
      case 12:
        if(p<.25)saleResult(12,true);else picture('win',1.1+.1*p,271,167);
        if(p>.20){linedBoard(66,45,401,137);
          label('練習　2投目で表',266,80,25,mint);
          formula('gain',266,135,295,49);}break;
      case 13:
        if(t<(f.lineStarts[1]??4.7)-.15){picture('win',2.10+.06*p,303,67);}
        else if(t<(f.lineStarts[2]??8.8)-.15)saleResult(13,true);
        else {paint('meadow');practicePile(420);
          grounded('chick',960,560,1.72,7);megaphone(915,466,.93);}break;
      case 14:ledgerShot();break;
      case 15:byThePile();break;
      case 16:replyPair('penguin','bear');break;
      case 17:
        paint('meadow');
        if(speakingPart()===0)
          stripFormula('元手にも賭ける額にも上限がなければ','lossStreak','毎回独立で表裏は半々。k 回とも裏の確率は0に近づく');
        else{
          standingBoard(250,72,780,346,506);
          label('続けて裏が出る確率',640,141,37,chalk);
          label('1回',420,220,26,mint);label('2回',640,220,26,mint);label('3回',860,220,26,mint);
          formula('tailOne',420,291,100,65);formula('tailTwo',640,291,100,65);formula('tailThree',860,291,100,65);
          label('次の1投も、表と裏は半々',640,370,27,chalk);
        }
        grounded('penguin',1151,580,1.18,7);grounded('chick',154,580,1.18,2);
        break;
      case 18:loanRun();tag('練習の壺を戻して','ここから本番');break;
      case 19:replyPair('bear','penguin','meadow',2,t<(f.lineStarts[1]??3)-.10?7:3,2.24);break;
      case 20:picture('mountain',1.025+.046*p,253,146);
        linedBoard(244,34,792,141);label('本番の元手　みんなから借りた1023壺',640,75,29,mint);
        formula('capital',640,132,675,47);break;
      case 21:saleResult(21);break;
      case 22:threeLosses();break;
      case 23:lossStack();break;
      case 24:
        if(speakingPart()===1)openingCrew();else{
          paint('dusk');
          const hit=.12*f.duration+.37;
          caughtToss(658,449,216,-.06,false,limit(1+(t-hit)/.60,0,1),false,125);
        }
        tag('9連敗で511壺を失う','残り512壺');break;
      case 25:picture('stake',1.17+.12*p,151,165);tag('最後の賭け','残り 512壺',887,48);break;
      case 26:{
        const reply=f.lineStarts[1]??4.75;
        const turn=beat(reply-.43,reply+.20,t);
        picture('stake',mix(1.43,1.78,turn),mix(257,142,turn),153);break;
      }
      case 27:birdAndCoin();break;
      case 28:
        if(p<.19)picture('prayer',1.7,150,152);
        else if(p<.53)openingCrew();
        else if(p<.76)picture('stake',1.84,269,148);
        else {paint('dusk');stand('penguin',671,586,2.42,2,{angle:-.12});
          const q=(p-.76)/.24;coin(948-73*q,50+115*q*q,16,t*4,.3);}break;
      case 29:edgeLanding();break;
      case 30:
        if(speakingPart()===1){paint('dusk');grounded('frog',404,558,2.03,2);
          grounded('penguin',846,564,2.03,7);
          g.oval(601,565,18,3,'rgba(52,36,27,.25)');coin(595,531,32,.99,.08);}
        else picture('edge',1.02+.09*p,256,162);break;
      case 31:picture('sigh',1.64-.07*beat(.12,.92,p),143,143);break;
      case 32:fallingSide();break;
      case 33:
        picture('empty',1.10-.09*p,160,176);
        accountBook('10連敗したゴロー',[['手元の壺','0壺'],['みんなに返す壺','1023壺']],672,51,505);
        break;
      case 34:{
        boardText('10投で打ち切ったときの損益','expectation','当たれば 1 壺　　10 回とも裏なら −1023 壺',103);
        label('約99.9％で小さな勝ち　　約0.1％で大きな負け',639,236,23,mint,sans);
        const i=p<.42?0:p<.79?1:2,span=[[323,546],[612,901],[958,981]][i];
        g.line([[span[0],378],[mix(span[0],span[1],beat([.04,.42,.79][i],[.15,.53,.87][i],p)),378]],'#edc77d',2.5);break;
      }
      case 35:quietCommentary();break;
      case 36:paint('dusk');stand('bear',641,577,3.05,2,{angle:-.07});break;
      case 37:boardText('勝つまでに要る元手の期待値','infiniteCapital','最初の表が k 投目に出る確率は 2 の k 乗分の 1',100);break;
      case 38:boardText('マルチンゲール','martingale','今までの結果を知っても、次の持ち金の期待値は同じ');break;
      case 39:boardText('任意停止定理','stopping','停止時刻に、あらかじめ決まった上限がある');break;
      case 40:
        if(t<2.28){notebook();break;}
        picture('board',1);label('いつ勝負を終える？',637,165,37,chalk);
        label('10投まで',453,248,31,mint);
        label('表が出るまで',797,248,31,mint);
        g.line([[632,235],[632,384]],'#78a68e',1.4);
        label('遅くとも10投で終了',453,328,27,chalk);
        label('何投かかるか分からない',803,328,25,chalk);break;
      case 41:paint('dusk');stand('bear',610,573,2.96,p<.46?7:8,{angle:-.03});
        tag('みんなに返す壺','1023壺',830,67);break;
      case 42:assembleStall();tag('翌朝','ゴローが店主に',900,55);break;
      case 43:stallRules();break;
      case 44:
        if(speakingPart()===2)assembleStall(true);
        else replyPair('rabbit','frog','meadow',2,7,2.04);break;
      case 45:{
        const arrival=f.lineStarts[0]??1.05;
        if(t<arrival){
          assembleStall(true);
          const u=beat(.20,arrival,t);
          if(u>0)flying(1295-318*u,63+399*u,89+47*u,-.35+.24*u,true);
        }else{
          picture('stall',1.025+.04*p,241,158);
          tag('ルリが払う参加料','100壺',833,53);
        }
        break;
      }
      case 46:stallTosses();break;
      case 47:picture('prayer2',1.31+.15*p,155,147);tag('屋台の手持ち','参加料 100壺',834,55);break;
      case 48:
        if(speakingPart()===1){paint('meadow');stand('frog',633,568,2.69,2);}
        else picture('prayer2',1.56+.07*p,152,151);break;
      case 49:stallResult();break;
      case 50:paint('meadow');stripFormula('もし最初の6投が全部裏だったら','odds','賞金は128壺以上。屋台の100壺では足りない');
        grounded('frog',868,598,1.08,7);break;
      case 51:paint('meadow');stripFormula('100壺を超えたら、100壺だけ払う場合','cap','賞金の平均は 約7.6壺');
        grounded('penguin',906,594,1.04,7);break;
      case 52:countStallAndLoss();break;
      case 53:returnHoney();break;
      case 54:picture('gift',1.018+.03*p,229,158);tag('ケロに戻った2壺','1壺をゴローへ',63,44);break;
      case 55:{
        const taste=mix(f.lineStarts[0],f.lineStarts[1],.72);
        if(t<taste){
          picture('gift',1.05+.11*beat(0,taste,t),251,159);
          tag('屋台のもうけ','0壺',53,39);
          tag('ケロの贈り物','1壺',271,39);
        }else{
          const widen=beat(taste+.48,f.lineStarts[1]+.10,t);
          picture('tasting',mix(1.48,1.045,widen),mix(221,247,widen),mix(160,142,widen));
        }
        break;
      }
      case 56:picture('flight',1.028-.024*p,239,130,()=>{
        ctx.drawImage(clearSky,347,22,78,64);
        const u=beat(.04,.81,p),k=1-.85*u;
        ctx.save();ctx.globalAlpha=1-beat(.60,.98,p);
        ctx.drawImage(farewellBird,386+65*u-21*k,54-52*u-16*k,42*k,32*k);ctx.restore();
      });break;
      case 57:picture('board',1);label('きょうの定理',640,163,25,mint,sans);
        label('任意停止定理',640,220,45,chalk,serif);
        label('マルチンゲールと、上限のある停止時刻',636,280,26,chalk,hand);
        formula('bounded',636,324,235,33);
        formula('stopping',636,395,520,57);break;
      case 58:endPond();break;
      default:throw new Error('Missing episode-two cut '+n);
    }
    if((n===56||n===58)&&p>.968){
      ctx.save();ctx.globalAlpha=beat(.968,1,p);ctx.fillStyle='#162d32';ctx.fillRect(0,0,width,height);ctx.restore();
    }
  }
  window.episodeScene={prepare,draw(frame,tools){f=frame;g=tools;ctx=g.ctx;scene();}};
})();
