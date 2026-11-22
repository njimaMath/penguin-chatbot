/* Time-addressable stage shared by the last three episodes. */
(() => {
  'use strict';

  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', {alpha: false});
  const W = canvas.width, H = canvas.height;
  const sans = 'Meiryo, "Yu Gothic", sans-serif';
  const titleFace = '"UD Digi Kyokasho N-R", "Yu Mincho", serif';
  const cream = '#fff3da', gold = '#f2c47b', dark = '#142b36';
  const cast = {}, plates = {}, math = new Map();
  const scenery = new Map();
  const roles = ['chick', 'penguin', 'rabbit', 'frog', 'bear', 'blue_bird'];
  const color = {
    chick: '#ffe48a', penguin: '#d9e7f4', rabbit: '#ffd4e2', frog: '#d5e9a1',
    bear: '#ffd098', blue_bird: '#a9e5fa', elder: '#f5dce2', children: '#ffd4e2', chorus: '#f1dd9b'
  };
  const mouthAnchor = {
    chick: [[.508,.466],[.659,.453],[.249,.460]], penguin: [[.635,.484],[.756,.466],[.209,.466]],
    rabbit: [[.500,.578],[.705,.566],[.365,.568]], frog: [[.503,.378],[.625,.360],[.400,.378]],
    bear: [[.500,.510],[.660,.527],[.370,.531]], blue_bird: [[.503,.374],[.780,.365],[.273,.384]]
  };
  let film, vignette;

  function image(path) {
    return new Promise((resolve, reject) => {
      const result = new Image();
      result.onload = () => resolve(result);
      result.onerror = () => reject(new Error('Cannot open ' + path.slice(0, 90)));
      result.src = path;
    });
  }

  // Measure every pose in the same intrinsic pixels as its model sheet.
  function crop(source) {
    const buffer = document.createElement('canvas');
    buffer.width = source.width;
    buffer.height = source.height;
    const painter = buffer.getContext('2d');
    painter.drawImage(source, 0, 0);
    const pixels = painter.getImageData(0, 0, source.width, source.height).data;
    let left = source.width, right = 0, top = source.height, bottom = 0;
    for (let y = 0; y < source.height; y++) {
      for (let x = 0; x < source.width; x++) {
        if (pixels[(y * source.width + x) * 4 + 3] < 128) continue;
        left = Math.min(x, left); right = Math.max(x, right);
        top = Math.min(y, top); bottom = Math.max(y, bottom);
      }
    }
    const result = document.createElement('canvas');
    result.width = right - left + 1;
    result.height = bottom - top + 1;
    result.getContext('2d').drawImage(source, left, top, result.width, result.height,
                                     0, 0, result.width, result.height);
    return result;
  }

  async function prepareMath() {
    await MathJax.startup.promise;
    const expressions = new Set(film.shots.flatMap(shot => (shot.board?.rows || [])
      .flatMap(row => Array.from(row.matchAll(/\$([^$]+)\$/g), match => match[1]))));
    await Promise.all([...expressions].map(async expr => {
      const output = MathJax.tex2svg(expr, {display: true});
      const svg = output.querySelector('svg');
      if (!svg || output.querySelector('mjx-merror, [data-mml-node="merror"]')) {
        throw new Error('MathJax could not typeset ' + expr);
      }
      const [,, width, height] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
      svg.setAttribute('width', Math.ceil(width / 12));
      svg.setAttribute('height', Math.ceil(height / 12));
      const xml = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, cream);
      math.set(expr, {image: await image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)),
                      width: width / 1000, height: height / 1000});
    }));
  }

  window.prepareFilm = async function () {
    film = await (await fetch('/film.json')).json();
    const loads = [];
    for (const role of roles) {
      cast[role] = {};
      for (let pose = 1; pose <= (role === 'penguin' ? 16 : 8); pose++) {
        loads.push(image(`/characters/${role}/${String(pose).padStart(2, '0')}.png`)
          .then(source => { cast[role][pose] = crop(source); }));
      }
    }
    for (const plate of ['meadow', 'coast', 'dusk']) {
      loads.push(image(`/production/art/${plate}.png`).then(source => { plates[plate] = source; }));
    }
    for (const path of new Set(Object.values(film.scenery || {}))) {
      loads.push(image(path).then(source => scenery.set(path, source)));
    }
    await Promise.all([...loads, prepareMath(), document.fonts.ready, window.prepareStoryArt?.(image)]);
    vignette = ctx.createRadialGradient(640, 332, 268, 640, 332, 780);
    vignette.addColorStop(0, '#102c3b00');
    vignette.addColorStop(1, '#11203549');
    return true;
  };

  function text(value, x, y, size = 24, fill = cream, align = 'left', maxWidth) {
    ctx.font = `${size}px ${sans}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    ctx.fillStyle = fill;
    ctx.fillText(String(value), x, y, maxWidth);
  }

  function box(x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }

  function line(x1, y1, x2, y2, stroke, width = 3) {
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineCap = 'round'; ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke();
  }

  function oval(x, y, rx, ry, fill, stroke) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }

  function circle(x, y, radius, fill, stroke) {
    oval(x, y, radius, radius, fill, stroke);
  }

  function polygon(points, fill) {
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }

  function gradient(top, bottom) {
    const paint = ctx.createLinearGradient(0, 0, 0, H);
    paint.addColorStop(0, top);
    paint.addColorStop(1, bottom);
    ctx.fillStyle = paint;
    ctx.fillRect(0, 0, W, H);
  }

  function cloud(x, y, unit, paint) {
    oval(x, y, 93 * unit, 18 * unit, paint);
    oval(x - 35 * unit, y - 10 * unit, 44 * unit, 21 * unit, paint);
    oval(x + 16 * unit, y - 19 * unit, 41 * unit, 29 * unit, paint);
    oval(x + 53 * unit, y - 5 * unit, 41 * unit, 17 * unit, paint);
  }

  function background(shot, progress, s, number) {
    const theme = shot.theme;
    const painting = scenery.get(film.scenery?.[shot.backdrop || theme]);
    if (painting) {
      // Crop to fill. A slow camera move keeps the artwork continuous at any seek time.
      const ease = progress * progress * (3 - 2 * progress);
      const scale = Math.max(W / painting.width, H / painting.height);
      const zoom = 1.045 + (number % 3) * .035 + .035 * ease;
      const width = painting.width * scale * zoom, height = painting.height * scale * zoom;
      const track = number % 2 ? .12 + .64 * ease : .85 - .58 * ease;
      ctx.drawImage(painting, (W - width) * track, (H - height) * (.46 + .15 * ease), width, height);
      if (theme === 'fog') {
        const mist = ctx.createLinearGradient(0, 200, 0, 620);
        mist.addColorStop(0, 'rgba(219,230,239,.10)');
        mist.addColorStop(.44, 'rgba(219,230,239,.48)');
        mist.addColorStop(1, 'rgba(219,230,239,.07)');
        ctx.fillStyle = mist;
        ctx.fillRect(0, 0, W, H);
      }
    } else if (theme === 'sky' || theme === 'fog') {
      const foggy = theme === 'fog';
      gradient(foggy ? '#425c77' : '#286389', foggy ? '#c7d6dd' : '#b8dbe5');
      for (let i = 0; i < 16; i++) {
        const x = (i * 173 + s.t * (2 + i % 3) + 130) % 1550 - 100;
        const y = (i * 113 % 560) + 45;
        cloud(x, y, .55 + i % 4 * .25, foggy ? '#eef7fb32' : '#f5ece481');
      }
    } else if (theme === 'ice') {
      gradient('#455f83', '#bfdfe5');
      polygon([[0,350],[153,174],[272,241],[408,93],[580,277],[676,209],[768,278],
               [947,147],[1113,245],[1280,200],[1280,536],[0,536]], '#7493af');
      polygon([[0,366],[153,174],[272,241],[408,93],[580,277],[676,209],[768,278],
               [947,147],[1113,245],[1280,200],[1280,223],[1115,273],[951,178],[876,261],
               [767,306],[676,237],[576,308],[412,131],[337,241],[270,274],[154,221]], '#b9d8e4');
      polygon([[0,422],[146,366],[299,426],[596,364],[888,407],[1132,356],[1280,413],
               [1280,720],[0,720]], '#b4d9e6');
      polygon([[0,500],[220,481],[416,516],[774,474],[1068,506],[1280,463],
               [1280,720],[0,720]], '#cfebef');
      for (let i = 0; i < 31; i++) {
        const x = (i * 109 + s.t * (3 + i % 4)) % 1360 - 40;
        circle(x, 26 + (i * 127 % 540), 1.6 + i % 3 * .8, '#f3fbff99');
      }
    } else if (theme === 'night') {
      gradient('#141d38', '#4b5576');
      polygon([[0,558],[181,502],[360,533],[607,514],[901,555],[1102,487],[1280,513],
               [1280,720],[0,720]], '#202e49');
      for (let i = 0; i < 82; i++) {
        const x = (i * 317 + 53) % 1280, y = (i * 89 + 17) % 480;
        ctx.globalAlpha = .4 + .22 * Math.sin(i * 2 + s.t * 1.1) + (i % 6 === 0 ? .22 : 0);
        circle(x, y, i % 11 === 0 ? 2.6 : 1.3, '#ffefd4');
      }
      ctx.globalAlpha = 1;
    } else {
      const key = {village:'dusk', dusk:'dusk', coast:'coast', meadow:'meadow',
                   garden:'meadow', board:'meadow'}[theme] || 'meadow';
      const plate = plates[key];
      const zoom = 1.012 + progress * .025 + (number % 3) * .012;
      ctx.drawImage(plate, -(zoom - 1) * W * (number % 2 ? .33 : .66),
                    -(zoom - 1) * H * .5, W * zoom, H * zoom);
      if (theme === 'board' || theme === 'village') {
        ctx.fillStyle = theme === 'board' ? '#14232d6b' : '#382b4480';
        ctx.fillRect(0, 0, W, H);
      }
    }
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  }

  function drawSprite(role, x, floor, scale, pose, s) {
    const model = role === 'elder' ? 'rabbit' : role;
    const source = cast[model]?.[pose] || cast[model]?.[1];
    if (!source) return;
    const roleIndex = roles.indexOf(model);
    const talking = s.mouths?.[role] ?? (s.line?.role === role ? s.mouth : 0);
    const rock = Math.sin(s.t * 2.23 + roleIndex) * .009;
    const height = source.height * 1.62 * scale * (1 + rock * .85 + talking * .014);
    const width = source.width * 1.62 * scale * (1 - rock * .32);
    if (!(model === 'blue_bird' && [5, 8].includes(pose))) {
      oval(x, floor + 3, width * .36, Math.max(2.2, height * .032), '#14253031');
    }
    ctx.save(); ctx.translate(x, floor); ctx.rotate(rock);
    ctx.drawImage(source, -width / 2, -height, width, height);
    const anchor = {1:0, 2:1, 7:2}[pose];
    if (talking > .09 && anchor !== undefined) {
      const [mx, my] = mouthAnchor[model][anchor];
      const rad = Math.max(1.2, height * .033 * talking);
      oval(width * (mx - .5), height * (my - 1) + rad * .7, width * .048, rad, '#57342f');
    }
    if (role === 'elder') {
      const mx = width * (pose === 2 ? .205 : pose === 7 ? -.135 : 0);
      const y = -height * .39;
      oval(mx, y + height * .055, width * .18, height * .09, '#fff1de', '#9f766b');
      if (film.shots[s.shot - 1].effect !== 'fallenStaff') {
        line(width * .43, -height * .33, width * .54, -3, '#513e31', 9 * scale);
        circle(width * .43, -height * .33, 5.5 * scale, '#63452c');
      }
    }
    ctx.restore();
  }

  function boardFrame(board) {
    box(165, 109, 950, 455, 23, '#192a34d4', '#806045');
    box(173, 98, 934, 455, 19, '#2a3f42', '#ebc691');
    box(185, 109, 910, 432, 14, '#233c3f', '#b49269');
    line(205, 163, 1075, 163, '#e5c68d63', 1);
    if (board.diagram) line(713, 181, 713, 513, '#e5c68d58', 1);
  }

  function boardRows(board, time) {
    text(board.title, 640, 137, 30, gold, 'center', 856);
    const rows = board.rows || [];
    const space = 331 / Math.max(1, rows.length);
    const center = board.diagram ? 902 : 640;
    const region = board.diagram ? 350 : 825;
    rows.forEach((row, index) => {
      const reveal = board.revealAt?.[index];
      if (reveal !== undefined && time < reveal) return;
      ctx.save();
      if (reveal > 0) ctx.globalAlpha = Math.min(1, (time - reveal) / .24);
      const y = 179 + space * (index + .5);
      const size = Math.min(board.diagram ? 25 : rows.length === 1 ? 59 : 34, space * .70);
      const segments = row.split(/\$([^$]+)\$/);
      ctx.font = `${size}px ${sans}`;
      const widths = segments.map((value, i) =>
        i % 2 ? math.get(value).width * size : ctx.measureText(value).width);
      const total = widths.reduce((sum, value) => sum + value, 0);
      const ratio = Math.min(1, region / Math.max(1, total));
      let x = center - total * ratio / 2;
      segments.forEach((value, i) => {
        if (i % 2) {
          const figure = math.get(value);
          const h = figure.height * size * ratio;
          ctx.drawImage(figure.image, x, y - h / 2, widths[i] * ratio, h);
        } else if (value) {
          text(value, x, y, size * ratio);
        }
        x += widths[i] * ratio;
      });
      ctx.restore();
    });
  }

  function titleCard(label, number) {
    box(190, 196, 900, 242, 25, '#152636eb', '#efd08e');
    text(number === 6 ? '最 終 話' : `第 ${number} 話`, 640, 239, 28, gold, 'center');
    ctx.font = `46px ${titleFace}`;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = cream;
    ctx.fillText(label.replace(/^最終話「|」$/g, ''), 640, 330, 810);
    line(483, 382, 797, 382, '#efd08e79', 2);
  }

  function captions(cue) {
    if (!cue) return;
    const lines = cue.text.split('\n');
    const top = 610 - (lines.length > 1 ? 11 : 0);
    box(185, top, 910, H - top - 16, 16, '#122033ef', '#f0e1c64d');
    text(cue.speaker, 218, top + 23, 18, color[cue.role] || gold);
    for (let i = 0; i < lines.length; i++) {
      text(lines[i], 640, top + (lines.length === 1 ? 56 : 47 + i * 31),
           lines.length === 1 ? 36 : 30, '#fff8e6', 'center', 850);
    }
  }

  window.drawFrame = function (s) {
    const shot = film.shots[s.shot - 1];
    const progress = Math.min(1, s.t / s.duration);
    if (window.drawStorySequence) {
      ctx.save();
      window.drawStorySequence({ctx, text, line, box, circle, progress,
        castImage: (role, pose) => cast[role]?.[pose], captions}, shot, s);
      ctx.restore();
      return;
    }
    if (!window.drawStoryBackdrop?.(ctx, shot, s, progress)) {
    background(shot, progress, s, s.shot);
    }
    if (shot.board) boardFrame(shot.board);
    const sprite = (role, x, y, scale = 1, pose = 1, state = s) => drawSprite(role, x, y, scale, pose, state || s);
    const drawing = {ctx, text, line, box, circle, sprite, progress};
    if (window.drawStoryArt) {
      ctx.save();
      window.drawStoryArt(drawing, shot, s);
      ctx.restore();
    }
    const actors = window.stageStoryCast?.(shot, s) || shot.cast;
    for (const entry of [...actors].sort((a, b) => a[2] - b[2])) sprite(...entry);
    if (window.drawStoryForeground) {
      ctx.save();
      window.drawStoryForeground(drawing, shot, s);
      ctx.restore();
    }
    if (shot.board) boardRows(shot.board, s.t);
    if (shot.heading) {
      ctx.font = `25px ${sans}`;
      const width = Math.min(720, ctx.measureText(shot.heading).width + 50);
      box(41, 40, width, 48, 13, '#162638dc', '#f7dca16c');
      text(shot.heading, 63, 64, 25, cream, 'left', width - 36);
    }
    if (shot.card === 'title') titleCard(film.title, 6);
    (window.drawFilmCaption || captions)(s.line);
    if (shot.fadeOut) {
      const opacity = Math.max(0, 1 - (s.duration - s.t - 1/24) / shot.fadeOut);
      ctx.fillStyle = `rgba(17,27,45,${opacity})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
})();
