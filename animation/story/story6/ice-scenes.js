/* The north shore of the island, drawn from the first episode's coastal plate. */
(() => {
  "use strict";
  const ink = "#304e4a", cream = "#fff1cc", serif = '"Yu Mincho","BIZ UDMincho",serif';
  const display = '"UD Digi Kyokasho N-R","Yu Mincho",serif';

  function polygon(c, vertices, fill, stroke, weight = 1) {
    c.beginPath();
    vertices.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
    c.closePath(); c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = weight; c.stroke(); }
  }
  function lettering(c, words, x, y, size, fill, face = serif, align = "left") {
    c.font = size + "px " + face; c.textAlign = align; c.textBaseline = "middle";
    c.fillStyle = fill; c.fillText(words,x,y);
  }
  function coast(g,s) {
    const p=g.progress;
    g.paint("coast",{zoom:1.04+.024*p,cx:.47+.035*p,cy:.47});
    for(let i=0;i<15;i++) {
      const x=(74+i*119+s.t*(6+i%3))%1340-30, y=303+(i*29%85);
      const a=Math.max(0,Math.sin(s.t*1.4+i*2.3))*.45;
      g.line(x,y,x+5+i%17,y-.8,"rgba(255,251,213,"+a+")",1.6);
    }
  }
  // Follow the painted water down to the actors' feet. Keep the original island,
  // lighthouse and coastline visible on the horizon as the camera moves offshore.
  let oceanPlate;
  function sea(g,s) {
    const c=g.ctx;
    if(!oceanPlate){
      const im=g.plateImage("coast"),w=im.width,h=im.height,waterline=Math.round(.535*h);
      oceanPlate=document.createElement("canvas");oceanPlate.width=w;oceanPlate.height=h;
      const painter=oceanPlate.getContext("2d");painter.drawImage(im,0,0);
      const water=document.createElement("canvas");water.width=w;water.height=h-waterline;
      const layer=water.getContext("2d"),sampleWidth=.44*w;
      const sampleHeight=sampleWidth*water.height/w;
      layer.imageSmoothingQuality="high";
      layer.drawImage(im,w*.28,h*.39,sampleWidth,sampleHeight,0,0,w,water.height);
      const feather=layer.createLinearGradient(0,0,0,h*.04);
      feather.addColorStop(0,"transparent");feather.addColorStop(1,"#fff");
      layer.globalCompositeOperation="destination-in";layer.fillStyle=feather;
      layer.fillRect(0,0,w,water.height);
      painter.drawImage(water,0,waterline);
    }
    c.drawImage(oceanPlate,0,0,1280,720);
    for(let i=0;i<17;i++){
      const x=(97+i*199+s.t*(3+i%4))%1315-18,y=309+(i*61%365);
      const a=Math.max(0,Math.sin(s.t*1.1+i*2.3))*.45;
      g.line(x,y,x+6+(y-300)*.047,y-.7,"rgba(254,247,210,"+a+")",1.5);
    }
  }
  // Irregular bevels and a few ink strokes give each sheet a legible cut edge.
  // Width and depth are measured on the ground plane, with the centre as anchor.
  function floe(g,x,y,w,d,angle=0,variant=0) {
    const c=g.ctx, v=variant%3, thick=Math.min(22,d*.135), k=variant%2?1:-1;
    const top=[[-.5,-.13],[-.42,-.40],[-.15,-.46],[.18,-.43],[.43,-.39+v*.018],
      [.50,-.12],[.47,.24],[.35,.39],[.08,.43],[-.22,.40+v*.014],[-.46,.28]];
    c.save();c.translate(x,y);c.rotate(angle);
    const pts=top.map(([a,b])=>[w*a,d*b]);
    const edge=pts.slice(5);
    polygon(c,[...edge,[pts[0][0],pts[0][1]],[pts[0][0],pts[0][1]+thick],
      ...edge.slice().reverse().map(([a,b])=>[a,b+thick])],"#81b8b2","#618f90",Math.max(.6,Math.min(2,w*.0025)));
    const grd=c.createLinearGradient(0,-d*.46,0,d*.43);
    grd.addColorStop(0,"#d5e8d7");grd.addColorStop(.55,"#eaf0da");grd.addColorStop(1,"#f7f0d7");
    polygon(c,pts,grd,"#91b5a7",Math.max(.6,Math.min(2,w*.003)));
    const broad=Math.min(4,Math.max(1,d*.019));
    g.line(-w*.39,-d*.24,-w*.25,-d*.28,"#f8f3d9",broad);
    g.line(w*.17,d*.30,w*.31,d*.27,"#fff6da",broad);
    if(w>100){
      g.line(-w*.32,d*.20,-w*.27,d*.13,"#a8c8b9",Math.min(2,d*.009+.55));
      g.line(-w*.27,d*.13,-w*.24,d*.14+k*.014*d,"#a8c8b9",Math.min(2,d*.009+.55));
      g.line(w*.34,d*.39+1,w*.335,d*.39+thick*.88,"#6da5a2",Math.max(.8,thick*.075));
    }
    c.restore();
  }
  function field(g,s) {
    sea(g,s);
    // Perspective narrows each row towards the lighthouse. Selected open bonds
    // remain visible as water between pairs of nearby blocks.
    const rows=[[307,15,47],[334,22,72],[376,32,108],[435,47,153],[526,68,218],[670,106,316]];
    for(let j=0;j<rows.length;j++) {
      const [y,d,w]=rows[j], gap=w*.27, step=w+gap;
      const count=Math.ceil(680/step)+1;
      for(let i=-count;i<=count;i++) {
        const col=i+.23, x=640+col*step;
        if(j<rows.length-1 && Math.abs(i*2+j*3)%7!==3) {
          const [nextY,nextD,nextW]=rows[j+1], nextX=640+col*nextW*1.27;
          const a=y+d*.32,b=nextY-nextD*.27;
          const bridgeX=x+(nextX-x)*.16, nextBridgeX=nextX-(nextX-x)*.12;
          const corners=[[bridgeX-w*.057,a],[bridgeX+w*.057,a],
            [nextBridgeX+nextW*.056,b],[nextBridgeX-nextW*.056,b]];
          polygon(g.ctx,corners.map(([u,z])=>[u,z+Math.min(4,d*.05)]),"#88b9af");
          polygon(g.ctx,corners,"#dce9d5","#9cbdb0",1);
        }
        const variant=Math.abs(i+j+5);
        if(Math.abs(i+j*3)%5!==2)floe(g,x+step*.50,y+2,gap*1.55,d*.34,.02,variant);
        floe(g,x,y,w,d,.021*Math.sin(i*3+j),variant);
      }
    }
  }
  function ripple(g,x,y,v,r=66) {
    if(v<=0||v>=1)return;
    g.oval(x,y,r*(.15+.85*v),2+v*9,null,2*(1-v),"rgba(251,245,207,"+(.9*(1-v))+")");
  }
  function leaf(g,x,y,w,t,cone=false) {
    const c=g.ctx;c.save();c.translate(x,y);c.rotate(cone?-.12:Math.sin(t*2.2)*.082-.12);
    if(cone){
      polygon(c,[[0,0],[w*.79,-w*.28],[w*.94,w*.19],[w*.09,w*.10]],"#8cb677","#507751",1.8);
      g.line(w*.12,w*.045,w*.86,-w*.04,"#537c51",1.5);
      g.oval(w*.865,-w*.048,w*.06,w*.235,"#668c60",1.3,"#4a7052");
    }else {
      g.line(0,0,4,-w*.91,"#796348",3);
      c.beginPath();c.moveTo(4,-w*.82);c.bezierCurveTo(w*.32,-w*1.13,w*.71,-w*.78,w*.94,-w*.93);
      c.bezierCurveTo(w*.68,-w*.40,w*.28,-w*.43,4,-w*.80);c.closePath();c.fillStyle="#88ae65";c.fill();
      c.strokeStyle="#496e50";c.lineWidth=1.9;c.stroke();
      g.line(5,-w*.80,w*.70,-w*.77,"#557c50",1.5);
    }c.restore();
  }
  function party(g,s,lead,feet,gap,h,pace=0,flag=true) {
    for(let i=4;i>=0;i--) {
      const phase=s.t*(6.2+i*.12)+i*1.52, jump=pace*h*.057*Math.max(0,Math.sin(phase));
      const answer=s.line?.role==="children"?Math.max(0,Math.sin(s.t*4-i*.38)):0;
      g.actor("rabbit",lead-gap*(i+1),feet+(i%2)*5-jump-3*answer,h*(.73+(i%3)*.035),
        {pose:2,look:1,walk:pace,phase,turn:-.035*answer,speaker:"children"});
    }
    const bob=pace*h*.02*Math.abs(Math.sin(s.t*6));
    g.actor("chick",lead,feet+3-bob,h,{pose:2,look:1,walk:pace,phase:s.t*6});
    if(flag)leaf(g,lead+h*.29,feet-h*.43-bob,h*.57,s.t);
  }
  function opening(g,s) {
    field(g,s);
    const c=g.ctx,k=1-g.move(s.t,2.9,4.0);
    if(k>0){c.save();c.globalAlpha=k;
      polygon(c,[[-18,-2],[303,-2],[295,40],[275,65],[253,155],[241,155],[229,69],
        [208,43],[123,31],[107,62],[91,61],[78,30],[-18,54]],"#dfebd9","#8ab8ae",2.4);
      polygon(c,[[242,71],[255,59],[254,119],[246,149]],"#f9f4d8");
      const phase=(s.t+.40)%1.58,fall=Math.max(0,phase-.55);
      g.oval(247,157+fall*fall*534,4,4+Math.min(phase,.55)*7,"#c4e4da",1.3,"#6ea6a4");
      ripple(g,247,481,(phase-1.31)/.27,45);c.restore();
    }
  }
  function expedition(g,s) {
    sea(g,s);const v=g.smooth(g.progress);
    floe(g,145,340,232,34,-.01,1);floe(g,1020,365,287,47,.02,2);
    floe(g,624-58*v,548,1650,198,.003);
    const pace=1-.80*g.move(g.progress,.73,.96);
    party(g,s,799+196*v,549,114,157,pace);
  }
  function crack(g,s) {
    const t=s.t,onset=s.lineStarts?.[0]??2.48,collapse=Math.max(.35,onset-1.62);
    sea(g,s);
    if(t<onset-.12){
      floe(g,180,522,756,193,.007);floe(g,1135,520,775,206,-.008,1);
      const f=g.move(t,collapse,collapse+.86);
      if(f<1){floe(g,568,503+105*f,144,50,-.60*f);floe(g,686,503+130*f,139,44,.71*f);}
      if(f<.37){const a=g.move(t,.04,collapse);
        g.line(629,484,618,496,"#4a726b",2.5);g.line(618,496,632,499,"#4a726b",2.5);
        g.line(632,499,623,500+14*a,"#4a726b",2.5);}
      ripple(g,630,570,g.move(t,collapse+.45,collapse+1.37),78);
      g.actor("chick",915,502,141,{pose:7,look:-1,turn:.04*(1-f)});
      g.actor("rabbit",1065,511,116,{pose:7,look:-1});
    }else {
      floe(g,643,584,1570,219,0);
      g.actor("rabbit",945,543,145,{pose:7,look:-1});
      const jump=1-g.move(t,onset-.12,onset+.50);
      g.actor("chick",605,579-jump*17,291,{pose:7,look:-1,turn:.085*jump});
      if(jump>.12)for(let i=0;i<3;i++)g.line(491-i*6,323+i*20,470-i*10,314+i*19,"#aa6541",3*jump+1);
    }
  }
  function shoreCouncil(g,s) {
    coast(g,s);
    const t=s.t,rush=1-g.move(t,0,1.1),second=t>=(s.lineStarts?.[1]??s.duration*.53);
    if(!second) {
      floe(g,279,354,221,32);party(g,s,331,350,21,30,0,false);
      g.actor("frog",486+118*rush,538,122,{pose:7,look:-1,walk:rush,phase:t*8});
      g.actor("bear",1099+115*rush,546,163,{pose:7,look:-1,walk:rush,phase:t*8.3});
      g.actor("penguin",899+91*rush,555,230,{pose:7,look:-1,walk:rush,phase:t*8+.8});
      g.fly(1060,289-19*rush,94,{look:-1,turn:-.09});
      g.actor("rabbit",686+57*rush,584,241,{pose:7,look:-1,walk:rush,turn:-.045*(1-rush)});
    }else{
      g.actor("rabbit",416,567,208,{pose:2,look:1});
      g.actor("penguin",812,581,280,{pose:7,look:-1,turn:-.034*g.move(t,1.1,2)});
    }
  }
  function title(g,s) {
    const c=g.ctx, cx=990,cy=345,r=312,p=g.progress;
    c.fillStyle="#fcf0cf";c.fillRect(0,0,1280,720);c.save();
    c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.clip();
    const im=g.plateImage("coast");c.drawImage(im,cx-r*1.62-14*p,cy-r,r*3.55,r*2);
    floe(g,978,477,544,86,-.05);
    const hop=Math.sin(s.t*2.1)*3;
    g.actor("rabbit",867,468,118,{pose:2,look:1});
    g.actor("chick",1016,478-hop,172,{pose:2,look:1,turn:.025});
    leaf(g,1066,405-hop,86,s.t);g.fly(1133,240,88,{look:-1,turn:-.1});c.restore();
    c.beginPath();c.arc(cx,cy,r+8,.14,Math.PI*1.85);c.strokeStyle="#78a697";c.lineWidth=2;c.stroke();
    g.line(81,123,131,123,"#204f4d",3);
    lettering(c,"ほとんど確実に ともだち",150,122,24,"#204f4d");
    lettering(c,"最 終 話",81,237,31,"#488274");
    const shift=8*(1-g.move(p,0,.35));
    lettering(c,"ほとんど確実に、",81+shift,333,73,"#204f4d",display);
    lettering(c,"ともだち",81+shift,448,91,"#204f4d",display);
    g.line(81,527,507,527,"#7e9e84",1.5);
    g.paper();
  }
  function flight(g,s) {
    field(g,s);
    const p=g.progress,v=g.move(p,0,.67),x=330+555*v,y=481-167*Math.sin(v*Math.PI*.75)-56*v;
    g.shadow(x+14,y+124,44,.14);
    g.fly(x,y,159+37*Math.sin(v*Math.PI),{look:1,turn:-.14+.21*v,phase:s.t*2.2});
  }
  function observations(g,s) {
    coast(g,s);const c=g.ctx,p=g.progress;
    g.actor("rabbit",311,570,269,{pose:2,look:1,turn:.028*Math.sin(s.t*1.35)});
    const left=529,top=123;
    g.box(left+4,top+6,624,376,5,"#705a3e39");
    g.box(left,top,624,376,4,"#fff1d0","#977c59");
    lettering(c,"残った氷の橋",left+30,top+43,31,ink,display);
    g.line(left+28,top+72,left+595,top+72,"#bea887",1.4);
    const count=Math.round(70*g.move(p,.02,.43));
    for(let j=0;j<10;j++)for(let i=0;i<10;i++) {
      const x=left+37+i*21,y=top+104+j*21, active=j*10+i<count;
      g.box(x,y,14,11,1,active?"#427f76":"#d6cbb1");
    }
    lettering(c,"100 本のうち",left+425,top+126,25,"#635e4b",serif,"center");
    lettering(c,"70 本",left+425,top+192,49,"#2b655d",serif,"center");
    g.line(left+310,top+236,left+544,top+236,"#bfa788",1.4);
    lettering(c,"約 7 割",left+425,top+283,34,"#92563e",serif,"center");
  }
  function question(g,s) {
    coast(g,s);const beat=g.move(g.progress,.04,.24)-g.move(g.progress,.70,.93);
    g.actor("penguin",945,542,176,{pose:7,look:-1});
    g.actor("bear",520,579,299,{pose:2,look:1,turn:.045*Math.sin(s.t*3)*beat,
      detail(w,h){
        if(beat<=.004)return;
        const c=g.ctx, wrist=.80-(.335+.023*Math.sin(s.t*9))*beat;
        c.save();c.translate(-w/2,-h);c.scale(w,h);
        // The existing left paw becomes the elbow of the lifted forearm.
        c.beginPath();c.moveTo(.157,.826);
        c.bezierCurveTo(.084,.881,-.016,.824,-.021,.722);
        c.bezierCurveTo(-.027,.663,-.009,wrist+.13,.008,wrist+.055);
        c.bezierCurveTo(.018,wrist-.006,.063,wrist-.032,.104,wrist-.013);
        c.bezierCurveTo(.156,wrist+.014,.159,wrist+.055,.126,wrist+.126);
        c.quadraticCurveTo(.076,.696,.186,.737);
        c.fillStyle="#cb8b36";c.fill();c.strokeStyle="#1d170f";c.lineWidth=.015;c.stroke();
        c.restore();
      }});
    if(beat>.02)for(let i=0;i<3;i++)g.line(448-7*i,270+i*14,429-11*i,258+i*13,"rgba(180,111,59,"+beat+")",3.2);
  }
  function callAcross(g,s) {
    if(s.t<(s.lineStarts?.[1]??s.duration*.5)){
      sea(g,s);floe(g,612,573,1450,190);
      g.actor("rabbit",355,553,150,{pose:2,look:1});
      g.actor("chick",639,565,249,{pose:2,look:1,turn:-.025});
      leaf(g,671,433,107,s.t,true);
      for(let i=0;i<2;i++){const q=(s.t*.9+i*.5)%1,c=g.ctx;c.beginPath();c.ellipse(795+63*q,434,
        9+12*q,13+25*q,-.13,-.72,.72);c.strokeStyle="rgba(247,238,197,"+(.84*(1-q))+")";c.lineWidth=2.2;c.stroke();}
    }else{
      coast(g,s);g.actor("bear",956,542,168,{pose:7,look:-1});
      g.actor("penguin",515,580,292,{pose:2,look:1,turn:.027});
    }
  }
  function frogInWater(g,s) {
    sea(g,s);const y=489, c=g.ctx;
    floe(g,110,560,650,174,-.042);floe(g,1133,490,649,140,.015,1);
    const v=g.move(s.t,0,.75),shiver=Math.sin(s.t*16)*(.5+.5*(1-g.progress));
    c.save();c.beginPath();c.rect(0,0,1280,y);c.clip();
    g.actor("frog",637+2*shiver,675-99*v,258,{pose:1,turn:shiver*.012,look:1,shadow:false});
    c.restore();g.oval(637,y,67,2.5,"#c8e4ce");
    ripple(g,636,y+7,(.2+s.t*.54)%1,101);ripple(g,636,y+7,(.67+s.t*.54)%1,101);
  }
  function alarm(g,s) {
    coast(g,s);const second=s.t>=(s.lineStarts?.[1]??s.duration*.45);
    g.actor("rabbit",403,565,230,{pose:2,look:1,turn:second?0:.05});
    g.actor("penguin",793,580,271,{pose:7,look:-1,turn:second?-.055:0});
    g.box(965,80,222,109,4,"#fff1d0","#a78f6c");
    lettering(g.ctx,"残った橋の割合",1076,109,20,"#676049",serif,"center");
    lettering(g.ctx,"約 6 割",1076,152,37,"#87553e",serif,"center");
  }
  function guide(g,s) {
    sea(g,s);const q=g.smooth(g.progress);
    floe(g,257,539,427,75,-.015);floe(g,945,473,302,52,.015,1);
    g.fly(435+358*q,371-55*Math.sin(Math.PI*q),229,{look:1,turn:-.115+.17*q,phase:s.t*2.26});
  }
  function hurry(g,s) {
    sea(g,s);
    const v=g.smooth(g.progress), camera=572*v, lead=735+863*v, right=1012;
    floe(g,292-camera,557,1097,183,0);
    floe(g,1589-camera,549,1230,196,.002,1);
    const fall=g.move(lead-5*87,right+17,right+138);
    if(fall<1)floe(g,899-camera,524+94*fall,219,73,-.47*fall);
    party(g,s,lead-camera,526-5*v,87,131,1);
    ripple(g,919-camera,606,g.move(fall,.29,1),85);
  }
  const scenes={1:opening,2:expedition,3:crack,4:shoreCouncil,5:title,6:flight,7:observations,
    9:question,11:callAcross,12:frogInWater,18:alarm,20:guide,21:hurry};
  window.drawStory6Ice=(g,shot,s)=>scenes[shot.shot](g,s);
})();
