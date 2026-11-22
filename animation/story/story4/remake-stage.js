(() => {
  'use strict';
  const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d', {alpha:false});
  const W = 1280, H = 720;
  const sans = '"Yu Gothic",Meiryo,sans-serif', serif = '"Yu Mincho","UD Digi Kyokasho N-R",serif';
  const ivory = '#fff3d6', peach = '#f2bd80';
  const colors = {chick:'#ffda76',rabbit:'#ffc7d7',penguin:'#c8e6f1',elder:'#e6c8e0',
                  frog:'#ccdf99',bear:'#ebc380',blue_bird:'#a1dcf8'};
  const scene = {
    1:'lantern-village',2:'scroll',3:'elder',4:'mimi-window',5:'title',8:'tree-friends',
    9:'game',10:'tree-friends',11:'game',12:'game',13:'game',14:'lantern-space',15:'lantern-space',
    21:'last-lamp',22:'cane-drop',23:'night-friends',26:'elder-night',28:'garden',
    32:'hope',34:'response-clean',35:'lantern-village',36:'gift',37:'ridge',38:'ridge',40:'flight'
  };
  const art = new Map();
  let film, motionList, motion, sheets = [];
  const graphics = window.createStory4BoardGraphics(ctx);
  const {clamp,ease,label,line} = graphics;
  function image(url) {
    return new Promise((resolve,reject) => {
      const frame = new Image();
      frame.onload = () => resolve(frame);
      frame.onerror = () => reject(Error('Image unavailable: '+url));
      frame.src = url;
    });
  }
  async function loadArt(key) {
    if (!art.has(key)) art.set(key, image('keyframes/'+key+'.png'));
    return await art.get(key);
  }
  window.prepareFilm = async () => {
    film = await (await fetch('/film.json')).json();
    motionList = await (await fetch('/motion/index.json')).json();
    await Promise.all([window.prepareStory4Equations(image,film),document.fonts.ready,window.prepareEpisodeActors?.(image)]);
    return true;
  };

  let plate, table, memory;
  window.prepareEpisodeShot = async n => {
    const key = scene[n] || 'notebook';
    plate = await loadArt(key);
    table = n>=11 && n<=13 ? await loadArt('tokens') : null;
    memory = n===25 ? await image('/story/story2/keyframes/c018-020_jar-mountain.png') : null;
    motion = [2,28,40].includes(n) ? motionList[key] : null;
    sheets = motion ? await Promise.all(motion.files.map(file=>image('/motion/'+file))) : [];
  };

  function layer(shot,s,key,source) {
    const p=clamp(s.t/s.duration), n=shot.shot;
    const close = {3:[.65,.41,1.02,.055],4:[.30,.49,1.025,.06],8:[.80,.42,1.18,.035],
      9:[.52,.4,1.0,.025],10:[.22,.4,1.055,.025],11:[.17,.4,1.15,.04],12:[.5,.39,1.12,.05],
      13:[.86,.42,1.15,.02],21:[.40,.47,1.045,.035],22:[.40,.6,1.01,.02],
      23:[.99,.47,1.60,.03],25:[.65,.78,1.02,.045],26:[.34,.40,1.05,.028],36:[.53,.42,1.035,.035],
      37:[.46,.46,1.0,.025],38:[.76,.38,1.09,.055],40:[.56,.44,1.015,.04]};
    const [cx,cy,base,travel]=close[n]||[.5,.5,1.0,.034];
    const zoom=key==='notebook'||key==='tokens'?1.005:base+travel*ease(p);
    const rw=W*zoom,rh=H*zoom, x=(W-rw)*cx, y=(H-rh)*cy;
    const g={ctx,plateKey:key,plateRect:{x,y,w:rw,h:rh},stagePoint:(u,v)=>({x:x+rw*u,y:y+rh*v})};
    const animated=window.episodeActingPlate?.(source,shot,s,key)||source;
    ctx.drawImage(animated,x,y,rw,rh);
    window.drawEpisodeActors?.(g,shot,s);
  }
  function insert(s,n) {
    if (!motion) return false;
    const [first,last]=motion.range || [0,(motion.frames-1)/motion.fps];
    const span=last-first;
    const at=n===40 ? .25 : n===28 ? Math.min(s.duration*.31,3.5) : 0;
    if(s.t<at || s.t>=at+span) return false;
    const frame=Math.min(motion.frames-1,Math.floor((first+s.t-at)*motion.fps));
    const tile=frame%6;
    ctx.drawImage(sheets[Math.floor(frame/6)],(tile%3)*motion.width,Math.floor(tile/3)*motion.height,
                  motion.width,motion.height,0,0,W,H);
    return true;
  }
  function heading(shot,s) {
    if (shot.shot===1 && s.t>.25 && s.t<4.75) {
      ctx.save();ctx.globalAlpha=ease((s.t-.25)/.4)*ease((4.75-s.t)/.55);
      const shade=ctx.createLinearGradient(0,0,510,0);
      shade.addColorStop(0,'#111a24ce');shade.addColorStop(1,'#111a2400');
      ctx.fillStyle=shade;ctx.fillRect(0,42,510,80);
      line(58,82,95,82,peach,2);label('ご先祖さまの日',108,80,30,ivory,'left',serif);
      ctx.restore();
    }
    if (shot.shot===5) {
      ctx.save(); ctx.globalAlpha=ease((s.t+.07)/.42);
      label('ほとんど確実に ともだち',86,125,25,'#f5deb1','left',serif);
      line(88,207,136,207,peach,2);label('第 四 話',159,207,23,peach,'left',serif);
      label('うさぎは',79,313,73,ivory,'left',serif);
      label('ふえる？ きえる？',77,427,69,ivory,'left',serif,780);
      ctx.restore();
    }
    if (shot.shot===40) {
      const fade=ctx.createLinearGradient(0,0,0,162);
      fade.addColorStop(0,'#13253ce0');fade.addColorStop(1,'#13253c00');
      ctx.fillStyle=fade;ctx.fillRect(0,0,W,162);
      label('次 回',56,59,22,'#ffe0ac','left',serif);
      label('青い鳥は、かえれない',137,61,30,ivory,'left',serif);
    }
  }
  function subtitles(cue) {
    if (!cue) return;
    const rows=cue.text.split('\n');
    const top=rows.length>1?549:583;
    const shade=ctx.createLinearGradient(0,top,0,H);
    shade.addColorStop(0,'#07132000');shade.addColorStop(.44,'#081320bc');shade.addColorStop(1,'#081320f4');
    ctx.fillStyle=shade;ctx.fillRect(0,top,W,H-top);
    const nameY=rows.length>1?597:628;
    const hue=colors[cue.character]||peach;
    ctx.save();
    ctx.shadowColor='#0c151f';ctx.shadowBlur=4;
    label(cue.speaker,640,nameY,18,hue,'center');
    for(let i=0;i<rows.length;i++){
      ctx.font=(rows.length>1?31:34)+'px '+sans;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='#111b29b8';
      const yy=(rows.length>1?636:669)+i*39;
      ctx.strokeText(rows[i],640,yy,1155);ctx.fillStyle='#fffaf0';ctx.fillText(rows[i],640,yy,1155);
    }
    ctx.restore();
  }
  window.drawFrame = s => {
    const shot=film.shots[s.shot-1], n=shot.shot;
    let key=scene[n]||'notebook', source=plate;
    if(n===25 && s.t<4.5) {key='memory';source=memory;}
    if(n>=11 && n<=13 && s.t>=Math.min(1.68,s.duration*.33)) {key='tokens';source=table;}
    ctx.save();
    if (!insert(s,n)) layer(shot,s,key,source);
    if(key==='memory') {
      const wash=ctx.createLinearGradient(0,0,0,184);
      wash.addColorStop(0,'#352c24c2');wash.addColorStop(1,'#352c2400');
      ctx.fillStyle=wash;ctx.fillRect(0,0,W,184);
      label('第２話の記憶',67,67,27,ivory,'left',serif);
    }
    heading(shot,s);
    if(shot.board && (key==='notebook'||key==='tokens')) window.drawEpisodeMath(graphics,shot,s,key);
    if(n===14||n===15||n===32) window.drawLanternStudy(graphics,n,s);
    subtitles(s.line);
    if(n===40) {
      const alpha=ease((s.t-s.duration+.66)/.58);
      if(alpha>0){ctx.fillStyle='rgba(14,27,42,'+alpha+')';ctx.fillRect(0,0,W,H);}
    }
    ctx.restore();
  };
})();
