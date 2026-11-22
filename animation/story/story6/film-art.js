/* Episode six is a time-addressable sequence. Every shot is directed in this file or its two scene modules. */
(() => {
  "use strict";
  const plates = {};
  const root = "/story/story6/", W = 1280, H = 720;
  const clamp = (v, a=0, b=1) => Math.min(b, Math.max(a, v));
  const mix = (a,b,t) => a + (b-a)*t;
  const smooth = v => {const t=clamp(v);return t*t*(3-2*t);};
  const move = (t,a,b) => smooth((t-a)/(b-a));
  const boardShots = new Set([8,10,13,14,15,16,17,19,22,23,31,43]);
  const eyeMouth = {
    // Coordinates belong to the trimmed master art and are used BEFORE mirroring the frame.
    chick: [[.508,.466],[.659,.453],[.249,.460]], penguin: [[.635,.484],[.756,.466],[.209,.466]],
    rabbit: [[.50,.578],[.705,.566],[.365,.568]], frog: [[.503,.378],[.625,.360],[.400,.378]],
    bear: [[.50,.510],[.660,.527],[.370,.531]], blue_bird: [[.503,.374],[.780,.365],[.273,.384]],
  };
  // Eye centers and eyelid radii in the trimmed original cels.
  const eyes={
    chick:[[.30,.36,.72,.36,.059,.052],[.50,.35,.76,.33,.045,.05],[.14,.33,.41,.35,.046,.05]],
    penguin:[[.46,.43,.80,.42,.049,.032],[.58,.42,.88,.40,.049,.032],[.11,.41,.35,.41,.044,.032]],
    rabbit:[[.30,.49,.71,.49,.060,.043],[.49,.48,.84,.47,.061,.042],[.20,.49,.58,.49,.063,.043]],
    bear:[[.31,.39,.70,.38,.056,.061],[.44,.39,.81,.39,.055,.059],[.21,.39,.59,.39,.055,.060]],
    blue_bird:[[.33,.28,.65,.28,.04,.046],[.61,.28,.83,.28,.043,.049],[.24,.29,.46,.28,.043,.048]],
  };
  const blinkLayers=new WeakMap();
  function blink(g,source,points,w,h,role,clock) {
    if(!points)return;
    const offset={chick:.29,rabbit:1.17,penguin:.73,bear:1.87,blue_bird:2.31}[role]||0;
    const moment=(clock+offset+g.state.shot*.397)%3.58,weight=1-Math.abs(moment-.105)/.105;
    if(weight<=0)return;
    if(!blinkLayers.has(source)) {
      const out=document.createElement("canvas");out.width=source.width;out.height=source.height;
      const c=out.getContext("2d"),p=source.getContext("2d");
      for(let i=0;i<2;i++) {
        const px=source.width*points[i*2],py=source.height*points[1+i*2];
        const rx=source.width*points[4],ry=source.height*points[5];
        const rgb=p.getImageData(Math.round(px),Math.round(py+ry*1.13),1,1).data;
        oval(c,px,py,rx*1.07,ry*1.09,"rgb("+rgb[0]+","+rgb[1]+","+rgb[2]+")");
        c.beginPath();c.moveTo(px-rx*.79,py);
        c.quadraticCurveTo(px,py+ry*.59,px+rx*.79,py-ry*.06);
        c.strokeStyle="#302e33";c.lineWidth=Math.max(1.3,rx*.26);c.lineCap="round";c.stroke();
      }
      blinkLayers.set(source,out);
    }
    const c=g.ctx;c.save();c.globalAlpha*=smooth(weight);
    c.drawImage(blinkLayers.get(source),-w/2,-h,w,h);c.restore();
  }
  function loadScript(name, seriesLibrary=false) {
    return new Promise((resolve,reject) => {
      const script = document.createElement("script");
      if(seriesLibrary)script.setAttribute("data-series-library","");
      script.src = seriesLibrary ? "/browser/stage.js" : root + name + ".js"; script.onload=resolve;
      script.onerror=() => reject(new Error("Could not load " + script.src)); document.head.appendChild(script);
    });
  }
  window.prepareStoryArt=async loadImage => {
    const names=["ice-field",...Array.from({length:6},(_,i)=>"memory-"+i)];
    const loads=names.map(async n=>{plates[n]=await loadImage(root+"art/"+n+".jpg");});
    for(const n of ["dusk","meadow","coast"])loads.push(loadImage("/production/art/"+n+".png").then(img=>{plates[n]=img;}));
    await Promise.all([...loads,loadScript("stage",true),...["film-boards","rescue","ice-scenes","final-scenes"].map(n=>loadScript(n))]);
    await Promise.all([window.prepareStory6Rescue?.(loadImage),window.prepareFinaleMath?.(loadImage)]);
  };
  function paint(g,name,{cx=.5,cy=.5,zoom=1}={}) {
    const im=plates[name], k=Math.max(W/im.width,H/im.height)*Math.max(1,zoom);
    const w=im.width*k,h=im.height*k;
    g.ctx.drawImage(im,clamp(W/2-cx*w,W-w,0),clamp(H/2-cy*h,H-h,0),w,h);
  }
  function oval(ctx,x,y,rx,ry,fill,lineWidth=0,stroke=fill) {
    if(rx<=0||ry<=0)return;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    if(fill){ctx.fillStyle=fill;ctx.fill();}if(lineWidth){ctx.lineWidth=lineWidth;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function shadow(g,x,y,width,opacity=.2) {
    const c=g.ctx;c.save();c.translate(x,y);c.scale(1,.14);
    const sh=c.createRadialGradient(0,0,0,0,0,width);sh.addColorStop(0,"rgba(28,48,66,"+opacity+")");
    sh.addColorStop(1,"rgba(36,54,65,0)");oval(c,0,0,width,width,sh);c.restore();
  }
  function boardActor(g,role,x,feet,height,options) {
    const o=options||{},s=o.state||g.state,ctx=g.ctx,pose=o.pose??2;
    const image=g.castImage(role,pose);
    if(!image)return;
    const sourceDir=pose===5||pose===6||pose===7?-1:1;
    const sign=Math.sign(o.look||sourceDir)*sourceDir;
    const walk=clamp(o.walk||0), phase=(o.phase??(s.t*(o.pace||7.3)));
    const lift=Math.abs(Math.sin(phase))*walk*height*.017;
    const emphasis=clamp(o.emphasis||0), h=height*(1-.017*emphasis), width=h*image.width/image.height;
    const speaking=s.mouths?.[o.speaker||role]??(s.line?.role===(o.speaker||role)?s.mouth:0);
    if(o.shadow!==false)shadow(g,x,feet+1,width*.52,o.shadowOpacity??.21);
    ctx.save();ctx.translate(x,feet-lift);ctx.rotate((o.turn||0)+walk*Math.sin(phase)*.022);
    ctx.scale(sign*(1+.012*emphasis),1);
    // The feet plant alternately while the main silhouette counterbalances over them.
    if(walk>.005) {
      const sp=Math.round(image.height*.855), frac=sp/image.height, cutY=-h+h*frac;
      ctx.drawImage(image,0,0,image.width,sp,-width/2,-h,width,h*frac+.8);
      const half=Math.floor(image.width/2);
      for(let i=0;i<2;i++){
        const srcX=i*half,srcW=i===0?half:image.width-half;
        const tuck=walk*Math.max(0,Math.sin(phase+i*Math.PI))*h*.043;
        ctx.drawImage(image,srcX,sp,srcW,image.height-sp,-width/2+width*srcX/image.width,cutY-.8,
          width*srcW/image.width,h*(1-frac)+1-tuck);
      }
    } else ctx.drawImage(image,-width/2,-h,width,h);
    const idx=({1:0,2:1,7:2})[pose], point=eyeMouth[role]?.[idx];
    const eyelids=eyes[role]?.[idx];
    blink(g,image,eyelids,width,h,role,s.t+(o.speaker==="children"?x*.0027:0));
    if(point&&speaking>.10) {
      const px=(point[0]-.5)*width, py=(point[1]-1)*h, size=clamp(speaking);
      const radius=Math.min(width*.051,h*(role==="frog"?.092:.048));
      oval(ctx,px,py+h*.006,radius*(.59+.37*size),h*(.004+.018*size),"#482d33");
      if(size>.57)oval(ctx,px,py+h*.013,radius*.48,h*.005,"#e29585");
    }
    ctx.restore();
  }
  function seriesActor(g,role,x,feet,height,o={}) {
    const s=o.state||g.state,pose=o.pose??2;
    const facesLeft=pose===5||pose===6||pose===7;
    const walk=clamp(o.walk||0),stride=Math.sin(o.phase??s.t*7.3),lean=o.emphasis||0;
    const art=window.storyOneArt;
    art.setFrame(s);
    art.actor(role,x,feet-Math.abs(stride)*walk*height*.024,height,pose,{
      flip:o.look!==undefined&&(o.look<0)!==facesLeft,
      angle:(o.turn||0)+stride*walk*.025,wingLift:o.wingLift,detail:o.detail,
      shadowless:o.shadow===false,voiceRole:o.speaker,
      poseHeight:g.castImage(role,pose).height*(1-.012*lean)
    });
  }
  function fly(g,x,y,height,o={}) {
    const ref=g.castImage("blue_bird",1),model=g.castImage("blue_bird",5);
    window.storyOneArt.setFrame(g.state);
    window.storyOneArt.actor("blue_bird",x,y+.48*height,height*ref.height/model.height,5,
      {air:true,flip:(o.look??1)>0,angle:o.turn||0});
  }
  window.drawStorySequence=(api,shot,s)=>{
    const g=Object.assign({},api,{state:s,clamp,mix,smooth,move});
    const onBoard=boardShots.has(shot.shot);
    if(!onBoard){
      window.storyOneArt.bind(api.castImage);
      g.paper=window.storyOneArt.dust;
      g.ctx.imageSmoothingEnabled=true;g.ctx.imageSmoothingQuality="medium";
      g.ctx.lineJoin="round";g.ctx.lineCap="round";
    }
    g.plateImage=n=>plates[n];g.paint=(n,opts)=>paint(g,n,opts);
    g.actor=(r,x,y,h,o)=>(onBoard?boardActor:seriesActor)(g,r,x,y,h,o);
    g.fly=(x,y,h,o)=>fly(g,x,y,h,o);
    g.shadow=(x,y,w,o)=>shadow(g,x,y,w,o);g.oval=(...a)=>oval(g.ctx,...a);
    if(onBoard)window.drawFinaleBoard(g,shot,s);
    else if(shot.shot>=24&&shot.shot<=30)window.drawStory6Rescue(g,shot,s);
    else if(shot.shot<24)window.drawStory6Ice(g,shot,s);
    else window.drawStory6Final(g,shot,s);
    if(onBoard)api.captions(s.line);
    else window.storyOneArt.caption(s.line);
    if(shot.shot===44) {
      const alpha=move(s.t,s.duration-.83,s.duration-1/24);
      if(alpha>0){g.ctx.fillStyle="rgba(14,27,42,"+alpha+")";g.ctx.fillRect(0,0,W,H);}
    }
  };
})();
