/* Episode five uses the original paper-theatre puppets at model-sheet scale. */
(() => {
  'use strict';

  window.story5PaperActors = (g, s) => {
    const ctx = g.ctx;
    const model = role => role === 'elder' ? 'rabbit' : role;

    function pinwheel(w, h, pose, broken) {
      const hub = ({1:.536, 2:.54, 4:.50, 10:.59, 15:.44, 16:.48})[pose] ?? .50;
      ctx.save();
      ctx.translate((hub-.5)*w, -h+.023*h);
      const angle = broken ? .33 : s.t*14.6;
      for (let i=0; i<(broken ? 1 : 2); i++) {
        const phase=angle+i*Math.PI;
        ctx.save();
        // A horizontal rotor appears as a shallow ellipse seen from the ground.
        ctx.transform(Math.cos(phase), .13*Math.sin(phase), -Math.sin(phase), .13*Math.cos(phase), 0, 0);
        g.poly([[0,-.045*w],[.47*w,-.11*w],[.54*w,-.04*w],[.53*w,.07*w],[.13*w,.07*w],[0,.02*w]],
          '#d4a968','#6a5740',Math.max(1,w*.015));
        ctx.restore();
      }
      g.oval(0,0,.038*w,.014*h,'#b87d45','#62513f',Math.max(1,w*.01));
      ctx.restore();
    }

    function feather(w, h, pose) {
      ctx.save();
      ctx.translate((pose===2?.045:.0)*w,-.955*h);
      ctx.rotate(-.33+Math.sin(s.t*2.4)*.047);
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.bezierCurveTo(.006*w,-.045*h,.11*w,-.12*h,.31*w,-.147*h);
      ctx.quadraticCurveTo(.31*w,-.075*h,.195*w,-.044*h);
      ctx.lineTo(.218*w,-.066*h);
      ctx.quadraticCurveTo(.14*w,-.016*h,0,0);
      ctx.fillStyle='#5ca9c2';ctx.fill();
      ctx.lineWidth=Math.max(1.3,w*.011);ctx.strokeStyle='#304c62';ctx.stroke();
      g.line([[-.014*w,.018*h],[.08*w,-.034*h],[.25*w,-.118*h]],'#d6e4cf',Math.max(1.2,w*.009));
      ctx.restore();
    }

    function elderDetails(w,h,pose) {
      const dir=pose===7?-1:1, x=pose===1?0:.15*w*dir;
      ctx.save();
      ctx.translate(x,-h*.375);
      ctx.beginPath();
      ctx.moveTo(-w*.11,0);ctx.quadraticCurveTo(-w*.07,h*.033,-w*.035,h*.030);
      ctx.lineTo(.006*w,.065*h);ctx.quadraticCurveTo(.072*w,.043*h,.125*w,-.007*h);
      ctx.quadraticCurveTo(.012*w,.016*h,-.11*w,0);ctx.closePath();
      ctx.fillStyle='#e9dfc6';ctx.fill();ctx.strokeStyle='#887659';ctx.lineWidth=Math.max(1,h*.008);ctx.stroke();
      ctx.restore();
      g.line([[.32*w*dir,-.35*h],[.41*w*dir,-.40*h],[.455*w*dir,-.376*h],[.475*w*dir,-.017*h]],
        '#785d40',Math.max(2.4,h*.021));
    }

    // Standing height fixes the magnification for every pose, including lying and jumping.
    function portrait(role,x,floor,height,pose=1,opt={}) {
      const puppet=model(role);
      const walk=Number(opt.walk)||0;
      const step=s.t*(opt.tempo||6.3)+(role==='blue_bird'?.8:0);
      const lift=walk*Math.abs(Math.sin(step))*height*.014;
      let details=opt.detail;
      if (role==='elder'||opt.propeller||opt.feather) {
        details=(w,h)=>{
          if(role==='elder')elderDetails(w,h,pose);
          if(opt.propeller)pinwheel(w,h,pose,opt.propeller==='broken');
          if(opt.feather)feather(w,h,pose);
          if(opt.detail)opt.detail(w,h);
        };
      }
      ctx.save();
      if(opt.alpha!==undefined)ctx.globalAlpha*=opt.alpha;
      g.actor(puppet,x,floor-lift-(opt.lift||0),height,pose,{
        ...opt,voiceRole:opt.voiceRole||role,shadowless:opt.shadowless||opt.noShadow,
        angle:(opt.angle||0)+walk*Math.sin(step)*.038,detail:details
      });
      ctx.restore();
    }

    function actor(role,x,floor,zoom,pose=1,opt={}) {
      portrait(role,x,floor,g.modelHeight(model(role))*zoom,pose,opt);
    }
    function ground(role,x,floor,zoom,pose=1,opt={}) {
      const horizon=opt.horizon??280;
      const depth=(floor-horizon)/(570-horizon);
      actor(role,x,floor,Math.max(.09,depth)*zoom,pose,opt);
    }
    function flight(x,floor,height,direction=1,opt={}) {
      portrait('blue_bird',x,floor,height,direction<0?5:3,{...opt,air:true});
    }

    function hug(x,floor,zoom,side=1) {
      // The near wing passes in front of Ruri, the far wing stays behind her.
      const sway=Math.sin(s.t*1.55)*1.4;
      const settle=g.phase(0,.16,s.p);
      const gap=8*(1-settle);
      ctx.save();ctx.translate(x,floor);ctx.scale(side<0?-zoom:zoom,zoom);
      actor('penguin',-42+sway,0,1,10,{angle:.045+.025*settle});
      actor('blue_bird',25+gap+sway,1.5,1,7,{angle:-.11,shadowless:true});
      const reach=19+6*settle;
      ctx.save();ctx.translate(sway,-38);
      ctx.beginPath();ctx.moveTo(-44,-17);
      ctx.bezierCurveTo(-41,-27,-24,-20,-9,-11);
      ctx.quadraticCurveTo(8,-7,reach,-10);
      ctx.bezierCurveTo(reach+7,-9,reach+6,-4,reach+2,-1);
      ctx.bezierCurveTo(9,6,-15,8,-31,-1);ctx.quadraticCurveTo(-39,-4,-44,-17);
      ctx.fillStyle='#090a08';ctx.fill();ctx.strokeStyle='#141410';ctx.lineWidth=1.7;ctx.stroke();
      ctx.restore();ctx.restore();
    }

    function mat(x=640,y=550,width=1120) {
      const zoom=width/1120;
      ctx.save();ctx.translate(x,y);ctx.scale(zoom,zoom);ctx.translate(-640,-550);
      g.linen();ctx.restore();
    }
    function pancake(x,y,width) { g.prop('pancake',x,y,width); }
    return {actor,ground,portrait,flight,hug,mat,pancake,die:g.die};
  };
})();
