/* Episode 5. Field notes and the night observatory share the film's blue-and-gold ink. */
(() => {
  'use strict';
  const E={
    one:'\\frac{1}{\\sqrt{\\pi n}}',two:'\\frac{1}{\\pi n}',three:'\\frac{0.233}{n^{3/2}}',
    radius:'\\sqrt n',spread:'n^{d/2}',thin:'n^{-d/2}',sum:'\\sum_{n=1}^{\\infty}\\frac{1}{n^{3/2}}',
    bound:'\\frac{1}{1-1/\\sqrt{2}}\\approx 3.4',mean:'\\mathbb E[R]=\\sum_{n\\ge1}P(S_{2n}=0)',
    lot:'\\mathbb E[R]=\\frac{p}{1-p}',inverse:'p=\\frac{\\mathbb E[R]}{1+\\mathbb E[R]}',
    border:'\\sum_{n\\ge1}n^{-d/2}',disp:'D_n=X_n-Y_n',zero:'D_n=0',
    relay:'\\left(\\frac13\\right)^5=\\frac{1}{243}',polya:'P(\\exists\\,n\\ge1:\\ S_n=0)\\approx0.3405'
  };
  window.remakeMathExpressions=Object.values(E);
  const light=['#f5cc68','#89dbac','#8acaff'],ink=['#99701d','#348167','#357dad'];
  const frames = (()=>{
    const step=[[1,0],[-1,0],[0,1],[0,-1]];
    for(let trial=1;trial<30000;trial++){
      let seed=(trial*2654435761)>>>0;
      const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>30;};
      const series=[[[-2,0],[2,0]]];
      for(let n=1;n<=29;n++){
        const next=series.at(-1).map(([x,y])=>{const [dx,dy]=step[random()];return [x+dx,y+dy];});
        series.push(next);
        if(next[0][0]===next[1][0]&&next[0][1]===next[1][1]){
          if(n===29)return series;break;
        }
      }
    }
    throw Error('Could not construct the two walks');
  })();
  window.remakeWalk=frames;
  const graph=[
    [2,.5,.25,.166667],[4,.625,.328125,.208333],[6,.6875,.371094,.229681],
    [10,.753906,.420761,.252770],[24,.838820,.493498,.282774],[64,.900653,.558429,.304855],
    [100,.920411,.583222,.311938],[250,.949588,.626751,.322413],[640,.968473,.663217,.329200],
    [1000,.974775,.678223,.331466],[2500,.984044,.705289,.334799],[6400,.990027,.728786,.336951],[10000,.992021,.738700,.337668]
  ];
  const darkCuts=new Set([12,14,18,20,27,51]);
  let paper,navy;
  function surface(dark){
    const a=document.createElement('canvas');a.width=1280;a.height=720;const c=a.getContext('2d');
    const grad=c.createLinearGradient(0,0,1150,760);
    if(dark){grad.addColorStop(0,'#192f40');grad.addColorStop(.64,'#224354');grad.addColorStop(1,'#162e40');}
    else{grad.addColorStop(0,'#f4ecd7');grad.addColorStop(.54,'#faf3e0');grad.addColorStop(1,'#e4d9bf');}
    c.fillStyle=grad;c.fillRect(0,0,1280,720);
    let seed=721;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<13000;i++){
      const x=rand()*1280,y=rand()*720;
      c.fillStyle=dark?(i%2?'rgba(212,223,213,.041)':'rgba(5,27,42,.09)'):(i%2?'rgba(127,91,48,.055)':'rgba(255,254,246,.24)');
      c.fillRect(x,y,.65+rand()*1.6,.6+rand()*1.3);
    }
    c.lineWidth=1;
    for(let j=0;j<720;j+=36){c.strokeStyle=dark?'rgba(159,196,200,.064)':'rgba(110,128,128,.08)';c.beginPath();c.moveTo(0,j+.5);c.lineTo(1280,j+.5);c.stroke();}
    if(dark)for(let x=0;x<1280;x+=36){c.beginPath();c.moveTo(x+.5,0);c.lineTo(x+.5,720);c.stroke();}
    else{for(const x of [40,45]){c.strokeStyle='rgba(177,113,93,.19)';c.beginPath();c.moveTo(x,0);c.lineTo(x,720);c.stroke();}}
    return a;
  }
  function arrow(g,a,b,col,w=2.8){
    const dx=b[0]-a[0],dy=b[1]-a[1],r=Math.hypot(dx,dy);
    if(r<1)return;
    g.stroke([a,b],col,w);const ux=dx/r,uy=dy/r,h=Math.min(12,r*.34);
    g.poly([b,[b[0]-h*ux+h*.40*uy,b[1]-h*uy-h*.40*ux],[b[0]-h*ux-h*.40*uy,b[1]-h*uy+h*.40*ux]],col);
  }
  function label(g,msg,x,y,size=22,align='left',accent){
    g.text(msg,x,y,size,accent||g.ink,align,g.sans,500);
  }
  function formula(g,e,x,y,h=57,max=430){g.tex(e,x,y,h,!g.dark,'center',max);}
  function beat(s,re,defaultFraction){
    for(const cue of s.cues||[]){
      const words=String(cue.text).replace(/\s/g,''), hit=words.match(re);
      if(hit)return cue.start+(cue.end-cue.start)*(hit.index/Math.max(1,words.length));
    }
    return defaultFraction*s.duration;
  }
  function dimLabel(g,d,x,y,col){
    g.ellipse(x-43,y,5,5,col);label(g,d+'次元',x-29,y,23,'left',g.ink);
  }
  function dimensionModel(g,x,y,which,t,rad,col){
    const rot=.27*Math.sin(t*.34);
    const projected=[];
    for(let k=which===3?-3:0;k<=(which===3?3:0);k++){
      for(let j=which>1?-4:0;j<=(which>1?4:0);j++)for(let i=-4;i<=4;i++){
        if(Math.hypot(i,j,k)>4.08)continue;
        const xp=(i*Math.cos(rot)+k*Math.sin(rot))*rad/4, zp=(-i*Math.sin(rot)+k*Math.cos(rot))*rad/4;
        projected.push([x+xp+.32*zp,y+j*rad/4-zp*.15,zp]);
      }
    }
    if(which===1)g.stroke([[x-rad-5,y],[x+rad+5,y]],col,1.4);
    else g.ellipse(x,y,rad*(which===3?1.06:1),rad,null,col,1.4);
    if(which===3)g.ellipse(x,y,rad,rad*.30,null,col,1);
    projected.sort((a,b)=>a[2]-b[2]);g.c.save();
    for(const [xx,yy,depth] of projected){g.c.globalAlpha=which===3?.22+.25*(1+depth/rad):which===2?.64:.9;g.ellipse(xx,yy,which===3?2.6:3.4,which===3?2.6:3.4,col);}
    g.c.restore();g.ellipse(x,y,4.5,4.5,g.ink);
  }
  function table(g,s){
    const xs=[319,645,966],steps=[['0.246','0.080'],['0.061','0.0063'],['0.019','0.00065']];
    for(let i=0;i<3;i++){
      const x=xs[i],col=ink[i];dimLabel(g,i+1,x,169,col);dimensionModel(g,x,233,i+1,s.t,32,col);
      formula(g,[E.one,E.two,E.three][i],x,326,66,245);
      label(g,steps[i][0],x,425,35,'center');label(g,steps[i][1],x,502,35,'center');
      if(i<2)g.stroke([[x+161,161],[x+161,518]],'#c6c8b7',1);
    }
    label(g,'2n歩後',86,312,21);label(g,'の近似',86,340,18);label(g,'10歩後',86,425,21);label(g,'100歩後',86,502,21);
    for(const y of [377,466])g.stroke([[82,y],[1181,y]],'#b6b6a3',1.3);
    const i=s.t<beat(s,/2次元なら|2次元では/,.38)?0:s.t<beat(s,/3次元では/,.62)?1:2;
    g.stroke([[xs[i]-75,192],[xs[i]+67,192]],ink[i],3);
  }
  function dilution(g,s){
    const growth=g.ramp(s.t,beat(s,/半径|ルート/,.23),beat(s,/点の数/,.58)+.6);
    for(let i=0;i<3;i++){
      const x=283+i*350;dimLabel(g,i+1,x,174,ink[i]);dimensionModel(g,x,320,i+1,s.t,49+40*growth,ink[i]);
      label(g,['線の上','平面の上','空間の中'][i],x,450,22,'center');
    }
    label(g,'広がる半径',209,532,22);formula(g,E.radius,393,532,37,87);
    label(g,'点の数',513,532,22);formula(g,E.spread,648,532,34,99);
    label(g,'一点の確率',780,532,22);formula(g,E.thin,991,532,34,121);
    const anchors=[beat(s,/半径/,.25),beat(s,/点の数/,.55),beat(s,/一つの点/,.77)];
    const current=s.t>=anchors[2]?2:s.t>=anchors[1]?1:s.t>=anchors[0]?0:-1;
    if(current>=0){const [l,r]=[[202,429],[508,703],[778,1062]][current];g.stroke([[l,556],[r,556]],ink[current],2.8);}
  }
  function blocks(g,s){
    const tSwitch=beat(s,/今度は/,.44),base=443,colors=['#c08d49','#b98960','#a77c7d','#7f7c93','#608a92'];
    [1,2,4,8,16].forEach((n,i)=>{
      const x=133+i*112,w=85,height=Math.pow(1/Math.SQRT2,i)*215;
      const vis=i===0?1:g.ramp(s.t,tSwitch+(i-1)*.36,tSwitch+.65+(i-1)*.36);
      g.rect(x,base-height*vis,w,height*vis,colors[i]);
      for(let j=1;j<n;j++)g.stroke([[x+j*w/n,base-height*vis],[x+j*w/n,base]],'#fff0d570',.8);
      label(g,['1','0.71','0.50','0.35','0.25'][i],x+w/2,base-height*vis-20,22,'center');
      label(g,n+' 個',x+w/2,base+31,20,'center');
    });
    g.stroke([[116,base],[695,base]],g.ink,2);
    label(g,'各組の和の上限',117,165,23);
    label(g,'全部を足しても',830,220,24,'center');formula(g,E.sum,855,302,75,320);
    label(g,'≦',855,382,33,'center');formula(g,E.bound,855,464,63,470);
  }
  function visits(g,s){
    const stages=[['100歩',.45],['800歩',.49],['極限',.516]];
    const end=Math.max(2.5,beat(s,/有限になる/,.43));
    const last=s.t>end?2:s.t>end*.5?1:0;
    stages.forEach(([cap,v],i)=>{
      let y=226+i*97;label(g,cap,104,y,24);g.stroke([[238,y],[649,y]],'#6b8389',1);
      g.stroke([[238,y],[238+v/.52*402*g.ramp(s.t,i*end*.35,i*end*.35+1.0),y]],i===last?'#f1cf8b':'#7ca9bc',9);
      label(g,String(v)+' 回',685,y,28,'left',i===last?'#fbdb96':g.ink);
    });
    formula(g,E.mean,1000,244,62,360);label(g,'平均が有限',1001,364,27,'center');
    label(g,'帰る回数も、ほとんど確実に有限',640,523,29,'center');
  }
  function lottery(g,s){
    formula(g,E.lot,343,295,101,430);label(g,'帰る回数の平均',344,406,23,'center');
    arrow(g,[552,307],[707,307],ink[0],3);
    formula(g,E.inverse,939,284,117,420);
    label(g,'いつか帰る確率',937,401,23,'center');
    g.c.save();const answer=beat(s,/およそ0.34/,.74);g.c.globalAlpha=.26+.74*g.ramp(s.t,answer-.55,answer+.38);
    label(g,'p  ≈  0.3405',938,490,47,'center',ink[2]);g.c.restore();
  }
  function plot(g,s){
    const x=n=>194+842*Math.log(n/2)/Math.log(5000),y=f=>495-f*315;
    for(const f of [0,.25,.5,.75,1]){g.stroke([[194,y(f)],[1054,y(f)]],'#71899288',1);label(g,Math.round(f*100)+'%',166,y(f),18,'right');}
    for(const n of [2,10,100,1000,10000]){g.stroke([[x(n),180],[x(n),495]],'#71899255',1);label(g,n===10000?'1万歩':String(n),x(n),528,18,'center');}
    g.stroke([[194,y(.340537)],[1067,y(.340537)]],'#88c9ea99',1.2,[5,6]);
    for(let d=1;d<=3;d++){
      const third=beat(s,/3次元の線/,.53);
      const draw=d===3?g.ramp(s.t,Math.max(0,third-.3),Math.min(s.duration-.42,third+3.2)):g.ramp(s.t,.17,Math.max(2,third-.33));
      const limit=(graph.length-1)*draw,k=Math.floor(limit);
      const points=graph.slice(0,k+1).map(v=>[x(v[0]),y(v[d])]);
      if(k<graph.length-1){const a=points.at(-1),b=graph[k+1],q=limit-k;points.push([g.lerp(a[0],x(b[0]),q),g.lerp(a[1],y(b[d]),q)]);}
      g.stroke(points,light[d-1],4);const q=points.at(-1);g.ellipse(...q,5,5,light[d-1]);
      label(g,d+'次元',1091,y(graph.at(-1)[d]),24,'left',light[d-1]);
    }
  }
  function border(g,s){
    formula(g,E.border,300,339,117,370);
    label(g,'次元で、級数の性質が変わる',301,479,22,'center');
    arrow(g,[544,344],[1146,344],'#9fb3b1',2);
    for(let i=0;i<3;i++){
      const x=622+i*197;g.ellipse(x,344,10,10,light[i]);label(g,'d = '+(i+1),x,405,30,'center',light[i]);
      label(g,i<2?'発散':'収束',x,454,24,'center');
    }
    g.stroke([[820,328],[820,213]],light[1],2);g.poly([[821,212],[912,228],[821,249]],light[1]);
    label(g,'境目',827,170,24,'center');
  }
  const air=[[[0,0,0],[2,0,0]],[[0,1,0],[2,0,1]],[[1,1,0],[2,1,1]],[[1,1,1],[3,1,1]],[[0,1,1],[3,1,2]],[[0,2,1],[3,0,2]],[[0,2,2],[2,0,2]],[[1,2,2],[2,0,3]]];
  function difference(g,s,sky){
    const data=sky?air:frames.slice(-9),zero=beat(s,/差はほとんど確実に0/,.69);
    const walk=sky?g.ramp(s.t,.2,s.duration*.84):g.ramp(s.t,beat(s,/同じ色のマス/,.29),zero+1.6);
    const f=walk*(data.length-1);
    const i=Math.floor(f),j=Math.min(data.length-1,i+1),q=g.ease(f-i);
    const pair=data[i].map((a,k)=>a.map((v,z)=>g.lerp(v,data[j][k][z],q)));
    let project;
    if(sky){
      project=([x,y,z])=>[195+x*75+y*29,463-y*24-z*72];
      for(let i=0;i<=4;i++){
        g.stroke([project([0,i,0]),project([4,i,0])],'#6f94a2',1);
        g.stroke([project([i,0,0]),project([i,4,0])],'#6f94a2',1);
        for(let j=0;j<=4;j++)g.stroke([project([i,j,0]),project([i,j,3])],'#61818c55',1);
      }
    }else{
      const xy=data.flatMap(v=>v);
      const minX=Math.min(...xy.map(v=>v[0])),minY=Math.min(...xy.map(v=>v[1]));
      const maxX=Math.max(...xy.map(v=>v[0])),maxY=Math.max(...xy.map(v=>v[1]));
      const size=Math.min(52,440/(maxX-minX+3),274/(maxY-minY+3));
      project=([x,y])=>[349+(x-(minX+maxX)/2)*size,340+(y-(minY+maxY)/2)*size];
      for(let x=minX-1;x<=maxX+1;x++)for(let y=minY-1;y<=maxY+1;y++){
        const [xx,yy]=project([x,y]);g.rect(xx-size/2,yy-size/2,size-.5,size-.5,(x+y)%2?'#365b68':'#628887');
      }
    }
    const [a,b]=pair.map(project);arrow(g,a,b,'#f0e6c8',3);
    g.ellipse(...a,8.5,8.5,'#ef8b8e');g.ellipse(...b,7,7,'#80c7f3');
    label(g,'探す側',149,528,22,'left','#efa5a3');label(g,'ルリ',316,528,22,'left','#a2ddff');
    const cx=911,cy=346;g.stroke([[cx-112,cy],[cx+112,cy]],'#8ca6a8',1);
    g.stroke([[cx,cy-92],[cx,cy+86]],'#8ca6a8',1);
    const d=pair[1].map((v,k)=>v-pair[0][k]),xx=cx+d[0]*18+(sky?d[1]*7:0),yy=sky?cy-d[1]*6-d[2]*17:cy+d[1]*18;
    arrow(g,[cx,cy],[xx,yy],'#eddbad',3);g.ellipse(xx,yy,6,6,'#efcd83');label(g,'0',cx-11,cy+19,17,'right');
    formula(g,E.disp,cx,190,41,304);
    label(g,sky?'空では、出会えないこともある':'同じ色のマスから同時に出発',cx,463,22,'center');
    if(!sky)label(g,'出会う確率は 1',cx,516,30,'center','#f0d28c');
  }
  function flatten(g,s){
    const collapse=beat(s,/上下をつぶせば/,.39);
    const u=1-g.ramp(s.t,collapse-.15,collapse+1.65),a=[425,354];
    arrow(g,[195,354],[666,354],ink[0],4);
    arrow(g,[261,444],[571,264],ink[1],4);
    if(u>.012){arrow(g,a,[425,354-159*u],ink[2],4);arrow(g,a,[425,354+134*u],ink[2],4);}
    g.ellipse(...a,6,6,g.ink);label(g,'左右',672,355,23);label(g,'前後',212,464,23);
    label(g,u>.35?'上下':'地面',432,u>.35?160:489,25,'center',ink[2]);
    label(g,'3 次元',936,238,45,'center');arrow(g,[936,293],[936,376],ink[2],3);
    label(g,'2 次元',936,437,48,'center',ink[1]);label(g,'重力が「下」を教える',936,510,23,'center');
  }
  function relay(g,s){
    const call=beat(s,/2人に伝えて/,.15),reply=s.lineStarts?.[1]??s.duration*.45;
    const level=g.clamp((s.t-call+.7)/Math.max(2,reply-call+1.9))*4.8;
    const levels=[[640],[390,890],[254,512,755,1010],[177,323,443,587,689,814],[132,226,396,485,644,732]];
    const parents=[[],[0,0],[0,0,1,1],[0,0,1,1,2,2],[0,0,2,2,4,4]];
    const stopped=[[],[],[3],[1,3,5],[]];
    levels.forEach((xs,k)=>{
      const show=g.ramp(level,k-.2,k+.55);if(!show)return;
      const y=159+k*60;g.c.save();g.c.globalAlpha=show;
      xs.forEach((x,i)=>{
        const col=stopped[k].includes(i)?'#9b9e92':'#b28b45';
        if(k){const xx=levels[k-1][parents[k][i]],yy=y-60;g.stroke([[xx,yy],[g.lerp(xx,x,show),g.lerp(yy,y,show)]],col,1.7);}
        g.ellipse(x,y,8,8,col);g.ellipse(x-4,y-8,2.2,5.8,col,null,1,-.22);g.ellipse(x+3,y-8,2.2,6.6,col,null,1,.26);
      });g.c.restore();
    });
    label(g,'1 本の消滅確率　1/3',314,494,26,'center');
    label(g,'5 本とも途切れる確率',746,472,20,'center');
    formula(g,E.relay,945,516,60,425);
    label(g,'2人に伝える確率　3/4　　　次に伝える人数の平均　1.5人',640,552,21,'center');
  }
  function theorem(g,s){
    label(g,'3次元で、いつか元に戻る確率',640,194,29,'center');
    const named=beat(s,/帰れる確率/,.52);
    g.c.save();g.c.globalAlpha=.48+.52*g.ramp(s.t,named-.5,named+.55);formula(g,E.polya,640,314,111,985);g.c.restore();
    g.stroke([[230,409],[1050,409]],'#bda575',1.4);
    label(g,'3次元以上の単純ランダムウォークは非再帰的',640,482,31,'center','#f0ce89');
    g.feather(1091,491,82,.55);
  }
  const methods={9:table,10:dilution,11:blocks,12:visits,13:lottery,14:plot,18:border,20:(g,s)=>difference(g,s,true),27:(g,s)=>difference(g,s,false),29:flatten,30:relay,51:theorem};
  window.drawRemakeMath=(base,shot,s)=>{
    const dark=darkCuts.has(shot.shot),g=Object.assign(Object.create(base),{dark,ink:dark?'#eee8d0':'#274854'});
    if(!paper){paper=surface(false);navy=surface(true);}
    g.c.drawImage(dark?navy:paper,0,0);
    g.stroke([[84,71],[133,71]],dark?'#d5b275':'#a97747',2.5);
    const title=shot.shot===51?'ポリアの定理　後編':shot.board.title;
    label(g,title,151,73,34,'left');
    g.stroke([[83,119],[1193,119]],dark?'#718c934f':'#b8b7a2',1);
    methods[shot.shot](g,s);
  };
})();
