(() => {
  'use strict';
  const chalk='#ffefd0', amber='#ffc878', sage='#a1cfab', rose='#f5a78e', teal='#97bdbd';
  const serif='"Yu Mincho","UD Digi Kyokasho N-R",serif';
  const ivory='#fff3d6', sans='"Yu Gothic",Meiryo,sans-serif';
  const equations = new Map();
  window.prepareStory4Equations = async function(load, film) {
    await MathJax.startup.promise;
    const expressions = new Set(film.shots.flatMap(s=>(s.board?.rows||[]).flatMap(r=>
      Array.from(r.matchAll(/\$([^$]+)\$/g),m=>m[1]))));
    await Promise.all([...expressions].map(async tex => {
      const output = MathJax.tex2svg(tex,{display:true});
      if (output.querySelector('[data-mml-node="merror"]')) throw Error('Invalid equation: '+tex);
      const svg = output.querySelector('svg');
      const [, , width, height] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
      svg.setAttribute('width',Math.ceil(width/8)); svg.setAttribute('height',Math.ceil(height/8));
      const xml = new XMLSerializer().serializeToString(svg).replace(/currentColor/g,ivory);
      equations.set(tex,{img:await load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml)),
                         width:width/1000, height:height/1000});
    }));
  };
  window.createStory4BoardGraphics = function(ctx) {
    const clamp = (x, lo=0, hi=1) => Math.min(hi, Math.max(lo,x));
    const ease = x => { x=clamp(x); return x*x*(3-2*x); };
    function label(message,x,y,size,fill=ivory,align='left',font=sans,maxWidth) {
      ctx.font=size+'px '+font; ctx.fillStyle=fill; ctx.textAlign=align; ctx.textBaseline='middle';
      if (maxWidth) ctx.fillText(message,x,y,maxWidth); else ctx.fillText(message,x,y);
    }
    function line(x,y,xx,yy,color,width=2) {
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.lineCap='round';ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    function dot(x,y,r,color) {
      if (r<=0) return;
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
    }
    function mathRow(row,cx,y,size,maxWidth) {
      const parts=row.split(/\$([^$]+)\$/);
      ctx.font=size+'px '+serif;
      const widths=parts.map((v,i)=>i%2?equations.get(v).width*size:ctx.measureText(v).width);
      const sum=widths.reduce((a,b)=>a+b,0), scale=Math.min(1,maxWidth/Math.max(sum,1));
      let x=cx-sum*scale/2;
      parts.forEach((v,i)=>{
        const w=widths[i]*scale;
        if(i%2) {
          const e=equations.get(v), h=e.height*size*scale;
          ctx.drawImage(e.img,x,y-h/2,w,h);
        } else if(v) label(v,x,y,size*scale,ivory,'left',serif);
        x+=w;
      });
    }
    return {ctx,label,line,dot,mathRow,clamp,ease};
  };
  const lerp=(x,y,t)=>x+(y-x)*t;
  function oval(ctx,x,y,rx,ry,fill,stroke,w=2) {
    ctx.beginPath();ctx.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,Math.PI*2);
    if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke();}
  }
  function sprout(g,x,y,r,root) {
    const {ctx,line}=g;
    ctx.save(); ctx.translate(x,y); ctx.scale(r/40,r/40); ctx.lineJoin='round';
    if(root) {
      ctx.beginPath();ctx.moveTo(-13,-9);ctx.quadraticCurveTo(-7,-17,10,-10);
      ctx.quadraticCurveTo(16,-3,-8,26);ctx.quadraticCurveTo(-16,7,-13,-9);
      ctx.fillStyle='#e99c63';ctx.fill();ctx.strokeStyle='#654335';ctx.lineWidth=2;ctx.stroke();
      line(-4,-11,-9,-23,'#657b50',3);line(-4,-11,7,-22,'#657b50',3);
      line(-11,0,-4,3,'#8e5741',2);line(0,9,4,7,'#8e5741',2);
    } else {
      for(const a of [-.74,.03,.76]){
        ctx.save();ctx.translate(0,15);ctx.rotate(a);
        ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-15,-11,-9,-25,0,-34);
        ctx.bezierCurveTo(12,-19,9,-9,0,0);ctx.fillStyle='#608d60';ctx.fill();
        line(0,-1,0,-27,'#c9d49a',1.7);ctx.restore();
      }
    }
    ctx.restore();
  }
  function coin(g,x,y,r,root,gold,angle=1) {
    const {ctx}=g;ctx.save();ctx.translate(x,y);ctx.scale(Math.max(.10,Math.abs(angle)),1);
    oval(ctx,1,5,r,r,'#544032');
    const metal=ctx.createLinearGradient(-r,-r,r,r);
    metal.addColorStop(0,gold?'#ffe19a':'#ebc7a0');metal.addColorStop(.49,gold?'#e2a44f':'#c18967');
    metal.addColorStop(1,gold?'#a66d39':'#815846');
    oval(ctx,0,0,r,r,metal,'#5d4638',2.5);oval(ctx,0,0,r*.83,r*.83,null,'#f1c88e',2);
    for(let i=0;i<32;i++){const a=i*Math.PI/16;g.line(Math.cos(a)*r*.88,Math.sin(a)*r*.88,
      Math.cos(a)*r*.94,Math.sin(a)*r*.94,'#946f4c',1.1);}
    sprout(g,0,0,r*.92,root);ctx.restore();
  }
  function rabbit(g,x,y,r,fill) {
    const {ctx}=g;
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    for(const [dx,a] of [[-.30,-.19],[.29,.17]]) {
      ctx.save();ctx.translate(dx,-.45);ctx.rotate(a);oval(ctx,0,-.17,.17,.50,fill);ctx.restore();
    }
    oval(ctx,0,.12,.61,.53,fill);oval(ctx,-.23,.09,.058,.07,'#3c4443');oval(ctx,.23,.09,.058,.07,'#3c4443');
    ctx.restore();
  }
  function lantern(g,x,y,r,on,t) {
    const {ctx,line,clamp}=g;
    ctx.save();ctx.translate(x,y);ctx.rotate(.017*Math.sin(t*.77+x*.024));
    const intensity=clamp(on)*(.95+.05*Math.sin(t*3.5+x));
    if(intensity>0){
      const glow=ctx.createRadialGradient(0,0,r*.24,0,0,r*2.5);
      glow.addColorStop(0,'rgba(255,180,87,'+(.56*intensity)+')');glow.addColorStop(1,'rgba(245,146,65,0)');
      ctx.fillStyle=glow;ctx.fillRect(-r*2.5,-r*2.5,5*r,5*r);
    }
    line(0,-r*1.69,0,-r*.90,'#b6a183',2);oval(ctx,0,0,r*.76,r,'#596568','#282e35',2);
    if(intensity>0){ctx.save();ctx.globalAlpha*=intensity;const paper=ctx.createRadialGradient(-r*.17,-r*.15,2,0,0,r);
      paper.addColorStop(0,'#fff4bc');paper.addColorStop(.63,'#ffcf77');paper.addColorStop(1,'#d59049');
      oval(ctx,0,0,r*.74,r*.97,paper);ctx.restore();}
    for(const dy of [-.74,-.46,-.17,.17,.46,.74]) {
      const width=Math.sqrt(1-dy*dy)*r*.74;
      ctx.beginPath();ctx.moveTo(-width,dy*r);ctx.quadraticCurveTo(0,dy*r+r*.09,width,dy*r);
      ctx.strokeStyle='#654f4659';ctx.lineWidth=1.7;ctx.stroke();
    }
    line(-r*.32,-r*.91,r*.32,-r*.91,'#514439',r*.13);line(-r*.32,r*.91,r*.32,r*.91,'#514439',r*.13);
    ctx.restore();
  }
  function meanTree(g,t) {
    const {ctx,label,line,ease}=g;
    const generations=[231,329,436];
    const first=ease((t-.64)/.48);
    const second=ease((t-2.18)/.62);
    for(const [i,y] of generations.entries())
      label('第'+i+'世代',88,y,20,chalk);
    line(385,169,385,516,'#c9c8aa41',1.3);

    function endBranch(x) {
      const y=generations[2];
      ctx.save();ctx.setLineDash([4,6]);
      line(x,generations[1]+18,x,y-10,rose,2);
      ctx.restore();
      label('裏',x+17,382,18,rose);
      line(x-6,y-6,x+6,y+6,rose,2.6);
      line(x-6,y+6,x+6,y-6,rose,2.6);
    }

    for(const [x,continues] of [[265,true],[502,false]]){
      const color=continues?sage:rose;
      const left=x-42, right=x+42;
      label(continues?'続く一例':'絶える一例',x,178,27,color,'center',serif);
      rabbit(g,x,generations[0],22,chalk);

      ctx.save();ctx.globalAlpha*=first;
      for(const child of [left,right]){
        line(x,generations[0]+15,child,generations[1]-21,teal,2.7);
        rabbit(g,child,generations[1],22,chalk);
      }
      label('表',x,281,20,sage,'center');
      ctx.restore();

      ctx.save();ctx.globalAlpha*=second;
      endBranch(right);
      if(continues){
        for(const child of [left-27,left+27]){
          line(left,generations[1]+17,child,generations[2]-22,sage,2.7);
          rabbit(g,child,generations[2],22,chalk);
        }
        label('表',left,381,18,sage,'center');
      }else endBranch(left);
      label(continues?'2匹':'0匹',x,499,31,color,'center',serif);
      ctx.restore();
    }
  }
  function tree(g,mode,p) {
    const {line,label,ease}=g;
    const levels= mode==='frogTree'?[[0],[]]:mode==='bearTree'?[[0],[-1,1],[-1.5,-.5,.5,1.5],[-1.75,-1.25,-.75,-.25,.25,.75,1.25,1.75],[]]:
      [[0],[-.72,.72],[-1.15,-.31],[-.70,.12],[-1.11,-.29]];
    const thresholds=mode==='bearTree'?[0,.02,.05,.10,.53]:mode==='frogTree'?[0,.18]:levels.map((_,i)=>i*.14);
    const x=v=>370+111*v, y=i=>193+i*(levels.length>3?72:110);
    for(let i=0;i<levels.length;i++){
      const alpha=ease((p-thresholds[i])/.09);if(!alpha)continue;
      g.ctx.save();g.ctx.globalAlpha*=alpha;
      label('第'+i+'世代',89,y(i),16,'#ead2ab');
      for(const [j,v] of levels[i].entries()){
        if(i){const parent=mode==='chickTree'&&i>1?(i===3?1:0):Math.floor(j/2);
          const px=x(levels[i-1][parent]);
          line(px,y(i-1)+12,lerp(px,x(v),alpha),lerp(y(i-1)+12,y(i)-13,alpha),'#e2be89',2.8);}
        oval(g.ctx,x(v),y(i),14,14,'#b38657','#e6ca8b',1.6);
        rabbit(g,x(v),y(i)+1,14,'#ffe9bc');
      }
      if(!levels[i].length){
        for(const v of levels[i-1]) {const px=x(v);line(px,y(i-1)+14,px,y(i)-15,'#ba9c7d',2);
          line(px-5,y(i)-7,px+5,y(i)+5,rose,3);line(px+5,y(i)-7,px-5,y(i)+5,rose,3);}
        label('0匹',370,y(i)+24,20,amber,'center');
      }
      g.ctx.restore();
    }
  }
  function cobweb(g,p,supercritical) {
    const {ctx,line,label,dot,clamp}=g;
    const ox=131,oy=499,w=440,h=316, X=v=>ox+v*w,Y=v=>oy-v*h;
    const a=supercritical?.25:.5, f=u=>a+(1-a)*u*u;
    for(const q of [.25,.5,.75,1]){line(X(q),Y(0),X(q),Y(1),'#c7d8d222',1);
      line(X(0),Y(q),X(1),Y(q),'#c7d8d222',1);}
    line(ox,oy,X(1.04),oy,chalk,2);line(ox,oy,ox,Y(1.07),chalk,2);
    line(ox,oy,X(1),Y(1),'#d7e4d9',2);
    ctx.beginPath();ctx.moveTo(ox,Y(a));for(let i=1;i<=90;i++)ctx.lineTo(X(i/90),Y(f(i/90)));
    ctx.strokeStyle=rose;ctx.lineWidth=4;ctx.stroke();
    label('y = f(s)',ox+5,Y(a)-19,19,rose);label('y = s',X(.78),Y(.78)+25,18,chalk);
    label('0',ox-14,oy+14,17,chalk);label('1',X(1)-4,oy+18,17,chalk);label('1',ox-23,Y(1),17,chalk);
    label('s',X(1.05),oy+13,18,chalk);label('y',ox-15,Y(1.08),18,chalk);
    const travel=clamp((p-.08)/.73)**(supercritical?1:1.60)*(supercritical?8:30);
    let u=0;for(let i=0;i<Math.ceil(travel);i++){const v=f(u),frac=Math.min(1,travel-i);
      line(X(u),Y(u),X(u),Y(lerp(u,v,clamp(frac*2))),amber,3.2);
      if(frac>.5)line(X(u),Y(v),X(lerp(u,v,2*frac-1)),Y(v),amber,3.2);
      u=v;}
    const r=supercritical?1/3:1;
    dot(X(r),Y(r),5.8,amber);
    if(supercritical){dot(X(1),Y(1),4.2,chalk);g.ctx.save();g.ctx.setLineDash([4,5]);
      line(X(r),Y(0),X(r),Y(r),sage,1.4);g.ctx.restore();label('⅓',X(r),oy+19,19,amber,'center');}
  }
  function worlds(g,p) {
    const alive=new Map([[4,12],[17,12],[26,14],[38,12],[51,12],[65,14],[72,12],[97,12]]);
    let n=0;for(let j=0;j<10;j++)for(let i=0;i<10;i++,n++){
      const x=110+i*43,y=172+j*31,size=alive.get(n);
      const lit=size&&p>.08+(n%11)*.022;
      g.ctx.fillStyle=lit?'#dcae75':'#526566';g.ctx.fillRect(x,y,36,24);
      if(lit)for(let k=0;k<size;k++)g.dot(x+4.7+(k%7)*4.45,y+6.3+Math.floor(k/7)*9,1.8,'#5c433d');
    }
    g.label('92の世界で絶滅',110,509,17,teal);g.label('8の世界に計100匹（例）',534,533,16,amber,'right');
  }
  function chapterTime(s,i,fraction) {
    return s.cues?.[i]?.start ?? fraction*s.duration;
  }
  function branchingLaw(g,s) {
    const {ctx,line,label}=g;
    const tails=chapterTime(s,1,.22), heads=chapterTime(s,2,.43), product=chapterTime(s,3,.8);
    rabbit(g,357,193,26,chalk);
    line(346,214,223,268,teal,3);line(370,214,475,268,teal,3);
    if(s.t>=tails&&s.t<heads)oval(ctx,216,297,40,40,null,rose,2);
    if(s.t>=heads)oval(ctx,486,297,40,40,null,sage,2);
    coin(g,216,297,32,true,false); coin(g,486,297,32,false,false);
    label('裏　子ども0匹',216,354,23,rose,'center');label('表　子ども2匹',486,354,23,sage,'center');
    if(s.t>=tails)label('ここで絶える',216,437,22,rose,'center');
    if(s.t>=heads){line(485,377,426,417,teal,2);line(488,377,545,417,teal,2);
      for(const x of [425,545]) {rabbit(g,x,434,19,sage);label('絶滅確率 q',x,479,18,amber,'center');}}
    if(s.t>=product)label('両方が絶える',485,519,21,chalk,'center');
  }
  function boardTitle(g,title,size=40) {
    g.label(title,84,89,size,chalk,'left',serif,1100);
    g.line(87,132,1193,132,'#e3c38a71',1.4);
    g.line(87,132,171,132,amber,3);
  }
  function shadeTokens(ctx) {
    const shade=ctx.createLinearGradient(0,0,0,620);
    shade.addColorStop(0,'#21171564');shade.addColorStop(1,'#211715c5');
    ctx.fillStyle=shade;ctx.fillRect(0,0,1280,720);
  }
  function rabbitToken(g,x,y) {
    oval(g.ctx,x,y,37,37,'#b38657','#e6ca8b',2);
    rabbit(g,x,y,26,chalk);
  }
  window.drawStory4GameExample=(g,s)=>{
    const {ctx,label,line,ease}=g;
    const birth=chapterTime(s,2,.31), end=chapterTime(s,3,.55);
    const toss=birth+(end-birth)*.47;
    shadeTokens(ctx);
    boardTitle(g,'家系ゲームの一例');
    label('最初の世代',248,193,28,chalk,'center',serif);
    label('子どもの世代',590,193,28,chalk,'center',serif);
    label('さらに次の世代',982,193,28,chalk,'center',serif);
    line(396,228,396,512,'#e3c38a53',1.5);
    line(808,228,808,512,'#e3c38a53',1.5);
    rabbitToken(g,187,357);
    label('1匹',187,427,27,chalk,'center');
    if(s.t<birth)return;
    coin(g,288,357,29,false,false);
    label('表',288,409,22,sage,'center');
    if(s.t>=toss)label('1匹ずつ、1回',624,237,22,chalk,'center');
    for(const [i,y] of [277,437].entries()){
      const opacity=ease((s.t-birth-i*.16)/.38);
      if(!opacity)continue;
      ctx.save();ctx.globalAlpha*=opacity;
      line(329,357,466,y,sage,3);
      rabbitToken(g,532,y);
      const turn=ease((s.t-toss-i*.35)/.68);
      if(turn){
        coin(g,674,y,31,turn>.38,false,Math.cos(turn*3*Math.PI));
        if(turn>=1)label('裏',674,y+49,24,rose,'center');
      }
      if(turn>=1){
        line(728,y,881,y,rose,3);
        label('子ども0匹',982,y,32,rose,'center',serif);
      }
      ctx.restore();
    }
    if(s.t>=end)label('次の世代は0匹。家系はここでおしまい。',640,565,28,chalk,'center',serif);
  };
  function coinFaces(g,s,golden) {
    const {ctx,label}=g;
    const revealFront=chapterTime(s,1,.27), revealBack=chapterTime(s,2,.57);
    const frontFocus=golden ? s.t>=revealFront : s.t>=revealFront&&s.t<revealBack;
    if(frontFocus)oval(ctx,231,284,73,73,null,sage,2.4);
    if(!golden&&s.t>=revealBack&&s.t<chapterTime(s,3,.82))oval(ctx,478,284,73,73,null,rose,2.4);
    coin(g,231,284,63,false,golden);
    coin(g,478,284,63,true,golden);
    label('表（葉）',231,383,27,sage,'center',serif);
    label('裏（根）',478,383,27,rose,'center',serif);
    rabbit(g,205,449,20,chalk);rabbit(g,257,449,20,chalk);
    label('子ども2匹',231,499,25,chalk,'center');
    label('子ども0匹',478,499,25,chalk,'center');
  }
  window.drawLanternStudy=(g,n,s)=>{
    const {ctx,label,ease,clamp}=g, p=s.t/s.duration;
    if(n===32){
      const x0=115;
      ctx.save();ctx.globalAlpha*=ease(s.t/.55);
      const shadow=ctx.createRadialGradient(209,312,57,209,312,196);
      shadow.addColorStop(0,'#192831cb');shadow.addColorStop(.6,'#192831b0');shadow.addColorStop(1,'#19283100');
      ctx.fillStyle=shadow;ctx.fillRect(8,112,404,400);
      for(let i=0;i<3;i++)lantern(g,x0+i*94,288,34,i===1?0:1,s.t);
      ctx.shadowColor='#15262d';ctx.shadowBlur=6;label('3回に2回は続く',x0+94,364,25,chalk,'center',serif);
      ctx.restore();return;
    }
    if(n===15){
      lantern(g,640,380,69,1,s.t);
      for(let i=0;i<8;i++){const a=ease((p-.04*i)/.33);if(!a)continue;
        const x=640+(i-3.5)*73*a,y=366-(95+Math.sin(i*Math.PI/7)*111)*a;
        g.line(640,333,x,y,'#caa576',1.7);lantern(g,x,y,13*a,1,s.t);}
      return;
    }
    label('少なくとも 1 家系が残る確率',640,111,35,chalk,'center',serif);
    const k=Math.min(3,Math.floor(p*4)), keep=[5,4,2,1], previous=k?keep[k-1]:5;
    for(let i=0;i<5;i++){
      const lit=i<keep[k]?1:i<previous?1-ease((p*4-k)*4):0;
      lantern(g,294+i*173,302,49,lit,s.t);
    }
    label('ランタンは、ある一例',640,408,18,teal,'center');
    const phases=[[1,97],[10,53],[30,25],[100,9]];
    phases.forEach(([generation,value],i)=>{
      const x=270+247*i;label('第'+generation+'世代',x,477,19,i===k?amber:teal,'center');
      label(value+'%',x,521,i===k?42:32,i===k?chalk:teal,'center',serif);
      if(i===k)g.line(x-44,553,x+44,553,amber,2.8);
    });
  };
  window.drawEpisodeMath=(g,shot,s,key)=>{
    const {ctx,line,label,ease,mathRow}=g, board=shot.board, n=shot.shot;
    const p=s.t/s.duration, diagram=board.diagram;
    if(key==='tokens')shadeTokens(ctx);
    boardTitle(g,board.title,n===39?37:40);
    if(diagram) {
      if(['twoCoins','goldCoins'].includes(diagram)){
        coinFaces(g,s,n===29);
      } else if(diagram==='meanTree')meanTree(g,s.t);
      else if(diagram.endsWith('Tree')&&diagram!=='extinctionTree'){
        tree(g,diagram,key==='tokens'?(s.t-1.68)/Math.max(1,s.duration-1.68):p);
      }
      else if(diagram==='extinctionTree')branchingLaw(g,s);
      else if(diagram==='critical'||diagram==='supercritical')cobweb(g,p,diagram==='supercritical');
      else if(diagram==='worlds')worlds(g,p);
      else if(diagram==='fiveFamilies'){
        for(let i=0;i<5;i++) {const a=ease((s.t-.1-i*.18)/.35);lantern(g,159+i*96,318,31,a,s.t);
          label('⅓',159+i*96,390,26,amber,'center',serif);}
        label('独立な5家系',353,463,25,chalk,'center',serif);
      }
      line(636,169,636,527,'#c9c8aa57',1.3);
    }
    const rows=board.rows, cx=diagram?915:640, width=diagram?485:1030;
    const start=rows.length>=5?173:190, space=(531-start)/rows.length;
    const entries=s.lines||[], first=entries[0]?.start||.5, last=entries[0]?.end||s.duration-.5;
    const cutProgress={17:[0,.16,.60],18:[0,.14,.33,.76],
      24:[0,.18,.35,.49,.61,.75],30:[0,.12,.26,.49],39:[0,.19,.54]};
    const cueReveals={6:[0,3,3,3],12:[0,1,1],16:[0,1,2,3],29:[0,1,1,1]};
    rows.forEach((row,i)=>{
      const fractions=cutProgress[n];
      const cue=cueReveals[n]?.[i];
      const at=cue===undefined
        ? (fractions&&i?first+fractions[i]*(last-first):i*.105)
        : chapterTime(s,cue,i/(rows.length+1));
      const alpha=i===0?1:ease((s.t-at)/.26);
      if(!alpha)return;
      ctx.save();ctx.globalAlpha*=alpha;
      const size=n===20?100:diagram?(rows.length>4?27:31):(rows.length<=2?52:40);
      mathRow(row,cx,start+space*(i+.5)+(1-alpha)*6,size,width);
      ctx.restore();
    });
  };
})();
