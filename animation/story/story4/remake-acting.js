/* Episode four: acting and practical effects in the coordinates of each painted keyframe. */
(() => {
  'use strict';

  const W = 1280, H = 720;
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const ease = n => { const u = clamp(n); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b-a)*u;
  const beat = (t, a, b) => ease((t-a)/(b-a));
  const pulse = (t, a, b, c) => beat(t,a,b) * (1-beat(t,b,c));

  // Landmark positions use the full plate, prior to the camera crop. Tangents,
  // radii and offsets use the same 1280 x 720 reference as the layout drawings.
  const faces = {
    scroll: [
      {role:'bear',head:[488,149,181,154],look:1,phase:.95,rest:1,
       eyes:[[454,170,19,20],[577,135,18,18]],smile:[531,212,47,32,-7]},
      {role:'frog',head:[319,321,141,116],look:1,phase:.32,rest:1,
       eyes:[[296,293,26,28],[396,273,26,28]],smile:[357,355,46,35,-5]},
      {role:'chick',head:[610,323,117,95],look:1,phase:1.91,
       eyes:[[615,321,13,16],[676,285,12,14]],smile:[664,329,24,22,-7],
       pins:[[689,391,42,40,-3,3,.03]]},
      {role:'rabbit',head:[901,266,146,130],look:-1,phase:1.22,rest:1,
       eyes:[[837,298,15,17],[938,282,16,17]],smile:[897,330,32,21,-5],
       pins:[[785,102,76,85,-5,5,.045],[913,66,60,75,-2,2,.06],
             [1070,331,49,43,3,5,-.02]]}
    ],
    elder: [
      {role:'elder',head:[827,258,221,170],look:-1,phase:1.75,
       smile:[817,287,46,34,1],rest:.73,
       pins:[[649,162,96,83,-9,9,.025],[1105,245,76,81,-4,9,.052],
             [896,348,68,65,-8,-7,.035],[537,419,67,64,-2,3,.045]]},
      {role:'rabbit',head:[238,534,150,115],look:1,phase:.53,rest:1,
       eyes:[[235,510,14,16],[311,489,13,15]],smile:[290,544,28,22,-5],
       pins:[[103,385,59,61,4,-4,.05],[210,377,55,65,3,-2,.065]]}
    ],
    'tree-friends': [
      {role:'chick',head:[359,439,114,104],look:1,phase:.19,
       eyes:[[357,426,13,14],[424,399,12,12]],mouth:[402,429,17,6,-3,-1],
       pins:[[487,410,43,53,8,-11,.055],[277,521,47,41,-3,-5,.03]]},
      {role:'penguin',head:[722,335,135,125],look:1,phase:1.42,
       eyes:[[740,339,14,15],[807,317,12,13]],mouth:[792,352,23,5,-4,-1],
       pins:[[678,241,62,44,3,-2,.045],[627,524,49,83,-2,1,.05]]}
    ],
    'mimi-window': [
      {role:'rabbit',head:[355,449,143,136],look:1,phase:.72,
       eyes:[[435,429,13,16]],mouth:[475,460,7,3,-3,0],act:.62,
       pins:[[202,382,74,50,-7,12,.06],[307,304,60,79,-4,7,.03],
             [381,564,74,59,-1,-4,.06]]},
      {head:[839,307,182,226],act:0,
       shutter:[[825,289,120,200,3.1,.7],[869,439,112,90,2.6,.4]],
       wind:[[1134,279,110,106,4.3,1.0]]}
    ],
    game:[
      {role:'frog',head:[269,329,149,124],look:1,phase:1.76,
       eyes:[[248,284,36,41],[361,310,30,32]],mouth:[294,363,32,9,10,8],
       pins:[[396,416,48,53,-10,-8,.04],[220,477,49,54,6,-5,.012]]},
      {role:'bear',head:[626,265,179,157],look:-1,phase:.98,
       eyes:[[613,297,16,20],[735,277,15,19]],mouth:[682,329,25,7,-2,0],
       pins:[[792,387,55,60,-3,-11,.025],[598,473,75,64,7,-8,.02]]},
      {role:'chick',head:[986,352,130,125],look:-1,phase:.04,
       eyes:[[917,369,14,17],[999,365,14,17]],smile:[958,396,21,14,0],
       pins:[[916,441,42,45,-6,-7,.035],[1113,436,51,59,7,-5,.045]]}
    ],
    gift:[
      {role:'rabbit',head:[312,348,154,137],look:1,phase:1.47,
       eyes:[[321,351,17,20],[415,320,15,18]],mouth:[383,361,20,5,-4,5],
       pins:[[201,206,73,81,-6,8,.06],[298,163,56,72,-3,7,.037],
             [346,477,66,56,-2,-3,.03]]},
      {role:'chick',head:[601,383,141,115],look:-1,phase:.28,
       eyes:[[573,403,19,19],[666,371,20,17]],mouth:[630,413,23,7,-3,-3],
       pins:[[579,489,48,50,2,-4,.06],[691,485,45,53,-1,-4,.065]]},
      {role:'penguin',head:[925,244,164,176],look:-1,phase:1.0,
       eyes:[[829,224,16,21],[927,267,18,20]],mouth:[865,269,25,5,9,1],
       pins:[[991,68,56,44,-3,4,.04],[838,381,56,73,-3,-4,.045]]}
    ],
    'night-friends':[
      {role:'elder',head:[310,353,147,117],look:1,phase:1.48,
       eyes:[[331,348,14,16],[406,329,12,16]],smile:[378,384,22,12,-3],
       pins:[[207,215,71,82,5,7,.07],[291,181,58,67,4,5,.04]]},
      {role:'chick',head:[711,430,113,99],look:-1,phase:.19,
       eyes:[[664,371,12,13],[719,398,12,15]],smile:[676,417,17,21,-2],
       pins:[[584,452,60,46,-8,-14,.04],[709,505,54,58,-3,-4,.05]]},
      {role:'penguin',head:[1009,309,155,126],look:-1,phase:2.18,
       eyes:[[912,322,12,16],[979,344,13,16]],mouth:[939,362,22,4,5,1]}
    ],
    garden:[
      {role:'frog',head:[167,317,96,84],look:1,phase:.6,
       eyes:[[189,270,26,24]],smile:[188,335,22,26,0],rest:.65,
       pins:[[144,389,34,34,2,-3,.02],[229,414,34,32,-2,4,.02]]},
      {role:'bear',head:[523,280,109,102],look:1,phase:1.35,
       eyes:[[500,284,12,13],[570,305,12,14]],smile:[530,327,33,27,9],
       cycle:1.47,cyclePins:[[381,311,47,55,-6,-8],[493,420,51,48,-9,-10],
                              [586,498,70,60,-13,-16],[447,380,74,73,-7,-8]]},
      {role:'chick',head:[811,308,83,77],look:1,phase:2.27,
       eyes:[[812,298,8,9],[853,291,8,9]],smile:[839,311,12,10,-2],
       cycle:2.3,cyclePins:[[891,330,38,39,6,-4],[760,351,37,30,1,-2]]},
      {role:'rabbit',head:[1099,405,89,83],look:-1,phase:1.03,
       eyes:[[1048,418,9,10],[1100,426,9,11]],smile:[1073,442,15,9,3],
       pins:[[1013,487,41,34,-5,1,.05],[1129,510,38,29,2,0,.05]]}
    ],
    hope:[
      {role:'rabbit',head:[945,350,182,158],look:-1,phase:.64,
       eyes:[[841,298,18,19],[966,332,20,21]],smile:[887,364,38,31,8],rest:.43,
       pins:[[1003,138,62,75,7,-6,.04],[1113,188,65,84,6,-5,.068],
             [736,535,48,60,-2,-5,.03],[877,552,49,67,1,-4,.04]]}
    ],
    'last-lamp':[
      {role:'rabbit',head:[487,385,189,150],look:-1,phase:.99,
       eyes:[[498,422,17,22],[605,407,15,21]],act:.71,
       pins:[[265,235,92,66,-6,11,.065],[464,102,74,94,-5,6,.045],
             [413,590,66,62,2,-5,.035]]}
    ],
    'elder-night':[
      {role:'elder',head:[518,312,212,176],look:1,phase:.31,
       eyes:[[503,328,15,17],[632,302,13,17]],mouth:[586,391,12,4,-2,-1],
       pins:[[270,240,81,101,-6,7,.03],[701,164,75,88,4,8,.05],
             [606,460,63,58,-3,-6,.045],[309,434,64,56,2,6,.02]]}
    ],
    'response-clean':[
      {role:'frog',head:[238,401,115,109],look:1,phase:.85,act:.57,
       eyes:[[199,357,22,22],[270,331,20,21]]},
      {role:'bear',head:[343,280,139,114],look:1,phase:1.54,act:.55,
       eyes:[[345,290,14,15],[434,261,12,14]]},
      {role:'rabbit',head:[595,363,123,110],look:1,phase:.25,
       eyes:[[589,374,15,17],[677,356,14,17]],mouth:[643,388,19,5,-4,4],
       pins:[[513,209,60,65,-4,5,.03],[600,194,55,73,-2,4,.065]]},
      {role:'chick',head:[785,447,107,103],look:-1,phase:.95,act:.68,
       eyes:[[734,414,12,13],[791,444,12,14]],
       pins:[[704,473,41,44,-8,-4,.04]]},
      {role:'penguin',head:[989,335,117,110],look:-1,phase:2.25,act:.58,
       eyes:[[913,330,11,14],[975,361,12,15]]}
    ],
    ridge:[
      {role:'penguin',head:[955,420,84,68],look:-1,phase:1.17,act:.94,
       eyes:[[916,409,9,13]],mouth:[892,421,9,3,-1,1],
       pins:[[984,349,32,25,-1.2,-1.4,.048],[976,493,32,55,2,1,.03]]},
      {head:[1148,493,113,74],act:0,
       wind:[[1204,466,58,73,3.5,1.5],[1080,535,50,56,3.5,1.8],
             [716,527,38,53,2.5,.3]]}
    ],
    flight:[
      {role:'blue_bird',head:[745,306,83,78],look:-1,phase:.41,
       eyes:[[695,292,8,10],[737,290,9,12]],smile:[708,310,13,9,3],
       cycle:1.54,cyclePins:[[945,235,94,87,1,26],[876,285,81,67,0,13],
                              [611,345,83,43,-3,16],[670,358,70,53,-1,6],
                              [849,375,53,37,2,-3]]}
    ]
  };

  // Sparse, feathered pin displacements preserve the brush edges and the actor's
  // feet. Every pixel of a frame comes from this particular shot's illustration.
  const vertexSource = `
    attribute vec2 position;
    varying vec2 pos;
    void main(){
      pos=vec2((position.x+1.)*640.,(1.-position.y)*360.);
      gl_Position=vec4(position,0.,1.);
    }`;
  const fragmentSource = `
    precision highp float;
    varying vec2 pos;
    uniform sampler2D plate;
    uniform int pinCount;
    uniform vec4 pins[12];
    uniform vec2 shift[12];
    uniform vec4 eyes[2];
    uniform float blink;
    uniform vec4 mouth;
    uniform vec4 lip;
    uniform vec4 smile;
    uniform vec2 smileShape;
    uniform vec3 inside;
    uniform float patchOnly;
    void main() {
      vec2 sampleAt=pos;
      for(int i=0;i<12;i++){
        if(i>=pinCount) break;
        vec2 q=(pos-pins[i].xy)/pins[i].zw;
        float w=max(0.,1.-dot(q,q));
        sampleAt-=shift[i]*w*w;
      }
      for(int j=0;j<2;j++){
        vec4 eye=eyes[j];
        if(eye.z<=.1 || blink<=.001) continue;
        vec2 d=sampleAt-eye.xy;
        float x=abs(d.x)/eye.z;
        float y=abs(d.y)/eye.w;
        float amount=blink*(1.-smoothstep(.59,1.,x));
        float interior=eye.w*(1.-.88*amount);
        if(x<1. && y<1.65){
          float sourceY=abs(d.y)<interior ? abs(d.y)*eye.w/interior :
            mix(eye.w,eye.w*1.65,(abs(d.y)-interior)/(eye.w*1.65-interior));
          sampleAt.y=eye.y+sign(d.y)*sourceY;
        }
      }
      if(smile.z>0.){
        vec2 d=sampleAt-smile.xy;
        float u=d.x/smile.z;
        d.y-=smileShape.y*u;
        float k=1.-smoothstep(.72,1.,abs(u));
        float ratio=mix(1.,smileShape.x,k);
        float fullH=2.*smile.w;
        float height=fullH*ratio;
        float y=d.y+smile.w;
        float extent=fullH*2.;
        if(k>0. && y>=0. && y<extent){
          float compressed=y<height ? y/ratio : mix(fullH,extent,(y-height)/(extent-height));
          sampleAt.y+=compressed-y;
        }
      }
      float cavity=0.;
      if(mouth.z>.1 && lip.x>.001){
        float u=(sampleAt.x-mouth.x)/mouth.z;
        if(abs(u)<1.){
          float taper=1.-u*u;
          float line=mouth.y+mouth.w*u+lip.y*(1.-u*u);
          float height=lip.x*taper;
          float dy=sampleAt.y-line;
          float influence=1.-smoothstep(0.,lip.z,abs(dy));
          if(dy<-.2*height) sampleAt.y+=height*.20*influence;
          else if(dy>.8*height) sampleAt.y-=height*.80*influence;
          else {
            cavity=smoothstep(0.,.85,min(dy+.2*height,.8*height-dy));
            sampleAt.y=line;
          }
        }
      }
      if(patchOnly>.5 && cavity<.001 && dot(sampleAt-pos,sampleAt-pos)<.00001) discard;
      vec4 paint=texture2D(plate,sampleAt/vec2(1280.,720.));
      gl_FragColor=vec4(mix(paint.rgb,inside,cavity),paint.a);
    }`;

  let brush = null;

  function initBrush() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', {
      alpha: false, antialias: false, depth: false, stencil: false,
      premultipliedAlpha: false, preserveDrawingBuffer: true
    });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const loc = Object.fromEntries(['pinCount','pins[0]','shift[0]','eyes[0]','blink','mouth','lip','inside','smile','smileShape','patchOnly'].map(
      key => [key,gl.getUniformLocation(program,key)]));
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return {gl, canvas, loc, source:null};
  }

  function preparePlate(painter, image) {
    if (painter.source === image) return;
    const {gl,canvas} = painter;
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    painter.source=image;
  }

  function resetUniforms(gl, loc) {
    gl.uniform1i(loc.pinCount,0);
    gl.uniform4fv(loc['eyes[0]'],new Float32Array(8));
    gl.uniform1f(loc.blink,0);
    gl.uniform4f(loc.mouth,0,0,0,0);
    gl.uniform4f(loc.lip,0,0,0,0);
    gl.uniform4f(loc.smile,0,0,0,0);
  }

  function eyelids(t, phase) {
    const clock=(t+phase)%4.87;
    const first=pulse(clock,.52,.609,.727);
    const doubleTake=pulse(clock,.837,.897,1.002);
    return Math.max(first, phase>.7 ? doubleTake*.85 : 0);
  }

  const cueNods = {
    2:[.32,.43,.64], 3:[.23,.41,.76], 4:[.11,.35,.82],
    8:[.40,.58,.92], 9:[.19,.32,.63], 10:[.20,.4,.67],
    11:[.18,.48,.76], 12:[.56,.72,.92], 13:[.28,.57,.91],
    21:[.18,.52,.94],22:[.03,.31,.89],23:[.03,.19,.42],
    26:[.05,.28,.82], 28:[.22,.49,.73],32:[.05,.41,.85],
    34:[.11,.40,.76],36:[.18,.40,.78],37:[.13,.51,.96],38:[.08,.22,.6]
  };

  function drawFace(painter, face, s, number) {
    const {gl,canvas,loc}=painter;
    const [x,y,rx,ry]=face.head;
    const a=s.mouths?.[face.role] || 0;
    const p=clamp(s.t/s.duration);
    const times=cueNods[number] || [0,.32,.75];
    const turn=pulse(p,...times);
    const recoil=number===12 || number===22 || number===38;
    const look=face.look ?? 1;
    const gain=face.role==='elder' ? .62 : 1;
    const amount=face.act ?? 1;
    const dx=look*rx*(recoil ? -.041:.030)*turn*gain*amount;
    const dy=ry*(recoil ? -.035:.024)*turn*gain*amount;
    const points=[[x,y,rx,ry,dx,dy]];
    for(const pin of face.pins || []) {
      const [px,py,wx,wy,sx,sy,lag]=pin;
      const motion=pulse(p,...times.map(time=>time+(lag || 0)));
      points.push([px,py,wx,wy,sx*motion,sy*motion]);
    }
    if(face.cyclePins) {
      const clock=(s.t/face.cycle + (face.phase||0))%1;
      const amount=face.role==='blue_bird' ?
        pulse(clock,.09,.43,.94) : pulse(clock,.03,.71,.93);
      for(const [px,py,wx,wy,sx,sy] of face.cyclePins) {
        points.push([px,py,wx,wy,sx*amount,sy*amount]);
      }
    }
    if(face.wind) {
      const gust=(.7*Math.sin(s.t*2.4)+.3*Math.sin(s.t*3.7+.63))*
        (.45+.55*pulse(p,.01,.4,.95));
      for(const [px,py,wx,wy,sx,sy] of face.wind) points.push([px,py,wx,wy,sx*gust,sy*gust]);
    }
    if(face.shutter) {
      const knock=onset=>s.t<onset?0:Math.exp(-(s.t-onset)*5.1)*Math.sin((s.t-onset)*35);
      const rattling=knock(.19)+.82*knock(.53)+.70*knock(1.33)+.44*knock(1.78);
      for(const [px,py,wx,wy,sx,sy] of face.shutter) points.push([px,py,wx,wy,sx*rattling,sy*rattling]);
    }
    // The breath is a single settling of the shoulder after a phrase, with
    // its own pinned chest, rather than a repeated floating motion.
    if(face.chest) {
      const [cx,cy,crx,cry]=face.chest;
      points.push([cx,cy,crx,cry,0,1.9*pulse(p,.48,.68,.95)]);
    }
    const bounds = points.map(v=>[v[0]-v[2]-3,v[1]-v[3]-3,v[0]+v[2]+3,v[1]+v[3]+3]);
    const left=Math.max(0,Math.floor(Math.min(...bounds.map(v=>v[0]))*canvas.width/W));
    const bottom=Math.max(0,Math.floor((1-Math.max(...bounds.map(v=>v[3]))/H)*canvas.height));
    const right=Math.ceil(Math.max(...bounds.map(v=>v[2]))*canvas.width/W);
    const top=Math.ceil((1-Math.min(...bounds.map(v=>v[1]))/H)*canvas.height);
    gl.scissor(left,bottom,Math.max(1,right-left),Math.max(1,top-bottom));
    gl.uniform1i(loc.pinCount,points.length);
    gl.uniform4fv(loc['pins[0]'],new Float32Array(points.flatMap(v=>v.slice(0,4))));
    gl.uniform2fv(loc['shift[0]'],new Float32Array(points.flatMap(v=>v.slice(4))));
    const eyes=new Float32Array(8);
    for(const [i,eye] of (face.eyes||[]).entries()) eyes.set(eye,4*i);
    gl.uniform4fv(loc['eyes[0]'],eyes);
    gl.uniform1f(loc.blink,eyelids(s.t,(face.phase ?? .2)+number*.13));
    if(face.smile) {
      const [cx,cy,hw,hh,tilt=0] = face.smile;
      const resting=face.rest ?? .66;
      gl.uniform4f(loc.smile,cx,cy,hw,hh);
      gl.uniform2f(loc.smileShape,lerp(resting,1,Math.pow(clamp(a),.7)),tilt);
    } else gl.uniform4f(loc.smile,0,0,0,0);
    if(face.mouth) {
      const [mx,my,width,maxOpen,tilt=0,curve=0]=face.mouth;
      gl.uniform4f(loc.mouth,mx,my,width,tilt);
      gl.uniform4f(loc.lip,Math.pow(clamp(a),.74)*maxOpen,curve,Math.max(9,2.8*maxOpen),0);
      gl.uniform3fv(loc.inside,face.color || [.27,.13,.14]);
    } else gl.uniform4f(loc.mouth,0,0,0,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }

  const sourcePlates = new Map();
  let cleanCane, cane;
  window.prepareEpisodeActors = async function(load) {
    cleanCane=await load('/story/story4/keyframes/cane-clean.png');
  };

  window.episodeActingPlate = function(image, shot, state, key) {
    if(image) sourcePlates.set(key,image);
    if(key==='cane-drop' && cleanCane) {
      if(!cane) cane=separateCane(image,cleanCane);
      return cleanCane;
    }
    const players=faces[key];
    if(!image || !players?.length) return image;
    if(brush===null) brush=initBrush() || false;
    if(!brush) return image;
    preparePlate(brush,image);
    const {gl,loc,canvas}=brush;
    gl.disable(gl.SCISSOR_TEST);
    resetUniforms(gl,loc);
    gl.uniform1f(loc.patchOnly,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.enable(gl.SCISSOR_TEST);
    gl.uniform1f(loc.patchOnly,1);
    for(const face of players) drawFace(brush,face,state,shot.shot);
    gl.disable(gl.SCISSOR_TEST);
    return canvas;
  };

  // The stage draws captions after these layers. Keep all physical props
  // inside the moving plate's camera transform.
  window.drawEpisodeActors = function(g, shot, state) {
    if(!g.plateRect) return;
    const {ctx,plateRect:r}=g;
    ctx.save();
    ctx.translate(r.x,r.y);
    ctx.scale((r.w??r.width)/W,(r.h??r.height)/H);
    drawPracticalEffects(ctx,g.plateKey,shot.shot,state);
    ctx.restore();
  };

  const houses = [
    [210,314,7.3],[399,316,6.4],[575,312,6.1],[746,315,6.3],
    [940,311,6.2],[1088,313,6.0],[198,453,8.5],[432,445,8.2],
    [642,439,7.1],[822,432,6.7],[993,431,6.8],[1177,421,6.7]
  ];
  const founders = new Set([0,2,5,7,10]);
  const relightOrder = [6,1,8,3,9,4,11];

  function glow(ctx,x,y,r,color,strength) {
    if(strength<.005) return;
    ctx.save();
    ctx.globalAlpha*=strength;
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,'rgba(255,156,62,0)');
    ctx.fillStyle=gradient;
    ctx.fillRect(x-r,y-r,r*2,r*2);
    ctx.restore();
  }

  function wick(ctx,x,y,r,t,amount) {
    if(amount<.012) return;
    const glimmer=.92+.055*Math.sin(t*4.1+x*.04)+.025*Math.sin(t*7.3+y*.1);
    glow(ctx,x,y,r*5.8,'rgba(255,155,51,.81)',amount*glimmer);
    ctx.save();
    ctx.translate(x,y);ctx.scale(r,r);
    ctx.globalAlpha*=amount;
    const warm=ctx.createRadialGradient(-.13,-.2,.05,0,0,1.15);
    warm.addColorStop(0,'#fff6bb');warm.addColorStop(.65,'#ffd36d');warm.addColorStop(1,'#e59248');
    ctx.fillStyle=warm;ctx.beginPath();ctx.ellipse(0,0,.88,1.02,0,0,2*Math.PI);ctx.fill();
    ctx.strokeStyle='#8b57325e';ctx.lineWidth=.08;
    for(const y of [-.58,-.29,.08,.46,.68]){
      const w=.84*Math.sqrt(1-y*y);
      ctx.beginPath();ctx.moveTo(-w,y);ctx.quadraticCurveTo(0,y+.07,w,y);ctx.stroke();
    }
    ctx.restore();
  }

  function nightVillage(ctx,number,s) {
    const evening=number===35;
    const p=clamp(s.t/s.duration);
    const grade=ctx.createLinearGradient(0,0,0,H);
    grade.addColorStop(0,evening?'rgba(18,26,65,.55)':'rgba(70,42,58,.10)');
    grade.addColorStop(.54,evening?'rgba(18,30,62,.55)':'rgba(31,38,60,.35)');
    grade.addColorStop(1,evening?'rgba(16,27,54,.58)':'rgba(39,43,56,.29)');
    ctx.fillStyle=grade;ctx.fillRect(0,0,W,H);
    houses.forEach(([x,y,r],i)=>{
      if(founders.has(i)) { wick(ctx,x,y,r,s.t,1); return; }
      if(!evening) return;
      const n=relightOrder.indexOf(i);
      const start=.09+n*.112;
      const intensity=beat(p,start,start+.06);
      wick(ctx,x,y,r,s.t,intensity);
      const flight=(p-start+.105)/.108;
      if(flight>0&&flight<1){
        const origin = n===0 ? houses[7] : houses[relightOrder[n-1]];
        const f=ease(flight), fx=lerp(origin[0],x,f), fy=lerp(origin[1],y,f)-Math.sin(Math.PI*f)*20;
        glow(ctx,fx,fy,17,'rgba(255,202,100,.75)',Math.sin(Math.PI*f));
        ctx.fillStyle='#ffdf94';
        ctx.beginPath();ctx.ellipse(fx,fy,1.5,2.6,-.2,0,Math.PI*2);ctx.fill();
      }
    });
  }

  // Extract the photographed paint from the original frame. The matching empty
  // plate supplies stones behind the shaft as it leaves the elder's hand.
  function separateCane(original, clean) {
    const crop={x:310,y:121,w:751,h:458};
    const scale=(original.naturalWidth||original.width)/W;
    const width=Math.ceil(crop.w*scale), height=Math.ceil(crop.h*scale);
    function cropPlate(image) {
      const c=document.createElement('canvas');
      c.width=width;c.height=height;
      const brush=c.getContext('2d',{willReadFrequently:true});
      brush.drawImage(image,-crop.x*scale,-crop.y*scale,W*scale,H*scale);
      return [c,brush,brush.getImageData(0,0,width,height)];
    }
    const [sprite,ctx,source]=cropPlate(original);
    const background=cropPlate(clean)[2].data;
    const rgba=source.data;
    const candidate=new Uint8Array(width*height);
    for(let j=0;j<height;j++) for(let i=0;i<width;i++){
      const k=j*width+i, n=4*k, x=i/scale+crop.x,y=j/scale+crop.y;
      const inShaft=x<510 ? y<305 : Math.abs(y-(253+(x-495)*.537))<51;
      const contrast=(Math.abs(rgba[n]-background[n])+Math.abs(rgba[n+1]-background[n+1])+
                      Math.abs(rgba[n+2]-background[n+2]))/3;
      if(inShaft && contrast>25 && (rgba[n]>rgba[n+2]+3 ||contrast>48)) candidate[k]=1;
    }
    const seen=new Uint8Array(candidate.length);
    const queue=new Int32Array(candidate.length);
    let count=1;
    queue[0]=Math.round((220-crop.y)*scale)*width+Math.round((365-crop.x)*scale);
    seen[queue[0]]=1;
    for(let q=0;q<count;q++){
      const k=queue[q];
      for(const next of [k-1,k+1,k-width,k+width]){
        if(next>=0 && next<candidate.length && candidate[next] && !seen[next]){
          seen[next]=1;queue[count++]=next;
        }
      }
    }
    for(let k=0;k<seen.length;k++) rgba[4*k+3]=255*seen[k];
    ctx.putImageData(source,0,0);
    const shadow=document.createElement('canvas');
    shadow.width=width;shadow.height=height;
    const ink=shadow.getContext('2d');
    ink.drawImage(sprite,0,0);ink.globalCompositeOperation='source-in';
    ink.fillStyle='#151b3c';ink.fillRect(0,0,width,height);
    return {sprite,shadow,...crop};
  }

  function fallingCane(ctx,t) {
    if(!cane)return;
    const fall=clamp(t/.50), roll=clamp((t-.50)/.38);
    const bounce = t>.88 ? .06*Math.exp(-(t-.88)*9)*Math.abs(Math.sin((t-.88)*23)) : 0;
    const tipX=lerp(906,1034,fall), tipY=lerp(536,609,fall*fall);
    const angle = .13-.11*fall-.366*roll*roll+bounce;
    function draw(layer,x,y,rotation,alpha) {
      ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x,y);ctx.rotate(rotation);
      ctx.drawImage(layer,cane.x-1030,cane.y-551,cane.w,cane.h);ctx.restore();
    }
    draw(cane.shadow,tipX+25-17*fall,616,-.35,.29+.30*roll);
    draw(cane.sprite,tipX,tipY,angle,1);
  }

  function fallingFeather(ctx,s) {
    const release=.06;
    const contact=Math.max(.56,Math.min(2.4,(s.lineStarts?.[0]??2.35)-.10));
    const u=clamp((s.t-release)/(contact-release));
    const travel=ease(u);
    const breeze=Math.sin(u*Math.PI*3.2);
    const x=lerp(840,985,travel)+Math.sin(Math.PI*u)*breeze*56;
    const y=lerp(-22,345,travel)+Math.sin(2*Math.PI*u)*10*(1-travel);
    const after=Math.max(0,s.t-contact);
    ctx.save();ctx.translate(x,y);
    ctx.rotate(lerp(.48,-.82,travel)+breeze*.68*(1-travel)+.16*Math.exp(-after*5)*Math.sin(after*14));
    ctx.scale(.74+Math.cos(3*Math.PI*u)*.16*(1-travel),.84);
    ctx.beginPath();ctx.moveTo(0,1);
    ctx.bezierCurveTo(-7,-7,-11,-22,-6,-36);
    ctx.bezierCurveTo(-3,-43,5,-49,13,-54);
    ctx.bezierCurveTo(14,-43,17,-29,12,-18);
    ctx.bezierCurveTo(7,-9,3,-3,0,1);ctx.closePath();
    const sheen=ctx.createLinearGradient(-9,-29,13,-25);
    sheen.addColorStop(0,'#37739b');sheen.addColorStop(.45,'#8ac9e5');sheen.addColorStop(.58,'#52a5d2');sheen.addColorStop(1,'#3672a7');
    ctx.fillStyle=sheen;ctx.fill();ctx.strokeStyle='#b7e7fa';ctx.lineWidth=1.1;ctx.stroke();
    ctx.beginPath();ctx.moveTo(-1,8);ctx.quadraticCurveTo(1,-23,11,-49);ctx.stroke();
    ctx.strokeStyle='#ceeefe9f';ctx.lineWidth=.8;
    for(const [xx,yy] of [[1,-11],[2,-17],[4,-23],[6,-30],[7,-35]]) {
      ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx-5,yy-7);
      ctx.moveTo(xx,yy);ctx.lineTo(xx+6,yy-4);ctx.stroke();
    }
    ctx.restore();
  }

  function tally(ctx) {
    ctx.save();
    ctx.lineCap='round';
    for(let i=0;i<4;i++){
      const x=823+11*i, y=625-i*2.9;
      ctx.strokeStyle='#13252cd4';ctx.lineWidth=3.3;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4.9,y-12);ctx.stroke();
      ctx.translate(.6,.9);ctx.strokeStyle='#b3a188cc';ctx.lineWidth=1.2;ctx.stroke();ctx.translate(-.6,-.9);
    }
    ctx.restore();
  }

  function gardenDust(ctx,t) {
    const cycle=1.47;
    const amount=((t/cycle+1.35)%1+1)%1;
    const age=(amount-.87+1)%1;
    if(age<.42) for(let i=0;i<12;i++){
      const u=age/.42;
      const x=600+(i%3)*8+(34+i*5.1)*u;
      const y=509+(i%2)*8-(29+(i*17)%39)*4*u*(1-u)+u*10;
      ctx.save();ctx.globalAlpha*=Math.sin(Math.PI*Math.min(1,u*1.8))*(1-u);
      ctx.translate(x,y);ctx.rotate(i*.46+u*3.0);ctx.fillStyle=i%3?'#815034':'#b47b4c';
      ctx.fillRect(-2,-2,2.5+i%3,2+i%3);ctx.restore();
    }
    for(let i=0;i<8;i++){
      const q=(t*1.08+i*.153)%1;
      const x=239+79*q+(i%3)*6, y=472+106*q*q;
      ctx.save();ctx.strokeStyle=i%2?'#d4f1ff':'#a8d8ec';
      ctx.globalAlpha*=Math.sin(q*Math.PI)*.7;ctx.lineWidth=1.8;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4,y+3+5*q);ctx.stroke();ctx.restore();
    }
    for(let i=0;i<3;i++){
      const q=(t/1.7+i*.21)%1;
      ctx.save();ctx.translate(910+55*q,334+145*q*q-12*Math.sin(q*Math.PI));
      ctx.rotate(q*5+i);ctx.fillStyle='#e8c184';ctx.strokeStyle='#855a38';ctx.lineWidth=1.2;
      ctx.beginPath();ctx.ellipse(0,0,3.8,2.2,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
    }
  }

  const chips = {
    11:{x:279,y:521,r:52,dx:56,wood:453,rx:94,ry:59,paw:[[179,506],[202,509],[212,515],[223,516],[229,514],[235,507],[241,501],[252,502],[258,501],[265,497],[270,490],[272,481],[273,476]]},
    12:{x:647,y:529,r:61,dx:72,wood:835,rx:108,ry:66,paw:[[531,494],[557,504],[570,512],[580,516],[592,516],[600,513],[608,509],[614,504],[620,498],[625,498],[633,501],[640,501],[647,498],[654,494],[659,488],[662,483],[665,477]]},
    13:{x:991,y:513,r:50,dx:-62,wood:841,rx:94,ry:59,paw:[[1014,475],[1016,483],[1020,489],[1025,492],[1032,495],[1038,496],[1045,495],[1048,495],[1053,498],[1060,499],[1071,498],[1088,493],[1102,487]]}
  };
  const boardPatches = new Map();
  function clearChip(pic,c,n) {
    if(boardPatches.has(n)) return boardPatches.get(n);
    const x=c.x+9-c.rx, y=c.y-c.ry, w=c.rx*2, h=c.ry*2;
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    const p=canvas.getContext('2d',{willReadFrequently:true});
    const iw=pic.naturalWidth||pic.width, ih=pic.naturalHeight||pic.height;
    p.drawImage(pic,(c.wood-c.rx)*iw/W,y*ih/H,w*iw/W,h*ih/H,0,0,w,h);
    const pixels=p.getImageData(0,0,w,h);
    for(let u=0;u<w;u++){
      const px=x+u;
      let edge=476;
      for(let j=1;j<c.paw.length;j++){
        const [a,b]=c.paw[j-1], [d,e]=c.paw[j];
        if(px>=a && px<=d) {edge=b+(e-b)*(px-a)/(d-a);break;}
      }
      for(let v=0;v<h;v++){
        const radius=Math.hypot((u-c.rx)/c.rx,(v-c.ry)/c.ry);
        const fade=clamp((1-radius)/.20);
        const coverage=clamp(y+v-edge+.5);
        pixels.data[(v*w+u)*4+3]=Math.round(255*fade*fade*(3-2*fade)*coverage);
      }
    }
    p.putImageData(pixels,0,0);
    const patch={canvas,x,y};
    boardPatches.set(n,patch);
    return patch;
  }
  function toss(ctx,s,n) {
    const pic=sourcePlates.get('game'), c=chips[n];
    const u=clamp((s.t-.11)/1.04);
    if(!pic || !c || u<=0 || u>=1) return;
    const patch=clearChip(pic,c,n);
    ctx.drawImage(patch.canvas,patch.x,patch.y);
    const lift=4*u*(1-u);
    const x=c.x+c.dx*Math.sin(u*Math.PI), y=c.y-106*lift;
    ctx.save();ctx.globalAlpha=.16*lift;ctx.fillStyle='#593326';
    ctx.beginPath();ctx.ellipse(x+6,c.y+8,Math.max(3,c.r*(.84-.38*lift)),8-lift*4,0,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(x,y);ctx.rotate(.22*Math.sin(u*2*Math.PI));
    const cosine=Math.cos(u*4*Math.PI);
    ctx.scale(1-.11*lift,Math.max(.10,Math.abs(cosine))*(.62+.31*lift));
    ctx.fillStyle='#a56634';ctx.strokeStyle='#453027';ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(0,4,c.r,c.r,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=cosine<0?'#c3ba78':'#ecc28a';
    ctx.beginPath();ctx.ellipse(0,0,c.r,c.r,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#b28755';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.ellipse(0,0,c.r*.86,c.r*.86,0,0,Math.PI*2);ctx.stroke();
    ctx.rotate(.74);
    if(cosine>0){
      ctx.fillStyle='#e58739';ctx.strokeStyle='#69462d';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(0,c.r*.52);ctx.bezierCurveTo(-.32*c.r,.08*c.r,-.28*c.r,-.23*c.r,-.05*c.r,-.25*c.r);
      ctx.bezierCurveTo(.28*c.r,-.31*c.r,.29*c.r,-.07*c.r,0,.52*c.r);ctx.fill();ctx.stroke();
    }
    for(let i=-1;i<=1;i++){
      ctx.save();ctx.translate(0,cosine>0?-c.r*.19:c.r*.19);ctx.rotate(.52*i);
      ctx.fillStyle=cosine>0?'#73924f':'#658347';ctx.strokeStyle='#4b6038';ctx.lineWidth=1.7;
      const h=(cosine>0?.34:.67)*c.r;
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-.19*c.r,-h*.58,0,-h);ctx.quadraticCurveTo(.18*c.r,-h*.65,0,0);ctx.fill();ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPracticalEffects(ctx,key,number,s) {
    if(key==='lantern-village') nightVillage(ctx,number,s);
    if(key==='elder') glow(ctx,241,192,101,'rgba(255,178,68,.25)',.66+.10*Math.sin(s.t*3.5));
    if(key==='cane-drop') fallingCane(ctx,s.t);
    if(key==='ridge'){
      tally(ctx);
      if(number===38) fallingFeather(ctx,s);
    }
    if(key==='game' && chips[number]) toss(ctx,s,number);
    if(key==='garden') gardenDust(ctx,s.t);
    if(key==='gift') glow(ctx,644,592,132,'rgba(255,195,87,.28)',.76+.10*Math.sin(s.t*4.8));
    if(key==='hope') glow(ctx,807,551,128,'rgba(255,211,103,.24)',.76+.08*Math.sin(s.t*4));
    if(key==='response-clean'){
      for(const [x,y] of [[278,561],[410,471]]) glow(ctx,x,y,82,'rgba(255,189,86,.19)',.78+.09*Math.sin(s.t*3.4+x));
    }
  }
})();
