/* The picnic, the conversation under the stars, and the final walk. */
(() => {
  "use strict";
  const tau=Math.PI*2, skyGold="#ffe8b4",serif='"Yu Mincho","BIZ UDMincho",serif';
  const roles=["bear","rabbit","frog","chick","penguin","blue_bird"];
  const heights=[157,196,149,137,223,129];
  function poly(c,points,fill,line,width=1) {
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
  }
  function blanket(g,x,y,w,h) {
    const c=g.ctx;c.save();c.translate(x,y);
    poly(c,[[-w*.43,-h*.49],[w*.34,-h*.51],[w*.5,h*.26],[w*.44,h*.49],[-w*.41,h*.46],[-w*.5,h*.25]],"#edd5ad");
    c.clip();
    for(let i=-7;i<=7;i++) {
      g.line(i*w/12,-h*.53,i*w/10,h*.53,"rgba(196,108,74,.41)",w*.009);
      g.line(-w*.54,i*h/5,w*.54,i*h/5-h*.04,"rgba(196,108,74,.39)",h*.045);
    }
    c.restore();
  }
  function cake(g,x,y,w,progress,utensil=false) {
    const c=g.ctx, r=w*.45,ry=r*(utensil?.72:.43);
    g.shadow(x,y+ry*.29,r*1.19,.22);
    g.oval(x,y+ry*.08,r*1.17,ry*1.21,"#e5d6b7",2,"#a9916d");
    g.oval(x,y+ry*.065,r,ry,"#d39344",Math.max(1,w*.007),"#864e30");
    g.oval(x,y,r,ry,"#efa544",Math.max(1,w*.006),"#864e30");
    g.oval(x,y-ry*.025,r*.947,ry*.947,"#f9c86a",Math.max(1,w*.0035),"#daa057");
    for(let i=0;i<42;i++){
      const a=i*2.39996,f=.87*Math.sqrt((i+.3)/42);
      g.oval(x+r*Math.cos(a)*f,y+ry*Math.sin(a)*f,Math.max(1,r*(.005+i%4*.004)),Math.max(.6,ry*.013),
        i%3?"#b77a486e":"#ffe2a66e");
    }
    for(let j=0;j<3;j++) {
      const a=(j+1/6)*Math.PI/3,f=g.clamp(progress*3-j);
      if(f<=0)continue;
      const ax=x-r*Math.cos(a),ay=y-ry*Math.sin(a), dx=2*r*Math.cos(a),dy=2*ry*Math.sin(a);
      g.line(ax,ay,ax+f*dx,ay+f*dy,"#875c42",Math.max(1.7,r*.015));
      if(utensil&&f<1) {
        const bx=ax+f*dx,by=ay+f*dy;
        poly(c,[[bx,by],[bx+11,by-12],[bx+95,by-77],[bx+103,by-71]],"#dbe5dd","#7e9093",1.3);
        g.line(bx+100,by-75,bx+153,by-111,"#754f3e",10);
      }
    }
  }
  function picnic(g,s) {
    const p=g.progress,t=s.t,answer=s.lineStarts?.[1]??s.duration*.67;
    if(t>1.02&&t<answer-.05){
      const v=g.clamp((t-1.02)/Math.max(.6,answer-1.07));
      g.paint("meadow",{zoom:1.08,cx:.51,cy:.51});
      blanket(g,645,497,1340,342);
      g.actor("rabbit",336,561,274,{pose:2,look:1,turn:.043});
      cake(g,827,450,402,g.move(v,.02,.94),true);
      return;
    }
    g.paint("meadow",{zoom:1.05+.025*p,cx:.5,cy:.51});
    blanket(g,644,541,1062,154);
    const pos=[[325,537],[455,526],[584,509],[711,515],[844,523],[995,542]];
    for(let i of [2,3,4,1,0,5]) {
      const [x,y]=pos[i],leader=i===1&&t<answer;
      g.actor(roles[i],x,y,heights[i]*.88,{pose:i===5&&t>=answer?8:i<=3?2:7,look:i<=3?1:-1,
        turn:leader?.045: i===5&&t>=answer?-.065:0});
    }
    cake(g,658,555,238,t<answer?.10:1);
    for(let i=0;i<5;i++)g.actor("rabbit",119+i*48,575+i%2*8,67-i%2*3,{pose:2,look:1,speaker:"children"});
    cake(g,269,604,90,1);
  }
  function network(g,p,t) {
    const nodes=[];
    for(let row=0;row<3;row++)for(let col=0;col<8;col++){
      const index=row*8+col;
      const x=128+col*146+(row%2)*54+18*Math.sin(index*13), y=82+row*75+15*Math.cos(index*11.8);
      nodes.push([x,y]);
    }
    const c=g.ctx;c.save();
    for(let i=0;i<nodes.length;i++){
      const [x,y]=nodes[i], visible=g.move(p,i%8*.09/1.6,i%8*.09/1.6+.22);
      const neighbors=[i%8<7?i+1:-1,i<16?i+8:-1,i<16&&i%8<7&&i%3===1?i+9:-1];
      for(const j of neighbors){
        if(j<0)continue;const [xx,yy]=nodes[j],f=visible*(i%5===2?(.71+.29*Math.cos(t*1.4+i)):1);
        c.globalAlpha=.43+.29*visible;
        g.line(x,y,g.mix(x,xx,f),g.mix(y,yy,f),"#ffe3a7",1.9);
      }
      c.globalAlpha=visible;c.shadowColor=skyGold;c.shadowBlur=6;g.circle(x,y,3.6,skyGold);c.shadowBlur=0;
    }
    c.restore();
  }
  function constellation(g,s,shot) {
    const p=g.progress,t=s.t,second=t>=(s.lineStarts?.[1]??s.duration*.69);
    g.paint("dusk",{zoom:1.052+.024*p,cx:shot===33?.48:.55,cy:.43});
    network(g,shot===33?g.move(p,.04,.9):.68+.32*p,t);
    if(shot===33) {
      g.actor("penguin",870,568,247,{pose:7,look:-1,turn:-.036});
      g.actor("chick",453,569,199,{pose:2,look:1,turn:-.09*g.move(t,.3,1.25)});
    } else {
      g.actor("chick",439,562,190,{pose:2,look:1,turn:-.04});
      const nod=(g.move(t,.32,.7)-g.move(t,.72,1.16))*.065;
      g.actor("penguin",814,570,260,{pose:7,look:-1,turn:nod});
      if(!second) {
        g.box(396,96,488,57,3,"rgba(255,242,209,.96)");
        g.text("半分より大きければ、どこまでも",640,125,25,"#534c3d","center");
      }
    }
  }
  function montage(g,s) {
    const tick=Math.min(6.99999,g.progress*7),i=Math.floor(tick),v=tick-i;
    function picture(n,t) {
      if(n===6){
        const rs={...s,shot:27,t:1.9+t*.7,duration:4,line:null,mouth:0,mouths:{},lineStarts:[.4],cueTimes:[]};
        window.drawStory6Rescue({...g,state:rs,progress:.52+t*.09},{shot:27},rs);
      } else g.paint("memory-"+n,{zoom:1.015+t*.065,cx:n%2?.53:.47,cy:.47});
    }
    picture(i,v);
    if(i<6&&v>.8) {
      g.ctx.save();g.ctx.globalAlpha=g.move(v,.80,1);picture(i+1,0);g.ctx.restore();
    }
  }
  let twilightPlate;
  function afterSunset(g) {
    if(twilightPlate)return twilightPlate;
    const source=g.plateImage("dusk"),w=source.width,h=source.height;
    const tile=document.createElement("canvas");tile.width=w;tile.height=h;
    const painter=tile.getContext("2d");painter.drawImage(source,0,0);
    const pixels=painter.getImageData(0,0,w,h), data=pixels.data;
    // The sun sits behind the mountain. Colour-match its orange pigment with
    // paint at the same elevation and retain the darker ridge in front of it.
    for(let y=Math.floor(h*.22);y<h*.36;y++){
      for(let x=Math.floor(w*.71);x<w*.85;x++){
        const i=(y*w+x)*4,amount=g.smooth((81-data[i+2])/40)*g.smooth((data[i]-191)/48);
        if(amount===0)continue;
        const neighbour=(y*w+Math.floor(w*.647+(x-w*.77)*.38))*4;
        for(let channel=0;channel<3;channel++)
          data[i+channel]=g.mix(data[i+channel],data[neighbour+channel],amount);
      }
    }
    for(let i=0;i<data.length;i+=4){
      const r=data[i],b=data[i+2],value=.31*r+.48*data[i+1]+.21*b;
      data[i]=value*.83+r*.11;data[i+1]=value*.76+data[i+1]*.19;data[i+2]=value*.67+b*.23+22;
    }
    painter.putImageData(pixels,0,0);twilightPlate=tile;return tile;
  }
  function night(g,zoom=1.05,focus=.5) {
    const plate=afterSunset(g),dw=1280*zoom,dh=720*zoom;
    g.ctx.drawImage(plate,-(dw-1280)*focus,-(dh-720)*.44,dw,dh);
    const s=g.state,c=g.ctx;c.save();
    const blue=c.createLinearGradient(0,0,0,720);
    blue.addColorStop(0,"rgba(32,47,87,.78)");blue.addColorStop(.58,"rgba(61,69,104,.63)");
    blue.addColorStop(1,"rgba(49,53,83,.43)");c.fillStyle=blue;c.fillRect(0,0,1280,720);
    for(let i=0;i<29;i++) {
      const noise=n=>{const value=Math.sin(n*127.21+24.6)*311.567;return value-Math.floor(value);};
      const x=190+noise(i*2+1)*1030,y=22+noise(i*2+2)*192;
      const a=.51+.27*Math.sin(s.t*.65+i*2.17);
      c.globalAlpha=a;g.circle(x,y,1.6+i%3*.43,"#fff0c8");
      if(i%8===2){g.line(x-4,y,x+4,y,"#ffefc0",1.3);g.line(x,y-5,x,y+5,"#ffefc0",1.3);}
    }
    for(let i=0;i<9;i++){
      const x=(i*159+Math.sin(s.t*.3+i)*16+1280)%1280,y=455+i*29%130+Math.cos(s.t*.52+i)*8;
      c.globalAlpha=.15+.32*(.5+.5*Math.sin(s.t*.9+i*1.7));g.circle(x,y,2.5,"#ffedb6");
    }
    c.restore();
  }
  const starCircle=[
    ["bear",244,583,147,2],["rabbit",397,567,181,2],["frog",523,557,144,2],
    ["chick",665,575,137,2],["penguin",846,570,217,7],["blue_bird",995,578,132,7],
  ];
  function talkCircle(g,s) {
    night(g,1.065);
    for(const i of [2,1,4,3,5,0]){
      const [r,x,y,h,pose]=starCircle[i];
      g.actor(r,x,y,h,{pose,look:i<4?1:-1,
        turn:i===3?-.085*g.move(s.t,.22,1.21):(i===4?.038:0)});
    }
  }
  function answer(g,s) {
    const p=g.progress,t=s.t;
    night(g,1.073,.60);
    const settle=g.move(t,.08,.85),beat=g.move(p,.40,.56)-g.move(p,.65,.82);
    g.actor("chick",626+12*settle,574,280,{pose:2,look:1,turn:-.047-.046*beat,emphasis:beat});
  }
  function faces(g,s) {
    const sequence=["bear","rabbit","frog","blue_bird","penguin","chick"],p=g.progress;
    const index=Math.min(sequence.length-1,Math.floor(p*sequence.length)),beat=p*6-index;
    const role=sequence[index],left=index%2===0;
    night(g,1.047+.024*beat,left?.38:.70);
    if(role==="blue_bird") {
      g.actor("blue_bird",688,567,265,{pose:7,look:-1,turn:-.045*g.move(beat,.12,.73)});
    } else {
      g.actor(role,left?598:683,574,role==="penguin"?328:272,{pose:left?2:7,look:left?1:-1,
        turn:(left?1:-1)*(.018+.035*Math.sin(beat*Math.PI))});
    }
  }
  function dryReply(g,s) {
    night(g,1.074,.57);
    g.actor("chick",423,562,181,{pose:2,look:1});
    const pause=g.move(s.t,.2,.7)-g.move(s.t,1.08,1.45);
    g.actor("penguin",804,573,295,{pose:7,look:-1,turn:-.035*pause,wingLift:.58*pause});
  }
  function tumble(g,s) {
    night(g,1.051);
    const onset=s.lineStarts?.[0]??.35,t=s.t;
    for(let i=0;i<6;i++) {
      const role=roles[i],x=163+i*182,y=566+i%2*7,h=heights[i]*.90;
      const local=t-onset-i*.061;
      const tip=g.move(local,.10,.56),recover=g.move(local,1.08,1.63);
      const angle=.97*tip-.44*recover;
      const flight=Math.max(0,Math.sin(Math.PI*g.clamp((local-.01)/.51)));
      g.shadow(x+32*tip,y+7,h*.41,.22);
      g.actor(role,x+17*tip,y-49*flight+12*tip,h,{pose:i%2?7:2,look:i<3?1:-1,
        turn:angle,emphasis:g.move(local,.51,.65)-g.move(local,.75,.90),shadow:false});
      const dust=local-.49;
      if(dust>0&&dust<.4){
        const v=dust/.4;g.oval(x+56+v*21,y+8-v*10,3+v*7,2+v*3,"rgba(218,224,197,"+(.42*(1-v))+")");
      }
    }
  }
  function laughter(g,s) {
    const p=g.progress,t=s.t;
    night(g,1.068,.55);
    const smiles=g.move(p,.76,.9);
    g.actor("rabbit",273,546,174,{pose:smiles>.78?8:2,look:1,turn:.05*Math.sin(t*6)*smiles});
    g.actor("chick",454,569,167,{pose:2,look:1,turn:-.037});
    g.actor("penguin",766,578,247,{pose:smiles>.68?8:7,look:-1,turn:.039*g.move(p,.32,.45)});
    g.actor("frog",998,554,158,{pose:smiles>.86?8:7,look:-1,turn:-.057*Math.sin(t*7)*smiles});
    if(p>.76) {
      const v=g.move(p,.76,.97);
      for(let i=0;i<4;i++)g.oval(1005+i*13,389-42*v-i%2*9,2.7,4,"rgba(255,224,151,"+(1-v)+")");
    }
  }
  const cubeFaces=[
    [[0,0,1],[1,0,0],[0,1,0],6],[[0,0,-1],[-1,0,0],[0,1,0],1],
    [[1,0,0],[0,0,-1],[0,1,0],3],[[-1,0,0],[0,0,1],[0,1,0],4],
    [[0,1,0],[1,0,0],[0,0,-1],2],[[0,-1,0],[1,0,0],[0,0,1],5],
  ];
  const dots={1:[[0,0]],2:[[-.44,-.44],[.44,.44]],3:[[-.44,-.44],[0,0],[.44,.44]],
    4:[[-.44,-.44],[.44,-.44],[-.44,.44],[.44,.44]],5:[[-.44,-.44],[.44,-.44],[0,0],[-.44,.44],[.44,.44]],
    6:[[-.44,-.53],[.44,-.53],[-.44,0],[.44,0],[-.44,.53],[.44,.53]]};
  function die(g,x,y,scale,t,light) {
    const c=g.ctx,ax=.42+tau*t,ay=-.55+3.40*t,az=-.12-tau*t;
    const [sx,cx,sy,cy,sz,cz]=[Math.sin(ax),Math.cos(ax),Math.sin(ay),Math.cos(ay),Math.sin(az),Math.cos(az)];
    function rotate([a,b,d]) {const y=b*cx-d*sx,z=b*sx+d*cx,xx=a*cy+z*sy;
      return [xx*cz-y*sz,xx*sz+y*cz,-a*sy+z*cy];}
    const screen=p=>{const [xx,yy,zz]=rotate(p),k=scale/(1-.07*zz);return [x+xx*k,y-yy*k];};
    const faces=cubeFaces.map(([n,u,v,num])=>({n,u,v,num,angle:rotate(n)})).filter(f=>f.angle[2]>.015);
    faces.sort((a,b)=>a.angle[2]-b.angle[2]);
    for(const {n,u,v,num,angle} of faces){
      const pix=(a,b)=>screen(n.map((d,k)=>d+a*u[k]+b*v[k]));
      const lum=Math.round(198+32*angle[1]+14*angle[2]);
      poly(c,[pix(-1,-1),pix(1,-1),pix(1,1),pix(-1,1)],"rgb("+Math.min(255,lum+25)+","+Math.min(250,lum+12)+","+Math.max(150,lum-12)+")","#957d67",1.1);
      for(const [a,b] of dots[num]) {
        const rim=Array.from({length:15},(_,i)=>pix(a+.139*Math.cos(i*tau/15),b+.139*Math.sin(i*tau/15)));
        poly(c,rim,light?"#ffd672":"#354351");
      }
    }
  }
  function dawn(g,s) {
    const p=g.progress,travel=g.move(p,.035,.76);
    g.paint("coast",{zoom:1.13-.10*g.smooth(p),cx:.53,cy:.47});
    const x=364+352*travel, hop=26*Math.abs(Math.sin(Math.PI*travel*3))*(1-travel);
    g.shadow(x,555,55,.24);die(g,x,514-hop,30,travel,p>.75);
    g.actor("penguin",919,554,121,{pose:4,look:1});
    g.fly(688+374*p,337-170*p,113-72*p,{turn:-.16,phase:s.t*3.12});
    if(p>.80) {
      const v=g.move(p,.80,.95),r=19*Math.sin(v*Math.PI);
      g.line(x+20-r,489,x+20+r,489,"#fff7ba",2);g.line(x+20,489-r,x+20,489+r,"#fff7ba",2);
    }
  }
  function farewell(g,s) {
    const p=g.progress,t=s.t,c=g.ctx;
    const wideAt=Math.min(3.1,s.duration*.29);
    if(t<wideAt) {
      g.paint("meadow",{zoom:1.066,cx:.49,cy:.48});
      g.actor("rabbit",302,550,170,{pose:2,look:1});
      g.actor("chick",638,574,257,{pose:1,look:1,turn:-.041*Math.sin(2*t)});
      g.actor("blue_bird",970,552,150,{pose:7,look:-1});
      return;
    }
    const v=g.move(t,wideAt,s.duration-.85), step=t*5.24, scale=1-.29*v;
    g.paint("dusk",{zoom:1.08-.053*v,cx:.51,cy:.45});
    const ordered=["bear","frog","chick","penguin","rabbit","blue_bird"];
    const aims=[134,127,103,175,149,106], widths=[113,108,80,108,88,80];
    const x0=646+36*v,feet=580-62*v;
    let x=x0-widths.reduce((a,b)=>a+b,0)*scale/2;
    ordered.forEach((role,i)=>{
      const w=widths[i]*scale;
      g.actor(role,x+w/2,feet+(i%2)*6,aims[i]*scale,{pose:4,walk:.67,phase:step-i*.46,look:1});
      x+=w;
    });
    for(let i=0;i<5;i++){
      const xx=x0+(-167+i*61)*scale,ground=feet+29+(i%2)*5;
      g.actor("rabbit",xx,ground,72*scale,{pose:4,walk:.86,phase:step*1.13+i*1.52});
    }
    const title=g.move(p,.51,.68);
    c.save();c.globalAlpha=title;
    g.box(343,113,594,128,3,"rgba(251,234,194,.95)");
    c.textAlign="center";c.textBaseline="middle";c.fillStyle="#794f3e";c.font="30px Georgia,serif";
    c.fillText("almost surely",640,151);c.fillStyle="#503e36";c.font="43px "+serif;
    c.fillText("おしまい",640,206);c.restore();
  }
  const draws={32:picnic,33:(g,s)=>constellation(g,s,33),34:(g,s)=>constellation(g,s,34),
    35:montage,36:talkCircle,37:answer,38:faces,39:dryReply,40:tumble,41:laughter,42:dawn,44:farewell};
  window.drawStory6Final=(g,shot,s)=>draws[shot.shot](g,s);
})();
