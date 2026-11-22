(() => {
  'use strict';
  let film;

  function titles(frame, tools) {
    const {ctx, actor, titleCard, line, lerp, phase} = tools;
    const next = frame.shot === 40;
    const card = next
      ? {number:5, first:'青い鳥は、', second:'かえれない', secondSize:86, plate:'dusk'}
      : {number:4, first:'うさぎは', second:'ふえる？ きえる？', secondSize:62, plate:'meadow'};
    card.illustrate = () => {
      if (next) {
        const arc = phase(0,1,frame.p);
        const x = lerp(1114,874,arc), y = 432 - 91*Math.sin(Math.PI*arc);
        actor('blue_bird',x,y,lerp(225,197,arc),5,{
          air:true, angle:-.06 + .11*Math.cos(arc*Math.PI*1.5)
        });
      } else {
        ctx.save();
        const sway=3*Math.sin(frame.t*1.25);
        line([[1152,58],[1144+sway,164]],'#766344',2.8);
        window.seriesActing.lantern(tools,1144+sway,199,30,1,frame.t);
        actor('rabbit',940,548,302,2,{angle:-.012});
        window.seriesActing.lantern(tools,1031,513,41,1,frame.t);
        ctx.restore();
      }
    };
    titleCard(next,card);
  }

  window.episodeScene = {
    colors:{elder:'#837588'},
    async prepare(load) {
      const response = await fetch('/film.json');
      if (!response.ok) throw new Error('Unable to load episode four');
      film = await response.json();
      await Promise.all([window.seriesActing.prepare(load),window.seriesMath.prepare(load,film)]);
    },
    draw(frame,tools) {
      if (frame.shot===5 || frame.shot===40) {
        titles(frame,tools);
        return;
      }
      const shot=film.shots[frame.shot-1];
      if (!window.seriesMath.covers(frame,shot)) window.seriesActing.draw(frame,tools);
      window.seriesMath.draw(frame,tools,shot);
    }
  };
})();
