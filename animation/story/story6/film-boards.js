/* Ice charts for the new finale. Independent logical coordinates are 1280 × 720. */
(() => {
  'use strict';
  const ice = '#e9f4e8', pale = '#a8c8ca', gold = '#ffd58b', blue = '#6ddfff', coral = '#ff927d';
  const clamp = t => Math.max(0, Math.min(1,t));
  const ease = t => { const u = clamp(t); return u*u*(3-2*u); };
  const mix = (a,b,u) => a + (b-a)*u;
  function randomStream(seed) {
    let state = seed;
    return () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  }

  function edgeField(width, height, seed, value, {shoreEdges=false}={}) {
    const random = randomStream(seed);
    const edges = [];
    const point = (x, y) => y * width + x;
    const dualPoint = (x, y) => y * (width - 1) + x;
    const ice = Array.from({length: width * height}, () => []);
    const water = Array.from({length: (width - 1) * (height + 1)}, () => []);
    const add = (x, y, axis, a, b, da, db) => {
      const edge = {x, y, axis, a, b, da, db, u: value ? value(x, y, axis) : random()};
      edges.push(edge);
      ice[a].push([b, edge]);
      ice[b].push([a, edge]);
      if (da!==null) {
        water[da].push([db, edge]);
        water[db].push([da, edge]);
      }
    };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const a = point(x, y);
        if (x < width - 1) add(x, y, "h", a, a + 1, dualPoint(x, y), dualPoint(x, y + 1));
        // Vertical edges on a shore cannot affect a left-to-right crossing.
        if (y < height - 1 && x > 0 && x < width - 1) {
          add(x, y, "v", a, a + width, dualPoint(x - 1, y + 1), dualPoint(x, y + 1));
        }
      }
    }
    // A count of all bridges includes the vertical edges along the two shores.
    // These have no crossing dual edge in the finite water board.
    if(shoreEdges) for(const x of [0,width-1]) for(let y=0;y<height-1;y++) {
      const a=point(x,y);
      add(x,y,"v",a,a+width,null,null);
    }
    return {width, height, edges, ice, water};
  }

  function route(adjacency, sources, goal, edgeAllowed, avoid = []) {
    const previous = new Map(avoid.map(point => [point, null]));
    for (const source of sources) previous.set(source, null);
    const queue = [...sources];
    for (let i = 0; i < queue.length; i++) {
      const a = queue[i];
      if (goal(a)) {
        const result = [];
        for (let b = a; b !== null; b = previous.get(b)) result.push(b);
        return result.reverse();
      }
      for (const [b, edge] of adjacency[a]) {
        if (!previous.has(b) && edgeAllowed(edge)) {
          previous.set(b, a);
          queue.push(b);
        }
      }
    }
    return [];
  }

  const boardOpen = new Set(["h0,0", "h3,0", "h1,2", "h0,3", "h3,3",
    "v1,0", "v3,0", "v1,1", "v4,1", "v2,2", "v4,2"]);
  const small = edgeField(6, 5, 0, (x, y, axis) => {
    if (axis === "h" && y === 1) return x === 2 ? .49 : .22;
    return boardOpen.has(axis + x + "," + y) ? .25 : .78;
  });
  const sample = edgeField(24, 16, 53392);
  const demo = edgeField(8, 5, 60722);
  const melt = sample.edges.find(edge => edge.x === 22 && edge.y === 6 && edge.axis === "h");
  const left = f => Array.from({length: f.height}, (_, y) => y * f.width);
  const top = f => Array.from({length: f.width - 1}, (_, x) => x);
  const right = f => point => point % f.width === f.width - 1;
  const bottom = f => point => point >= f.height * (f.width - 1);
  const prefix = [288, 289, 290, 266, 265];
  const guidedPath = [...prefix.slice(0, -1), ...route(sample.ice, [prefix.at(-1)], right(sample),
    edge => edge.u < .52, prefix.slice(0, -1))];
  const sampleWater = route(sample.water, top(sample), bottom(sample), edge => edge.u >= .49);



  const hinge = small.edges.find(e => e.axis === "h" && e.x === 2 && e.y === 1);
  const openRoad = route(small.ice, left(small), right(small), e => e.u < .52);
  const cutWater = route(small.water, top(small), bottom(small), e => e.u >= .48);
  const demoProbability = .7;
  const demoRoad = route(demo.ice,left(demo),right(demo),edge=>edge.u<demoProbability);
  const experiment = edgeField(16,16,24795,null,{shoreEdges:true});
  const trials = [.2,.3,.4,.5,.6,.7,.8].map(p=>({
    p,
    count:experiment.edges.filter(edge=>edge.u<p).length,
    road:route(experiment.ice,left(experiment),right(experiment),edge=>edge.u<p),
  }));
  const trialFormulas = new Map();
  let criticalFormula, openProbability, closedProbability;
  async function formulaImage(loadImage, tex, color) {
    const output = MathJax.tex2svg(tex,{display:true});
    const svg = output.querySelector('svg');
    const [, , w, h] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    svg.setAttribute('width',Math.ceil(w/5));svg.setAttribute('height',Math.ceil(h/5));
    const xml=new XMLSerializer().serializeToString(svg).replace(/currentColor/g,color);
    return {img:await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml)),ratio:w/h};
  }
  window.prepareFinaleMath = async loadImage => {
    await MathJax.startup.promise;
    [criticalFormula, openProbability, closedProbability] = await Promise.all([
      formulaImage(loadImage,'p_c=\\dfrac{1}{2}',gold),
      formulaImage(loadImage,'p',gold),
      formulaImage(loadImage,'1-p',blue),
    ]);
    await Promise.all([...new Set(trials.map(trial=>trial.p))].map(async p=>{
      trialFormulas.set(p,await formulaImage(loadImage,'p='+p.toFixed(1),gold));
    }));
  };

  function trigger(s, phrase, fallback) {
    const cues = s.cueTimes || s.cues || [];
    for (const c of cues) {
      const k = c.text.replace(/\s+/g,"").indexOf(phrase);
      if (k >= 0) return c.start + (c.end - c.start) * k / c.text.replace(/\s+/g,"").length;
    }
    return s.duration * fallback;
  }

  function after(s, phrase, fallback, seconds=.65) {
    return ease((s.t - trigger(s,phrase,fallback)) / seconds);
  }

  function words(c, value, x, y, size, color=ice, options={}) {
    c.save();
    c.font = (options.italic ? 'italic ' : '') + size + 'px ' +
      (options.serif ? '"Yu Mincho","MS PMincho",serif' : '"Yu Gothic",Meiryo,sans-serif');
    c.fillStyle = color;
    c.textAlign = options.align || 'left'; c.textBaseline='middle';
    c.fillText(value, x,y, options.max || 1210);
    c.restore();
  }

  function stroke(c, points, color, width, fraction=1) {
    if (points.length<2 || fraction<=0) return;
    const steps = clamp(fraction)*(points.length-1);
    c.beginPath(); c.moveTo(...points[0]);
    for (let i=0; i<steps; i++) {
      const t=Math.min(1,steps-i),a=points[i],b=points[i+1];
      c.lineTo(mix(a[0],b[0],t),mix(a[1],b[1],t));
    }
    c.lineJoin='round'; c.lineCap='round'; c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }

  function dot(c,p,r,color) {
    c.beginPath(); c.arc(...p,r,0,2*Math.PI); c.fillStyle=color;c.fill();
  }

  function ring(c,p,r,color,width=2) {
    c.beginPath(); c.arc(...p,r,0,2*Math.PI); c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }

  function polygon(c,pts,color){
    c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1)) c.lineTo(...p);
    c.closePath();c.fillStyle=color;c.fill();
  }

  function arrow(c,a,b,color,width=3) {
    stroke(c,[a,b],color,width);
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]), h=width*2.7;
    for(const v of [-.55,.55]) stroke(c,[b,[b[0]-h*Math.cos(angle+v),b[1]-h*Math.sin(angle+v)]],color,width);
  }

  // An engraved chart is shared by the explanations. Rescue inserts use a distinct
  // deep-water chart so a particular crossing cannot be mistaken for the theorem.
  const backgrounds = new Map();
  function plate(c, action=false) {
    if (!backgrounds.has(action)) {
      const tile=document.createElement("canvas");tile.width=1920;tile.height=1080;
      const b=tile.getContext('2d');b.scale(1.5,1.5);
      const wash=b.createLinearGradient(0,0,1160,720);
      wash.addColorStop(0,action?'#0b3549':'#10363b');
      wash.addColorStop(.55,action?'#104557':'#14373f');
      wash.addColorStop(1,action?'#071f30':'#10232f');
      b.fillStyle=wash;b.fillRect(0,0,1280,720);
      const rnd=randomStream(action?40913:26961);
      // Two short bands of contours stay at the edge of the writing surface.
      for(let i=0;i<26;i++) {
        const side=i<12 ? -1 : 1;
        const x=side<0 ? -140+i*9 : 1280+(i-12)*9;
        const y=side<0 ? 620 : 46;
        b.beginPath();
        for(let a=0;a<=140;a++){
          const t=(a/140)*Math.PI*2;
          const r=(i%13)*5+62+18*Math.sin(t*3+.65)+12*Math.cos(t*5);
          const xx=x+Math.cos(t)*r*1.8,yy=y+Math.sin(t)*r*.8;
          if(!a)b.moveTo(xx,yy);else b.lineTo(xx,yy);
        }
        b.closePath();b.strokeStyle=action?'#83c2cd25':'#aad7c81c';b.lineWidth=.9;b.stroke();
      }
      for(let k=0;k<4800;k++){
        const x=rnd()*1280,y=rnd()*720,v=rnd();
        b.fillStyle=v>.55?'#ffebbc13':'#00132114';
        b.fillRect(x,y,rnd()*2+.5,.7);
      }
      backgrounds.set(action,tile);
    }
    c.drawImage(backgrounds.get(action),0,0,1280,720);
  }

  function header(c,title,sub) {
    words(c,title,60,68,38,'#f6ead4',{serif:true,max:1150});
    if(sub) words(c,sub,63,116,20,pale);
    stroke(c,[[60,145],[1220,145]],'#9dcdca42',1);
  }

  function note(c,x,y,first,second,col=ice) {
    stroke(c,[[x,y-21],[x+31,y-21]],col,3);
    words(c,first,x,y+12,27,col,{max:365});
    if(second) words(c,second,x,y+52,21,pale,{max:365});
  }

  function lightRoad(c,points,col,portion=1,width=7) {
    stroke(c,points,'#082c3f',width+8,portion);
    stroke(c,points,col+'48',width+6,portion);
    stroke(c,points,col,width,portion);
    stroke(c,points,'#fffcf295',1.1,portion);
  }

  function projection(f,x,y,dx,dy) {
    return {
      point:id=>[x+id%f.width*dx, y+Math.floor(id/f.width)*dy],
      dual:id=>[x+(id%(f.width-1)+.5)*dx,y+(Math.floor(id/(f.width-1))-.5)*dy],
    };
  }

  function grid(c,f,proj,p,opt={}) {
    const {point,dual}=proj, map=opt.map, width=map?3.1:5.4;
    const isOpen = opt.open || (e=>e.u<p);
    for(const [i,e] of f.edges.entries()){
      const a=point(e.a),b=point(e.b),seen=i<(opt.count??Infinity);
      if(!seen){stroke(c,[a,b],'#a2bfc13c',1.3);continue;}
      if(isOpen(e) && opt.showIce!==false){
        stroke(c,[a,b],map?'#97c8ca':'#698b92',width+2);
        stroke(c,[a,b],map?'#c1dfe1':ice,width);
      }
      if(!isOpen(e) && opt.water && e.da!==null) stroke(c,[dual(e.da),dual(e.db)],map?'#67cbe575':'#56b5d8',map?1.4:4);
    }
    if(opt.water && !map) for(let id=0;id<f.water.length;id++)dot(c,dual(id),2.8,'#9addf0');
    if(opt.showIce===false)return;
    for(let id=0;id<f.ice.length;id++){
      const [x,y]=point(id),r=map?2.5+(id*7%5)*.3:5;
      if (map) {
        const q=1.45*r;
        polygon(c,[[x-q,y],[x-.4*q,y+.5*q],[x+.8*q,y+.2*q],[x+.5*q,y+q],[x-.35*q,y+1.2*q],[x-q,y+.65*q]],'#538496');
      }
      polygon(c,[[x-r*1.1,y-r*.4],[x-r*.38,y-r],[x+r*.73,y-r*.7],[x+r,y+r*.1],[x+r*.2,y+r*.85],[x-r*.7,y+r*.65]],map?'#c5dcdf':ice);
    }
  }

  function edgeMid(pr,e) {
    const a=pr.point(e.a),b=pr.point(e.b);return [(a[0]+b[0])/2,(a[1]+b[1])/2];
  }

  function bridgePair(c,x,y,bridge) {
    c.save();c.translate(x,y);
    for(const direction of [-1,1]) {
      c.save();c.scale(direction,1);
      polygon(c,[[68,6],[124,-8],[190,1],[188,21],[134,43],[74,30]],'#719fa7');
      polygon(c,[[64,0],[103,-27],[166,-24],[193,0],[137,24],[69,16]],ice);
      stroke(c,[[101,-10],[128,-17],[157,-15]],'#c2d9d5',2.4);
      c.restore();
    }
    if(bridge>0) {
      c.save();c.globalAlpha*=bridge;
      polygon(c,[[-80,3],[-30,0],[34,1],[80,3],[77,13],[12,12],[-77,14]],'#79a7ac');
      polygon(c,[[-79,-5],[-24,-7],[37,-5],[82,-6],[77,4],[8,5],[-77,7]],ice);
      c.restore();
    } else {
      stroke(c,[[-29,5],[-19,4],[-10,5]],blue,2.3);
      stroke(c,[[1,21],[15,19],[30,20]],blue,2);
    }
    c.restore();
  }

  function bondExperiment(c,s,start) {
    const beat=(s.duration-start)/trials.length;
    const index=Math.min(trials.length-1,Math.floor((s.t-start)/beat));
    const trial=trials[index], previous=trials[index-1]?.p??0;
    const phase=clamp((s.t-start-index*beat)/beat);
    const pr=projection(experiment,154,171,26,26);
    header(c,'橋の残る確率を変えてみよう',
      '一つの氷原の例　｜　それぞれの橋のくじは、最初に一度だけ引く');
    words(c,'左岸',102,364,22,pale,{align:'center'});
    words(c,'右岸',597,364,22,pale,{align:'center'});
    grid(c,experiment,pr,trial.p,{map:true});

    // Keep the displayed configuration exact while a glint or a ripple marks
    // each changed bridge. A ripple sits in the gap left by a closed bridge.
    if(phase<.36) for(const edge of experiment.edges) {
      const open=edge.u<trial.p;
      if(open===(edge.u<previous)) continue;
      const flash=Math.sin(Math.PI*clamp((phase-.16*edge.x/(experiment.width-1))/.2));
      if(flash<=.001) continue;
      const a=pr.point(edge.a), b=pr.point(edge.b);
      c.save();c.globalAlpha=flash;
      if(open) {
        stroke(c,[a,b],'#e1ffef',5);
      } else {
        const [x,y]=edgeMid(pr,edge);
        stroke(c,[[x-5,y+1],[x,y],[x+5,y+1]],blue,1.8);
      }
      c.restore();
    }
    if(trial.road.length) {
      const progress=ease(phase/.42);
      const points=trial.road.map(pr.point);
      lightRoad(c,points,gold,progress,5.6);
      ring(c,points[0],7,gold,2);
      if(progress===1) ring(c,points.at(-1),7,gold,2);
    }

    words(c,'一本の橋が残る確率',692,190,24,pale);
    const formula=trialFormulas.get(trial.p);
    if(formula) c.drawImage(formula.img,693,212,51*formula.ratio,51);
    else words(c,'p = '+trial.p.toFixed(1),692,239,54,gold,{serif:true});
    words(c,'残った橋　'+experiment.edges.length+'本のうち '+trial.count+'本',692,307,26,ice);
    stroke(c,[[692,347],[1195,347]],'#9dcdca42',1.3);
    words(c,'左岸から右岸まで',692,390,22,pale);
    words(c,trial.road.length?'道がつながった':'道はつながらない',692,439,34,trial.road.length?gold:ice,{serif:true});
    words(c,'確率を変える順番',692,502,19,pale);
    trials.forEach(({p},i)=>{
      const x=715+74*i, color=i===index?gold:i<index?ice:pale;
      words(c,p.toFixed(1),x,543,i===index?28:23,color,{align:'center'});
      if(i===index) stroke(c,[[x-21,565],[x+21,565]],gold,3);
    });
  }

  function bond(c,s) {
    const experimentAt=s.lineStarts?.[3]??trigger(s,'同じ氷原で',Infinity);
    if(s.t>=experimentAt) {
      bondExperiment(c,s,experimentAt);
      return;
    }
    const fieldAt=trigger(s,'どの橋にも',.61), roadAt=trigger(s,'残った橋を',.82);
    if(s.t>=fieldAt) {
      const tracing=s.t>=roadAt;
      header(c,tracing?'残った橋をたどると、どこまで行ける？':'どの橋も、一本ずつ独立に決まる',
        s.t>=trigger(s,'パーコレーション',.80)?'ボンド・パーコレーション':'ある時刻の氷原');
      const pr=projection(demo,100,232,91,64);
      const drawTime=Math.min(2.3,Math.max(.15,roadAt-fieldAt));
      const count=Math.round(demo.edges.length*ease((s.t-fieldAt)/drawTime));
      grid(c,demo,pr,demoProbability,{count});
      if(tracing) {
        lightRoad(c,demoRoad.map(pr.point),gold,ease((s.t-roadAt)/2.1));
        ring(c,pr.point(demoRoad[0]),11,gold,2);
      }
      note(c,827,250,'白い線は、残った橋','一本が残る確率は7割',ice);
      note(c,827,411,tracing?'金色は、たどれた道':'橋のない所には海がある',
        tracing?'白い橋だけを通る':'一本が消える確率は3割',tracing?gold:blue);
      return;
    }

    const formed=after(s,'橋が残れば',.07,.4);
    const split=after(s,'とけて消えたら',.15,.65);
    const openLabel=after(s,'橋が残る確率を',.23);
    const closedLabel=after(s,'橋がなくなる確率は',.34);
    const example=after(s,'たとえば',.47);
    const openX=mix(640,350,split), closedX=930;

    header(c,'この一本の橋を渡れるかな？',
      split>0?'同じ橋に起こるのは、二つのうちどちらか':'となり合う二つの氷');
    bridgePair(c,openX,314,formed);
    c.save();c.globalAlpha=formed;
    words(c,'橋が残る　渡れる',openX,223,30,ice,{align:'center'});c.restore();
    c.save();c.globalAlpha=split;
    bridgePair(c,closedX,314,0);
    words(c,'橋が消える　渡れない',closedX,223,30,ice,{align:'center'});c.restore();

    for(const [x,amount,label,expression,color,rate] of [
      [openX,openLabel,'残る確率',openProbability,gold,'7割'],
      [closedX,closedLabel,'消える確率',closedProbability,blue,'3割'],
    ]) {
      if(amount<=0) continue;
      c.save();c.globalAlpha=amount;
      words(c,label,x,398,23,pale,{align:'center'});
      if(expression) {
        const height=38, width=height*expression.ratio;
        c.drawImage(expression.img,x-width/2,427,width,height);
      } else {
        words(c,x===openX?'p':'1 − p',x,446,40,color,{align:'center',serif:true});
      }
      c.globalAlpha=example;
      words(c,'この例では '+rate,x,518,28,color,{align:'center'});c.restore();
    }
  }

  function tail(c,s) {
    header(c,'有限本を変えても、無限の道の有無は変わらない','コルモゴロフの 0–1 法則');
    const pr=projection(demo,91,232,92,61);
    grid(c,demo,pr,.72);
    const shift=after(s,'変えても',.32,.8);
    const a=[[58,293],[183,293],[183,354],[367,354]], b=[[459,354],[551,354],[551,293],[766,293]];
    c.fillStyle='#244854';c.fillRect(337,305,154,99);
    c.setLineDash([7,5]);stroke(c,[[337,305],[491,305],[491,404],[337,404],[337,305]],pale,1.4);c.setLineDash([]);
    lightRoad(c,a,gold);lightRoad(c,b,gold);
    arrow(c,a[1],a[0],gold);arrow(c,b.at(-2),b.at(-1),gold);
    if(shift<.5) lightRoad(c,[a.at(-1),b[0]],gold);
    else {
      stroke(c,[[407,346],[422,363]],coral,3);stroke(c,[[407,363],[422,346]],coral,3);
      stroke(c,[[367,354],[367,387]],ice,4);
    }
    words(c,'変えるのは、この窓の中だけ',414,521,21,pale,{align:'center'});
    note(c,830,233,'どこまでも続く道','道を切っても、外へ続く',gold);
    const reveal=after(s,'0か1',.48,.65);
    c.save();c.globalAlpha=reveal;
    words(c,'0  または  1',830,426,49,ice,{serif:true});
    words(c,'無限の道が存在する確率',830,487,21,pale);c.restore();
  }

  function duality(c,s,n) {
    const isProof=n===31, isIntro=n===13;
    header(c, isIntro?'氷のすき間を、水が通る':isProof?'たった一本が、道の運命を変える':'氷が左右を渡るか、水が上下を渡るか',
      isIntro?'氷の格子と双対格子':isProof?'横断を左右する橋を、ピボタルな橋という':'同じ盤面で成立するのは、ちょうど片方');
    const pr=projection(small,106,221,111,65), mid=edgeMid(pr,hinge);
    const threshold = isIntro?trigger(s,'消える',.35):isProof?trigger(s,'ゴロー',.65):trigger(s,'この1本',.62);
    const closed=s.t>=threshold && !isProof || isProof && s.t<threshold;
    const change=clamp((s.t-threshold)/Math.max(.6,s.duration*.15));
    grid(c,small,pr,closed?.48:.52,{water:true});
    if(!isIntro){
      if(closed)lightRoad(c,cutWater.map(pr.dual),blue,isProof?1:change);
      else lightRoad(c,openRoad.map(pr.point),gold,isProof?change:ease(s.t/.85));
    } else {
      const a=closed?pr.dual(hinge.da):pr.point(hinge.a);
      const b=closed?pr.dual(hinge.db):pr.point(hinge.b);
      lightRoad(c,[a,b],closed?blue:gold,closed?Math.max(.12,change):1);
    }
    ring(c,mid,17+1.7*Math.sin(s.t*4),coral,3);
    if(isIntro) {
      note(c,820,233,closed?'水の道が一本つながる':'氷の橋が一本ある','輪の中の交点に注目',closed?blue:gold);
    } else {
      note(c,820,233,closed?'水が上下につながる':'氷が左右につながる',closed?'青い道をたどる':'金色の道をたどる',closed?blue:gold);
    }
    if(isIntro){
      words(c,'閉じた橋の真ん中を',820,420,26,ice);
      words(c,'水の道が直角に横切る',820,466,26,ice);
    } else if(isProof && !closed){
      words(c,'ゴローがつないだ一本',820,420,27,gold);
      if(s.gActor)s.gActor('bear',1044,565,105,{pose:2,look:-1});
    } else {
      words(c,'赤い輪が示すのは',820,419,24,ice);
      words(c,'同じ場所の、一本の橋',820,465,24,ice);
    }
  }


  function symmetry(c,s) {
    header(c,'水の盤を回せば、氷の盤と重なる','一つの辺が残る確率が 1/2 のとき');
    const cx=387,cy=357,w=67,pr=projection(small,cx-2.5*w,cy-2*w,w,w);
    const t=after(s,'盤を回せば',.39,Math.max(1,s.duration*.18));
    c.save();c.globalAlpha=.5;grid(c,small,pr,1);c.restore();
    c.save();c.translate(cx,cy);c.rotate(-t*Math.PI/2);c.translate(-cx,-cy);
    grid(c,small,pr,0,{water:true,showIce:false});
    c.restore();
    ring(c,[cx,cy],4,gold);
    const ang=-Math.PI/2*t;
    arrow(c,[cx+176*Math.cos(ang),cy+176*Math.sin(ang)],[cx+192*Math.cos(ang),cy+192*Math.sin(ang)],gold,2.5);
    words(c,Math.round(t*90)+'°',cx+220,cy+138,25,gold,{align:'center'});
    note(c,749,222,'回転で一致する二つの盤','辺の確率も同じ',blue);
    if(s.t>trigger(s,'だから',.62)){
      words(c,'1 / 2',747,412,67,gold,{serif:true});
      words(c,'氷が左右を横断する確率',751,488,24,ice);
    }else {
      words(c,'氷　左右の横断',750,407,24,ice);
      words(c,'水　上下の横断',750,458,24,blue);
    }
  }

  const probAxis=[.30,.40,.45,.50,.55,.60,.70];
  const curves=[
    {name:'小　n = 4', color:gold, ys:[.0774,.2427,.3642,.5,.6358,.7573,.9226]},
    {name:'中　n = 16',color:blue, ys:[.0001,.0271,.1613,.5,.8387,.9729,.9999]},
    {name:'大　n = 48',color:'#b7e4a9',ys:[0,0,.0164,.5,.9836,1,1]},
  ];

  function probabilityChart(c,s){
    header(c,'盤が大きいほど、境目がくっきり見える','横 n + 1 点・縦 n 点の盤を、同じ物差しで比べる');
    const x=p=>124+(p-.3)/.4*625, y=q=>496-q*273;
    words(c,'氷が左右につながる確率',124,190,20,pale);
    for(const q of [0,.25,.5,.75,1]){
      stroke(c,[[123,y(q)],[753,y(q)]],q===.5?'#accdc6a0':'#96bdbd45',1.2);
      words(c,Math.round(q*100)+'%',107,y(q),18,pale,{align:'right'});
    }
    for(const p of [.3,.4,.5,.6,.7]) {
      const center=p===.5;
      if(center){c.setLineDash([5,5]);stroke(c,[[x(p),207],[x(p),502]],gold,1.3);c.setLineDash([]);}
      words(c,p.toFixed(2),x(p),519,19,center?gold:pale,{align:'center'});
    }
    words(c,'橋が残る確率  p',436,559,20,pale,{align:'center'});
    curves.forEach(({name,color,ys},i)=>{
      const t=ease((s.t-s.duration*.09*i)/(s.duration*.30));
      const points=ys.map((q,j)=>[x(probAxis[j]),y(q)]);
      stroke(c,points,'#0b2c3c',6,t);stroke(c,points,color,3.7,t);
      points.slice(0,Math.floor(t*6)+1).forEach(p=>dot(c,p,3.8,color));
      stroke(c,[[855,252+53*i],[890,252+53*i]],color,3.6);
      words(c,name,907,253+53*i,26,color);
    });
    ring(c,[x(.5),y(.5)],7.5,ice,2);
    words(c,'小は全配置から計算',852,451,21,pale);
    words(c,'中・大は数値実験',852,489,21,pale);
  }

  function theorem(c,s,n) {
    header(c,n===43?'きょうの定理':'無限の氷原にある境目','2次元正方格子のボンド・パーコレーション');
    const middle=639, base=381, xl=114,xr=1165;
    words(c,'ハリス＝ケステンの定理',640,207,32,ice,{align:'center',serif:true});
    words(c,'臨界確率',596,277,40,gold,{align:'right',serif:true});
    if(criticalFormula) {
      const h=70;c.drawImage(criticalFormula.img,629,278-h/2,h*criticalFormula.ratio,h);
    } else {
      words(c,'p',627,277,39,gold,{serif:true,italic:true});
      words(c,'c',647,289,22,gold,{serif:true,italic:true});
      words(c,'= 1/2',676,277,39,gold,{serif:true});
    }
    words(c,'橋が残る確率  p',1167,332,19,pale,{align:'right'});
    stroke(c,[[xl,base],[xr,base]],pale,2);
    stroke(c,[[xl,base],[middle,base]],blue,6);
    stroke(c,[[middle+9,base],[xr,base]],gold,6);
    arrow(c,[xr-28,base],[xr+6,base],gold,3.5);
    dot(c,[middle,base],8,blue);
    for(const p of [[xl,'0'],[middle,'1/2'],[xr,'1']])
      words(c,p[1],p[0],base-34,24,p[0]===middle?ice:pale,{align:'center'});
    const lower=n===43 ? 1 : .48+.52*after(s,'2分の1以下',.68,.5);
    c.save();c.globalAlpha=lower;
    words(c,'半分以下',326,442,28,blue,{align:'center',serif:true});
    words(c,'ほとんど確実に',326,490,24,ice,{align:'center'});
    words(c,'無限の道はない',326,529,28,ice,{align:'center'});c.restore();
    const t=n===43?1:.48+.52*after(s,'2分の1をこえて',.39,.5);
    c.save();c.globalAlpha=t;
    words(c,'半分をこえる',919,442,28,gold,{align:'center',serif:true});
    words(c,'ほとんど確実に',919,490,24,ice,{align:'center'});
    words(c,'無限の道がある',919,529,28,ice,{align:'center'});c.restore();
  }

  function rescue(g,s,n){
    const c=g.ctx, actor=g.actor;
    const isCut=n===23;
    const routeTime=trigger(s,'右、右',.18), turnEnd=trigger(s,'空から',.66);
    const firstPart=ease((s.t-routeTime)/Math.max(.9,turnEnd-routeTime));
    const rest=ease((s.t-turnEnd)/Math.max(1,s.duration-turnEnd-.4));
    const progress=n===19?(4*firstPart+(guidedPath.length-5)*rest)/(guidedPath.length-1):1;
    const closeAt=trigger(s,'上から下',.23);
    const tempChange=ease((s.t-closeAt)/Math.max(.65,s.duration*.14));
    const warmAt=trigger(s,'0.52',.36);
    const warm=ease((s.t-warmAt+.45)/.85);
    const p=n===19?.58:n===22?mix(.55,.52,warm):mix(.5,.49,tempChange);
    const water=isCut&&p<=melt.u;
    const pr=projection(sample,81,204,34.4,20);
    const mapLeft=81, mapRight=81+23*34.4;
    if(g.paint){
      c.save();
      g.paint('ice-field',{cx:.68,cy:.51,zoom:1.07});
      const veil=c.createLinearGradient(0,0,1210,470);
      veil.addColorStop(0,'#082738f0');veil.addColorStop(.65,'#10364af2');veil.addColorStop(1,'#13374b99');
      c.fillStyle=veil;c.fillRect(0,0,1280,720);c.restore();
      const strip=c.createLinearGradient(943,149,943,565);
      strip.addColorStop(0,'#123347a6');strip.addColorStop(.55,'#193b4e70');strip.addColorStop(1,'#193b4e14');
      c.fillStyle=strip;c.fillRect(921,150,311,428);
    }
    // Shores are parallel to the boundaries of the actual 24-by-16 sample.
    stroke(c,[[mapLeft-7,197],[mapLeft-7,514]],'#b7cfce',1.6);
    stroke(c,[[mapRight+8,197],[mapRight+8,514]],'#d3bb8d',2.8);
    grid(c,sample,pr,p,{map:true,water});
    const sections=guidedPath.map(pr.point);
    if(!water)lightRoad(c,sections,gold,Math.max(.005,progress),5.5);
    if(water){
      const waterTime=closeAt+Math.max(.65,s.duration*.14)*.39;
      lightRoad(c,sampleWater.map(pr.dual),blue,ease((s.t-waterTime)/.8),8);
      ring(c,edgeMid(pr,melt),11,coral,2.5);
    }
    header(c,n===19?'ルリの見つけた道':n===22?'浜まで、あと少し':'水の道が氷原を切る','鳥の目で見た、ひとつの氷原');
    words(c,'ピヨたちの岸',82,548,20,pale);
    words(c,'浜',mapRight,548,20,gold,{align:'right'});
    const ix=n===19?Math.min(4,Math.floor(firstPart*4)):guidedPath.length-2;
    const pos=sections[ix];
    ring(c,pos,7.6+2.4*Math.sin(s.t*4),gold,2);
    dot(c,pos,3.8,gold);
    if(n===19) {
      words(c,'ルリの案内',944,207,25,ice,{serif:true});
      ['右','右','上','左'].forEach((d,i)=>{
        const k=Math.max(0,Math.min(3,Math.floor(firstPart*4)));
        words(c,d,947+i*65,273,33,i===k?gold:pale,{align:'center'});
      });
      if(actor)actor('blue_bird',1080+8*Math.sin(s.t*1.4),450+8*Math.sin(s.t*2),110,{pose:8,look:-1,turn:-.07*Math.cos(s.t*2)});
    } else {
      words(c,'橋が残る確率',943,219,23,pale);
      words(c,p.toFixed(2),936,297,65,water?blue:gold,{serif:true});
      words(c,water?'水が上下を横断':'浜へ続く氷の道',943,379,23,water?blue:ice,{max:275});
      if(actor)actor(n===22?'rabbit':'frog',1085,535,n===22?122:93,{pose:2,look:-1,emphasis:.45});
    }
  }

  window.drawFinaleBoard = (g,shot,s) => {
    const n=shot.shot, c=g.ctx;
    c.save();
    plate(c,[19,22,23].includes(n));
    if(n===8)bond(c,s);
    if(n===10)tail(c,s);
    if(n===13||n===14||n===31)duality(c,{...s,gActor:g.actor},n);
    if(n===15){
      symmetry(c,s);
      if(g.actor && s.lineStarts?.[1]!==undefined && s.t>=s.lineStarts[1]-.35) {
        const rise=ease((s.t-s.lineStarts[1]+.35)/.5);
        g.actor('frog',1140,566+(1-rise)*41,100,{look:-1,pose:2,emphasis:rise});
      }
    }
    if(n===16)probabilityChart(c,s);
    if(n===17||n===43)theorem(c,s,n);
    if(n===19||n===22||n===23)rescue(g,s,n);
    c.restore();
    return true;
  };

  if (!openRoad.length || !cutWater.length || !sampleWater.length ||
      route(small.ice,left(small),right(small),e=>e.u<.48).length ||
      route(sample.ice,left(sample),right(sample),e=>e.u<.52&&e!==melt).length ||
      guidedPath.at(-2)!==melt.a || guidedPath.at(-1)!==melt.b) {
    throw Error('The script requires the illustrated bridge to be pivotal.');
  }
})();

