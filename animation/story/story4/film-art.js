(() => {
  'use strict';

  const ink = '#293144';
  const cream = '#fff3d3';
  const gold = '#ffda81';
  const orange = '#ec9a68';
  const green = '#78bf91';
  const pink = '#ed9eba';
  const blue = '#65bcdc';
  const muted = '#80969a';
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const mix = (a, b, p) => a + (b - a) * p;
  const paintings = {};

  function colorStudy(source, width, filter) {
    const panel = document.createElement('canvas');
    panel.width = width;
    panel.height = Math.round(source.height * width / source.width);
    const brush = panel.getContext('2d');
    brush.filter = filter;
    brush.drawImage(source, 0, 0, panel.width, panel.height);
    return panel;
  }

  window.prepareStoryArt = async function(load) {
    const [clearing, ridge, cottage] = await Promise.all(
      ['festival-clearing', 'moon-ridge', 'cottage'].map(name => load('/story/story4/art/' + name + '.png'))
    );
    paintings.clearing = clearing;
    paintings.ridge = ridge;
    paintings.twilight = colorStudy(clearing, clearing.width, 'grayscale(.57) brightness(.46)');
    const sky = paintings.twilight.getContext('2d');
    sky.fillStyle = '#1b305d75';
    sky.fillRect(0, 0, paintings.twilight.width, paintings.twilight.height);
    for (const [key, filter] of Object.entries({
      cottage: 'saturate(.83) brightness(.90)', cool: 'saturate(.60) brightness(.72)',
      evening: 'saturate(.51) brightness(.54)', unlit: 'saturate(.36) brightness(.42)'
    })) paintings[key] = colorStudy(cottage, 768, filter);
  };

  window.drawStoryBackdrop = function(ctx, shot, state, progress) {
    const villageNight = ['villageEvening', 'relightVillage', 'spareLantern'].includes(shot.effect);
    let plate;
    if (shot.theme === 'night') plate = villageNight ? paintings.twilight : paintings.ridge;
    else if (shot.theme === 'village' || shot.theme === 'dusk') plate = paintings.clearing;
    else return false;
    const zoom = 1.015 + .016 * progress;
    const dx = -(zoom - 1) * (shot.shot % 2 ? 810 : 470);
    let dy = -(zoom - 1) * 340;
    // Arrange the ridge just below the actors' feet, preserving the sky above.
    if (plate === paintings.ridge) dy -= 17;
    ctx.drawImage(plate, dx, dy, 1280 * zoom, 720 * zoom + (plate === paintings.ridge ? 17 : 0));
    if (shot.theme === 'village') {
      ctx.fillStyle = '#503b491e';
      ctx.fillRect(0, 0, 1280, 720);
    }
    const skyScene = plate === paintings.ridge;
    if (skyScene) {
      for (let i = 0; i < 13; i++) {
        ctx.globalAlpha = .22 + .19 * Math.sin(state.t * 1.6 + i * 2);
        const x = (i * 193 + 63) % 1240, y = 25 + (i * 101) % 280;
        ctx.fillStyle = '#fff5d3';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    return true;
  };

  function shape(ctx, points, fill, stroke = ink, width = 2) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function lantern(g, x, y, size, lit, t = 0) {
    const {ctx, box, line} = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    const flicker = .92 + .08 * Math.sin(t * 5 + x / 20);
    if (lit) {
      const glow = ctx.createRadialGradient(0, 3, 5, 0, 3, 54);
      glow.addColorStop(0, `rgba(255,198,100,${.62 * flicker})`);
      glow.addColorStop(1, 'rgba(255,198,100,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-54, -51, 108, 108);
    }
    line(0, -35, 0, -24, '#69576a', 2.5);
    ctx.beginPath();
    ctx.arc(0, -16, 9, Math.PI, 2 * Math.PI);
    ctx.strokeStyle = lit ? '#c89e7a' : '#655870';
    ctx.lineWidth = 2;
    ctx.stroke();
    box(-17, -16, 34, 33, 7, lit ? '#f3ae58' : '#414252', '#312b43');
    box(-10, -13, 20, 27, 5, lit ? '#ffe294' : '#4c4b5d');
    if (lit) {
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.bezierCurveTo(-8, 8, -3, 2, 1, -5 - flicker * 2);
      ctx.bezierCurveTo(0, 3, 8, 9, 0, 11);
      ctx.fillStyle = '#fff8c6';
      ctx.fill();
    }
    line(-17, -16, 17, -16, '#503c56', 4);
    line(-15, 17, 15, 17, '#503c56', 4);
    ctx.restore();
  }

  function house(g, x, y, size, lit, t, shutter = false, night = false) {
    const {ctx, box, line} = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.fillStyle = '#372f493b';
    ctx.beginPath();
    ctx.ellipse(5, 25, 55, 7, 0, 0, 2 * Math.PI);
    ctx.fill();
    const sprite = night ? (lit ? paintings.evening : paintings.unlit) :
      (lit ? paintings.cottage : paintings.cool);
    ctx.drawImage(sprite, -72, -69, 144, 96);
    if (lit) {
      const glow = ctx.createRadialGradient(-24, -5, 4, -24, -5, 32);
      glow.addColorStop(0, '#ffbc5e80');
      glow.addColorStop(1, '#ffbc5e00');
      ctx.fillStyle = glow;
      ctx.fillRect(-57, -38, 66, 66);
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        ctx.fillStyle = row === 2 ? '#ffd380' : '#ffe6a1';
        ctx.fillRect(-35.2 + col*8.3, -15.7 + row*7.45, 6.4, 5.8);
      }
    }
    if (shutter) {
      const a = Math.sin(t * 19) * .15;
      ctx.save();
      ctx.translate(-36, -16);
      ctx.rotate(a);
      box(-10, -1, 10, 23, 1.3, '#976f54', '#503d37');
      line(-8, 5, -2, 5, '#624839', 1);
      line(-8, 16, -2, 16, '#624839', 1);
      ctx.restore();
    }
    lantern(g, 42, -12, .48, lit, t);
    ctx.restore();
  }

  function village(g, s, ending) {
    const {ctx, line, circle} = g;
    const colors = [pink, gold, blue, green];
    for (let i = 0; i < 22; i++) {
      const x = 43 + i * 57;
      const y = 163 + Math.sin(i / 4) * 33;
      const next = 163 + Math.sin((i + 1) / 4) * 33;
      line(x, y, x + 57, next, '#e6b08b', 1.5);
      const drag = Math.sin(s.t * 3 + i) * 5;
      shape(ctx, [[x, y], [x + 23, (next + y) / 2], [x + 10 + drag, y + 22]], colors[i % 4], null);
    }
    const startingHomes = new Set([0, 2, 5, 7, 10]);
    const relit = [1, 3, 4, 6, 8, 9, 11];
    for (let i = 0; i < 12; i++) {
      const x = 134 + (i % 6) * 201 + (i > 5 ? 26 : 0);
      const depth = (i % 6) / 5;
      const scale = i < 6 ? .96 : 1.16;
      const ground = i < 6 ? mix(401, 324, depth) : mix(488, 422, depth);
      const y = ground - 24 * scale;
      const lit = startingHomes.has(i) || (ending && relit.indexOf(i) < Math.floor(g.progress * 9));
      house(g, x, y, scale, lit, s.t, false, ending || s.shot === 26);
      if (lit && ending) circle(x - 31, y + 32, 2 + (i % 3), '#fdce85');
    }
  }

  function coin(g, x, y, r, leaf, flip = 1, golden = false) {
    const {ctx, circle, line} = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Math.max(.09, Math.abs(flip)), 1);
    circle(3, 5, r, '#233946');
    circle(0, 0, r, golden ? '#e6ad55' : (leaf ? '#6bc798' : '#ea9b6a'), golden ? '#fff0a0' : cream);
    circle(0, 0, r * .83, null, golden ? '#bd854e' : '#f3cfae');
    if (leaf) {
      for (const [angle, length] of [[-.73, .62], [.07, .82], [.84, .65]]) {
        ctx.save();
        ctx.translate(0, r * .18);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-r * .28, -r * length * .54, 0, -r * length);
        ctx.quadraticCurveTo(r * .26, -r * length * .62, 0, 0);
        ctx.fillStyle = '#36775b';
        ctx.fill();
        line(0, 0, 0, -r * length * .72, '#a3d68a', .032*r);
        ctx.restore();
      }
      line(0, .14*r, -.10*r, .51*r, '#387956', .09*r);
    } else {
      shape(ctx, [[-.28*r, -.28*r], [.18*r, -.31*r], [.31*r, -.14*r], [-.14*r, .62*r], [-.32*r, .05*r]], '#e77e45', '#915338');
      line(-.12*r, -.28*r, -.19*r, -.48*r, '#407954', .065*r);
      line(-.11*r, -.28*r, .02*r, -.51*r, '#407954', .065*r);
      line(-.27*r, -.05*r, -.08*r, -.01*r, '#9c5239', .045*r);
      line(.06*r, .12*r, .17*r, .14*r, '#9c5239', .04*r);
    }
    ctx.restore();
  }

  function rabbitMark(g, x, y, r, color = pink) {
    const {ctx, circle} = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.fillStyle = color;
    [-.29, .29].forEach((dx) => {
      ctx.beginPath();
      ctx.ellipse(dx, -.56, .2, .51, dx * .55, 0, Math.PI * 2);
      ctx.fill();
    });
    circle(0, 0, .64, color);
    circle(-.23, -.02, .069, ink);
    circle(.23, -.02, .069, ink);
    ctx.restore();
  }

  function branching(g, mode) {
    const {line, circle, text} = g;
    const graphs = {
      frogTree: [[0], []],
      bearTree: [[0], [-1, 1], [-1.5, -.5, .5, 1.5], [-1.75, -1.25, -.75, -.25, .25, .75, 1.25, 1.75], []],
      chickTree: [[0], [-.6, .6], [-.85, -.35], [-.59, -.11], [-.84, -.34]],
      meanTree: [[0], [-.95, .95], [-1.35, -.55, .55, 1.35]],
    };
    const levels = graphs[mode];
    const center = 466;
    const y0 = 215;
    const dy = levels.length > 3 ? 63 : 104;
    const thresholds = mode === 'bearTree' ? [0, .05, .10, .16, .71] :
      mode === 'frogTree' ? [0, .33] : levels.map((_, i) => i * .19);
    const step = thresholds.filter((threshold) => g.progress >= threshold).length;
    for (let row = 1; row < step; row++) {
      const children = levels[row];
      const parents = levels[row - 1];
      const y = y0 + row * dy;
      if (!children.length) {
        parents.forEach((x) => {
          const px = center + 106*x;
          line(px, y - dy + 11, px, y - 24, muted, 2);
          line(px - 6, y - 16, px + 6, y - 4, orange, 3);
          line(px + 6, y - 16, px - 6, y - 4, orange, 3);
        });
        text('0匹', center, y + 15, 23, cream, 'center');
      }
      children.forEach((x, i) => {
        const parent = mode === 'chickTree' && row > 1 ? (row === 3 ? 1 : 0) : Math.floor(i / 2);
        line(center + 106*parents[parent], y - dy + 10, center + 106*x, y - 10, cream, 2);
      });
    }
    for (let row = 0; row < step; row++) {
      const y = y0 + row * dy;
      levels[row].forEach((x) => {
        rabbitMark(g, center + 106*x, y, 17, cream);
        if (mode === 'meanTree') text('平均1匹', center + 106*x, y + 28, 14, gold, 'center');
      });
      text(`第${row}世代`, 220, y + 4, 17, cream);
    }
    if (mode === 'frogTree') coin(g, 575, 344, 25, false, Math.cos(g.progress * 8));
    if (mode === 'bearTree' && step === 5) circle(center, y0 + 3*dy, 3, orange);
  }

  function extinctionTree(g) {
    const {text, box, line} = g;
    rabbitMark(g, 455, 215, 26);
    line(455, 232, 335, 305, cream);
    line(455, 232, 572, 305, cream);
    coin(g, 337, 293, 24, false);
    coin(g, 573, 293, 24, true);
    text('裏　子ども0匹', 334, 340, 20, orange, 'center');
    text('表　子ども2匹', 571, 340, 20, green, 'center');
    text('ここで絶える', 334, 409, 21, cream, 'center');
    line(571, 356, 509, 401, cream, 2);
    line(571, 356, 634, 401, cream, 2);
    [509, 634].forEach((x) => {
      box(x - 52, 396, 104, 89, 8, '#325b57', '#b6d0b8');
      rabbitMark(g, x, 425, 18, cream);
      text('絶える確率 q', x, 463, 15, gold, 'center');
    });
  }

  function cobweb(g, supercritical) {
    const {ctx, text, line, circle, progress} = g;
    const [left, bottom, width, height] = [268, 494, 390, 270];
    const xp = (u) => left + width*u;
    const yp = (v) => bottom - height*v;
    const intercept = supercritical ? .25 : .5;
    const target = supercritical ? 1/3 : 1;
    const f = (u) => intercept + (1 - intercept)*u*u;
    line(left, bottom, xp(1.04), bottom, '#b4d8cb', 2);
    line(left, bottom, left, yp(1.05), '#b4d8cb', 2);
    line(xp(.0), yp(.0), xp(1), yp(1), cream, 2);
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const u = i / 72;
      if (i === 0) ctx.moveTo(xp(u), yp(f(u)));
      else ctx.lineTo(xp(u), yp(f(u)));
    }
    ctx.strokeStyle = orange;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    text('y = f(s)', 287, yp(f(.1)) - 15, 18, orange);
    text('y = s', 595, yp(.86) + 19, 18, cream);
    text('0', left - 12, bottom + 18, 17, cream, 'center');
    text('1', xp(1), bottom + 20, 17, cream, 'center');
    text('1', left - 15, yp(1) + 3, 17, cream, 'center');
    text('s', xp(1.04) + 8, bottom + 6, 19, cream);
    text('y', left, yp(1.05) - 7, 19, cream, 'center');
    if (supercritical) {
      ctx.save();
      ctx.setLineDash([4, 6]);
      line(xp(target), yp(target), xp(target), bottom, muted, 1);
      ctx.restore();
      text('⅓', xp(target), bottom + 20, 18, gold, 'center');
      circle(xp(1), yp(1), 4, cream);
    }
    const max = supercritical ? 7 : 35;
    const travel = (clamp((progress - .12) / .69) ** (supercritical ? 1 : 2)) * max;
    let u = 0;
    for (let k = 0; k < Math.ceil(travel); k++) {
      const v = f(u);
      const segment = Math.min(1, travel - k);
      line(xp(u), yp(u), xp(u), yp(mix(u, v, clamp(segment * 2))), gold, 3);
      if (segment > .5) line(xp(u), yp(v), xp(mix(u, v, 2*segment - 1)), yp(v), gold, 3);
      u = v;
    }
    circle(xp(target), yp(target), 6 + 3 * clamp((progress - .78) * 4), '#f38f82', cream);
  }

  function worlds(g) {
    const {box, circle, text, progress} = g;
    const active = new Map([[4, 12], [17, 12], [26, 14], [38, 12], [51, 12], [65, 14], [72, 12], [97, 12]]);
    const x0 = 245;
    const y0 = 196;
    for (let i = 0; i < 100; i++) {
      const x = x0 + (i % 10)*40;
      const y = y0 + Math.floor(i / 10)*28;
      const living = (progress > .16) && active.get(i);
      box(x, y, 34, 22, 3, living ? '#ecc08c' : '#547476');
      for (let j = 0; j < (living || 0); j++) {
        circle(x + 4.7 + (j % 7)*4.05, y + 7 + Math.floor(j / 7)*8, 1.55, '#694454');
      }
    }
    text('92の世界で絶滅', x0, 500, 17, cream);
    text('8の世界に計100匹（例）', x0 + 391, 500, 17, gold, 'right');
  }

  function probabilityLanterns(g, s) {
    const {text, box} = g;
    const list = [[1, 97], [10, 53], [30, 25], [100, 9]];
    const current = Math.min(3, Math.floor(g.progress * 4));
    const candles = [5, 4, 2, 1][current];
    text('ひとつの例', 640, 195, 21, cream, 'center');
    for (let i = 0; i < 5; i++) lantern(g, 400 + 121*i, 288, 1.5, i < candles, s.t);
    for (let i = 0; i < list.length; i++) {
      const [n, probability] = list[i];
      const x = 306 + 191*i;
      box(x, 376, 164, 99, 13, current === i ? '#775770' : '#26354b', current === i ? gold : '#566480');
      text(`第${n}世代`, x + 82, 413, 19, cream, 'center');
      text(`${probability}%`, x + 82, 453, 31, current === i ? gold : cream, 'center');
    }
  }

  function nextEpisode(g, s) {
    const {ctx, line, circle, progress} = g;
    for (let y = 210; y <= 520; y += 62) line(85, y, 1195, y, '#e1edf1', 2);
    for (let x = 133; x <= 1150; x += 90) line(x, 156, x, 550, '#e1edf1', 2);
    const x = 490 + Math.floor(progress * 4)*90;
    const y = 433 - Math.floor(progress * 3)*62;
    for (let i = 0; i <= Math.floor(progress * 4); i++) {
      circle(490 + i*90, 433 - Math.floor(i * .75)*62, 5, '#76bfd6');
    }
    g.sprite('blue_bird', x, y, .34, 3, s);
    dice(g, 220 + progress * 165, 500, 30, 1, progress * 8, cream);
    ctx.lineCap = 'round';
  }

  function dice(g, x, y, size, value, rotation, color) {
    const {ctx, box, circle} = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    box(-size/2, -size/2, size, size, .16*size, color, '#6d5e70');
    const d = .23*size;
    const pips = value === 4 ? [[-d, -d], [d, -d], [-d, d], [d, d]] : [[0, 0]];
    pips.forEach(([dx, dy]) => circle(dx, dy, .061*size, ink));
    ctx.restore();
  }

  const art = {
    villageEvening: (g, s) => village(g, s, false),
    relightVillage: (g, s) => village(g, s, true),
    emptyHouse(g, s) {
      house(g, 771, 434, 3.7, false, s.t, true);
      g.line(954, 352, 1003, 348, cream, 2);
      g.line(953, 367, 1012, 367, cream, 2);
    },
    scroll(g) {
      const {box, line, text, progress} = g;
      box(448, 181, 375, 322, 19, '#f4dbac', '#974d56');
      box(427, 185, 22, 303, 9, '#c98775', '#975b70');
      box(823, 185, 22, 303, 9, '#c98775', '#975b70');
      text('うさぎの里　家系図', 636, 214, 21, '#62465a', 'center');
      for (let i = 0; i < 9; i++) {
        const x = 475 + i*39.5;
        const y = 251 + (i % 3)*8;
        rabbitMark(g, x, y, 11, '#d08a80');
        line(x, y + 6, x, 328 + (i % 4)*20, '#9d6a7b', 1.6);
        for (let n = 0; n < (i % 3 === 0 ? 2 : 1); n++) {
          const x2 = x + (n ? 13 : -7);
          line(x, 321 + (i % 4)*20, x2, 359, '#9d6a7b', 1.6);
          line(x2, 359, x2, (i % 4 === 1) ? 455 : 374 + (i % 3)*18, '#9d6a7b', 1.6);
        }
        if (i % 4 !== 1 && progress > i / 12) {
          const end = 374 + (i % 3)*18;
          text('×', x - 7, end + 13, 16, '#895976', 'center');
        }
      }
    },
    title4(g) {
      const {ctx, line, text, progress} = g;
      const veil = ctx.createLinearGradient(0, 720, 1170, 90);
      veil.addColorStop(0, '#142331fa');
      veil.addColorStop(.38, '#1f2b37f0');
      veil.addColorStop(.75, '#39253992');
      veil.addColorStop(1, '#422b3418');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, 1280, 720);
      const rise = 9 * Math.max(0, 1 - progress * 4) ** 2;
      text('ほとんど確実に ともだち', 112, 125, 25, '#fff3d9');
      line(114, 208, 169, 208, '#f5c579', 2);
      text('第 4 話', 187, 208, 24, '#ffdb98');
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.font = '81px "Yu Mincho", "UD Digi Kyokasho N-R", serif';
      ctx.fillStyle = '#fff4da';
      ctx.fillText('うさぎは', 105, 318 + rise);
      ctx.fillText('ふえる？ きえる？', 103, 432 + rise, 760);
      const settle = clamp(progress / .38);
      const dx = mix(933, 1000, settle);
      const dy = 386 - Math.sin(Math.PI * settle) * 57;
      ctx.save();
      ctx.shadowColor = '#513827'; ctx.shadowBlur = 15; ctx.shadowOffsetY = 5;
      dice(g, dx, dy, 95, 4, (settle - 1) * 2 * Math.PI - .13, '#fbe8bb');
      ctx.restore();
      line(112, 552, 385 + progress * 19, 552, '#e7c88ca6', 1.6);
    },
    twoCoins(g) {
      coin(g, 360, 333, 67, true, 1);
      coin(g, 567, 333, 67, false, 1);
      g.text('表　2匹', 360, 438, 25, green, 'center');
      g.text('裏　0匹', 567, 438, 25, orange, 'center');
    },
    goldCoins(g) {
      coin(g, 360, 333, 67, true, 1, true);
      coin(g, 567, 333, 67, false, 1, true);
      g.text('表　2匹', 360, 438, 25, green, 'center');
      g.text('裏　0匹', 567, 438, 25, orange, 'center');
    },
    game(g, s) {
      const {box, text} = g;
      box(216, 348, 843, 94, 25, '#ba826c', '#654a60');
      box(236, 362, 806, 61, 13, '#e2b38c', '#955f69');
      [386, 630, 875].forEach((x, i) => {
        coin(g, x, 367 - 19*Math.sin(s.t * Math.PI + i), 27, i === 1, Math.cos(s.t * 4 + i));
      });
      text('家系ゲーム', 640, 315, 30, cream, 'center');
    },
    lookingUp(g, s) {
      const {circle} = g;
      for (let i = 0; i < 14; i++) circle(110 + i*83, 113 + ((i*19) % 96), (1 + (i % 3))*2.5 + Math.sin(s.t * 3 + i), cream);
    },
    meanTree: (g) => branching(g, 'meanTree'),
    frogTree: (g) => branching(g, 'frogTree'),
    bearTree: (g) => branching(g, 'bearTree'),
    chickTree: (g) => branching(g, 'chickTree'),
    probabilityLanterns,
    oneLantern(g, s) {
      lantern(g, 640, 325, 2.5, true, s.t);
      for (let i = 0; i < 8; i++) {
        const reveal = clamp((g.progress - .05*i) * 4);
        const x = 640 + Math.sin((i - 3.5) * .24) * 186 * reveal;
        const y = 320 - (53 + (i % 3) * 34) * reveal;
        g.line(640, 299, x, y, '#bf916b', 1.5);
        lantern(g, x, y, .55 * Math.max(.01, reveal), true, s.t);
      }
    },
    extinctionTree,
    critical: (g) => cobweb(g, false),
    supercritical: (g) => cobweb(g, true),
    unlitLantern: (g, s) => lantern(g, 425, 318, 2.4, false, s.t),
    fallenStaff(g) {
      const drop = clamp((g.progress - .04) / .27);
      const swing = drop * drop;
      const bounce = Math.sin(Math.PI * clamp((g.progress - .31) / .14)) * 5;
      g.ctx.save();
      g.ctx.translate(mix(727, 773, swing), mix(528, 569, swing) - bounce);
      g.ctx.rotate(mix(1.38, .04, swing));
      g.line(-46, 0, 46, 0, '#513e31', 10);
      g.circle(-46, 0, 6.05, '#63452c');
      g.ctx.restore();
    },
    question(g) {
      g.box(348, 222, 151, 103, 35, '#efe0c7', '#ad7d8a');
      g.text('？', 424, 282, 49, '#66465f', 'center');
    },
    worlds,
    carrotGarden(g, s) {
      const {ctx, box, line} = g;
      for (let row = 0; row < 3; row++) {
        const x = 272 - 65*row;
        const y = 354 + 66*row;
        box(x, y, 738 + 130*row, 35 + 10*row, 19, '#9e725e', '#bd8b69');
        for (let i = 0; i < 9; i++) {
          const height = (21 + 4*row) * clamp((g.progress - .026*i + .12) * 2.3);
          const cx = x + 56 + (76 + 14*row)*i;
          shape(ctx, [[cx - 5, y + 5], [cx + 7, y + 5], [cx, y + 16]], '#e79851', '#a56355', 1);
          line(cx, y + 6, cx - height*.5, y + 6 - height, '#6aba7e', 3);
          line(cx, y + 6, cx + height*.46, y + 6 - height, '#94c981', 3);
        }
      }
      ctx.save();
      ctx.setLineDash([11, 7]);
      line(68, 455, 264, 371, blue, 6 + 2*Math.sin(s.t * 10));
      ctx.restore();
    },
    threeLanterns(g, s) {
      g.box(500, 143, 280, 50, 25, '#263044e8', '#c29b7d');
      g.text('3回に2回は続く', 640, 170, 25, cream, 'center');
      for (let i = 0; i < 3; i++) lantern(g, 435 + 203*i, 263, 1.52, i !== 1, s.t);
    },
    fiveFamilies(g, s) {
      for (let i = 0; i < 5; i++) {
        const x = 260 + 97*i;
        lantern(g, x, 324, 1.37, true, s.t);
        g.text('⅓', x, 396, 26, gold, 'center');
      }
      g.text('どの家系も絶える確率は3分の1', 454, 461, 19, cream, 'center');
    },
    spareLantern(g, s) {
      lantern(g, 382, 485 + 5*Math.sin(s.t * 3), 1.19, true, s.t);
      house(g, 1005, 336, 1.16, true, s.t, false, true);
      house(g, 1127, 336, 1.05, true, s.t, false, true);
    },
    fourDays(g, s) {
      for (let i = 0; i < 4; i++) g.line(535 + 27*i, 531, 517 + 27*i, 563, '#ebac82', 4);
      art.lookingUp(g, s);
    },
    feather(g) {
      const {ctx, line, progress} = g;
      const fall = clamp(progress / .105);
      const x = 746 + Math.sin(fall * Math.PI * 4) * (1 - fall) * 69;
      const y = mix(47, 213, fall);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(fall * 8) * .61 - .48);
      shape(ctx, [[0, 29], [-11, 4], [-7, -19], [4, -39], [13, -24], [14, -5]], '#558fce', '#c1eff4', 1.5);
      line(0, 30, 4, -33, '#c1eff4', 1.4);
      ctx.restore();
    },
    next5: nextEpisode,
  };

  window.drawStoryArt = function(g, shot, s) {
    const draw = art[shot.board?.diagram ?? shot.effect];
    if (draw) {
      g.ctx.save();
      draw(g, s);
      g.ctx.restore();
    }
  };
})();
