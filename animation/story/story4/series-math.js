(() => {
  'use strict';

  const width = 1280, height = 720;
  const ink = '#29463d', teal = '#167269', rust = '#a7472d';
  const cream = '#ffefc8', chalk = '#fff5d7', mint = '#a4e1c2', butter = '#ffdb88';
  const sans = '"Yu Gothic", Meiryo, sans-serif', serif = '"Yu Mincho", Georgia, serif';
  const camera = {11:[.17,.4], 12:[.5,.39], 13:[.86,.42], 25:[.65,.78]};
  const graphicsByCanvas = new WeakMap();
  let notebook, tokens;

  async function prepare(load, film) {
    [notebook, tokens] = await Promise.all([
      load('/story/story4/keyframes/notebook.png'),
      load('/story/story4/keyframes/tokens.png'),
      window.prepareStory4Equations(load, film)
    ]);
  }

  function covers(frame, shot) {
    if (frame.shot === 9) return frame.t >= frame.cues?.[1]?.start && frame.t < frame.cues?.[4]?.start;
    if (!shot?.board) return false;
    if (frame.shot === 25) return frame.t >= 4.5;
    if (frame.shot >= 11 && frame.shot <= 13) return frame.t >= Math.min(1.68, frame.duration * .33);
    return true;
  }

  function retainedBoard(frame, g, shot) {
    const {ctx} = g, n = frame.shot;
    const table = n === 9 || (n >= 11 && n <= 13);
    const [cx,cy] = camera[n] || [.5,.5];
    const w = width * 1.005, h = height * 1.005;
    ctx.imageSmoothingQuality = 'low';
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    ctx.drawImage(table ? tokens : notebook, (width-w)*cx, (height-h)*cy, w, h);
    if (n === 9) window.drawStory4GameExample(g, frame);
    else window.drawEpisodeMath(g, shot, frame, table ? 'tokens' : 'notebook');
  }

  function plaque(g, x, y, w, h, title) {
    const {ctx,label,line} = g;
    function rect(dx,dy,r,fill,stroke,sw,rw=w,rh=h) {
      ctx.beginPath();
      ctx.roundRect(dx,dy,rw,rh,r);
      if (fill) { ctx.fillStyle=fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=sw; ctx.stroke(); }
    }
    rect(x+4,y+5,9,'rgba(57,43,31,.22)');
    rect(x,y,9,cream,'#9b7449',3.6);
    rect(x+8,y+8,5,null,'#ceb283',1.3,w-16,h-16);
    label(title,x+26,y+37,27,ink,'left',serif);
    line(x+26,y+66,x+w-26,y+66,'#c9ac7d',1.4);
  }

  function lamp(g,x,y,scale,light,t) {
    const {ctx,line} = g;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(.025*Math.sin(1.6*t+x));
    ctx.scale(scale,scale);
    if (light > 0) {
      const glow=ctx.createRadialGradient(0,0,4,0,0,54);
      glow.addColorStop(0,'rgba(255,216,127,'+light*.39+')');
      glow.addColorStop(1,'rgba(255,216,127,0)');
      ctx.fillStyle=glow; ctx.fillRect(-54,-54,108,108);
    }
    line(0,-46,0,-28,'#af9364',2);
    ctx.beginPath(); ctx.ellipse(0,0,19,27,0,0,Math.PI*2);
    ctx.fillStyle='#4b5b50'; ctx.fill();
    if (light > 0) {
      ctx.save(); ctx.globalAlpha*=light;
      ctx.fillStyle=butter; ctx.fill(); ctx.restore();
    }
    ctx.strokeStyle='#70573c'; ctx.lineWidth=2; ctx.stroke();
    for (const row of [-16,-6,5,15]) {
      const dx=19*Math.sqrt(1-(row/27)**2);
      ctx.beginPath(); ctx.moveTo(-dx,row);
      ctx.quadraticCurveTo(0,row+3.5,dx,row);
      ctx.strokeStyle='rgba(120,88,43,.46)'; ctx.lineWidth=1.4; ctx.stroke();
    }
    line(-7,-26,7,-26,'#795e43',3);
    line(-7,26,7,26,'#795e43',3);
    ctx.restore();
  }

  // The five illustrations show one possible outcome. The four numbers below
  // are exact recursion values 1-q_n^5 rounded to the nearest percent.
  function fiveLanterns(g, frame) {
    const {label,line,ease} = g;
    const p=frame.t/frame.duration, index=Math.min(3,Math.floor(4*p));
    const survivorCounts=[5,4,2,1], generations=[1,10,30,100], percentages=[97,53,25,9];
    const fading=ease((4*p-index)/.42);
    label('少なくとも1家系が残る確率',254,111,35,chalk,'left',serif);
    line(254,150,1026,150,'#799886',1.4);
    for (let j=0;j<5;j++) {
      const current=j<survivorCounts[index], previous=index && j<survivorCounts[index-1];
      lamp(g,396+122*j,247,1.47,current?1:previous?1-fading:0,frame.t);
    }
    label('灯りの移り変わりの一例',640,324,21,mint,'center',sans);
    line(254,361,1026,361,'#789683',1.25);
    for (let i=0;i<4;i++) {
      const x=352+192*i, focus=i===index;
      label('第'+generations[i]+'世代',x,402,24,focus?butter:chalk,'center',sans);
      label(percentages[i]+'%',x,467,focus?54:45,focus?butter:chalk,'center',serif);
      if (focus) line(x-47,508,x+47,508,butter,2.4);
    }
  }

  function survival(g, frame) {
    const {ctx,label,line,ease} = g;
    ctx.globalAlpha*=ease((frame.t+.08)/.40);
    plaque(g,73,148,426,282,'1家系が続く確率');
    const x=188,y=312,r=68, start=-Math.PI/2;
    ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.fillStyle='#f9dc9c'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x,y); ctx.arc(x,y,r,start,start+4*Math.PI/3); ctx.closePath();
    ctx.fillStyle='#8cc6a9'; ctx.fill();
    for (let j=0;j<3;j++) {
      const angle=start+j*2*Math.PI/3;
      line(x,y,x+r*Math.cos(angle),y+r*Math.sin(angle),'#517a67',2);
    }
    ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.lineWidth=2.8; ctx.strokeStyle=ink; ctx.stroke();
    label('2/3',358,301,65,rust,'center','Georgia, serif');
    label('家系が続く',358,358,22,teal,'center',sans);
  }

  function draw(frame, tools, shot) {
    const ctx=tools.ctx;
    let g=graphicsByCanvas.get(ctx);
    if (!g) { g=window.createStory4BoardGraphics(ctx); graphicsByCanvas.set(ctx,g); }
    const full=covers(frame,shot);
    ctx.save();
    if (full) retainedBoard(frame,g,shot);
    else if (frame.shot===14) fiveLanterns(g,frame);
    else if (frame.shot===15) window.drawLanternStudy(g,15,frame);
    else if (frame.shot===32) survival(g,frame);
    ctx.restore();
    return full;
  }

  window.seriesMath={prepare,covers,draw};
})();
