/* Time-addressable diagrams for the random walks in Story 3. */
(() => {
  'use strict';

  const W = 1280, H = 720, tau = Math.PI * 2;
  const chalk = '#fff4d4', gold = '#ffce78', mint = '#bfeac3', ink = '#173d36';
  const rose = '#ffabd0', cyan = '#8fdef4', lightLeaf = '#f2edce', darkLeaf = '#a9b5a7';
  const sans = 'Meiryo,"Yu Gothic",sans-serif';
  const display = '"UD Digi Kyokasho N-R","Yu Mincho",serif';
  const DIR = {
    '右': { x: 1, y: 0, color: '#7acd77', glyph: '→', u: 1, v: 1 },
    '前': { x: 0, y: 1, color: '#ffa35c', glyph: '↑', u: 1, v: -1 },
    '後': { x: 0, y: -1, color: '#bfa8f4', glyph: '↓', u: -1, v: 1 },
    '左': { x: -1, y: 0, color: '#73c8f2', glyph: '←', u: -1, v: -1 },
  };
  const P1 = [0, 1, 2, 1, 2, 1, 0];
  const K1 = ['右', '前', '前', '左', '左', '後', '右', '後'];
  const K_POS = [[0, 0]];
  for (const name of K1) {
    const [x, y] = K_POS.at(-1);
    K_POS.push([x + DIR[name].x, y + DIR[name].y]);
  }
  const U = K_POS.map(([x, y]) => x + y);
  const V = K_POS.map(([x, y]) => x - y);

  const T = String.raw;
  const expressions = {
    quarter: T`\frac14`,
    parity: T`S_n\equiv n\pmod 2`,
    count4: T`P(S_4=0)=\dfrac{6}{16}=\dfrac{\binom{4}{2}}{2^4}`,
    oneD: T`P(S_{2n}=0)=\dfrac{\binom{2n}{n}}{2^{2n}}\approx\dfrac1{\sqrt{\pi n}}`,
    oneApprox: T`1/\sqrt{\pi n}`,
    expectR: T`\mathbb{E}[R]=\sum_{n=1}^{\infty}P(S_{2n}=0)`,
    lowerBound: T`P(S_{2n}=0)\geq\dfrac1{2\sqrt n}`,
    sqrtN: T`\sum_{n=1}^N P(S_{2n}=0)\geq N\cdot\dfrac1{2\sqrt N}=\dfrac{\sqrt N}{2}\to\infty`,
    geomTail: T`P(R\geq 1)=p,\quad P(R\geq 2)=p^2,\quad P(R\geq 3)=p^3`,
    geomMean: T`\mathbb{E}[R]=p+p^2+p^3+\cdots=\dfrac p{1-p}\quad(p<1)`,
    example: T`p=0.9\quad\Longrightarrow\quad \mathbb{E}[R]=9`,
    pIsOne: T`\mathbb{E}[R]=\infty\quad\Longrightarrow\quad p=1`,
    rotate: T`u=x+y,\qquad v=x-y`,
    indep: T`\dfrac14=\dfrac12\times\dfrac12`,
    twoD: T`P(S_{2n}=0)=\left(\dfrac{\binom{2n}{n}}{2^{2n}}\right)^2\approx\dfrac1{\pi n}`,
    twoApprox: T`1/(\pi n)`,
    harmonic: T`\dfrac13+\dfrac14\geq\dfrac12,\qquad\dfrac15+\cdots+\dfrac18\geq\dfrac12`,
    harmonicSum: T`\sum_{n=1}^{\infty}\dfrac1n=\infty`,
    twoLower: T`\left(\dfrac{\binom{2n}{n}}{2^{2n}}\right)^2\geq\dfrac1{4n}`,
    twoBound: T`\mathbb{E}[R]\geq\dfrac14\sum_{n=1}^{\infty}\dfrac1n=\infty`,
    borel: T`\sum_{n=1}^{\infty}P(A_n)<\infty`,
    borelTail: T`\mathbb{E}[R]\geq m\,P(R=\infty)\quad (m=1,2,\dots)`,
    givenHome: T`P(S_4=0\mid S_2=0)=\dfrac12`,
    noInfo: T`P(S_4=0)=\dfrac6{16}`,
    returnTime: T`P(T>2n)=P(S_{2n}=0)\approx\dfrac1{\sqrt{\pi n}}`,
    meanTime: T`\mathbb{E}[T]=\sum_{k\geq0}P(T>k)=\infty`,
    polya: T`P\left(\exists\,n\geq1:\ S_n=0\right)=1`,
  };
  const equations = {};

  async function prepare() {
    await MathJax.startup.promise;
    await Promise.all(Object.entries(expressions).map(async ([name, tex]) => {
      const node = MathJax.tex2svg(tex, { display: true }).querySelector('svg');
      const [, , viewWidth, viewHeight] = node.getAttribute('viewBox').split(/\s+/).map(Number);
      node.setAttribute('width', Math.ceil(200 * viewWidth / viewHeight));
      node.setAttribute('height', 200);
      node.setAttribute('color', chalk);
      node.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const image = new Image();
      const svg = new XMLSerializer().serializeToString(node).replaceAll('currentColor', chalk);
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await image.decode();
      equations[name] = image;
    }));
  }

  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = x => { const v = clamp(x); return v * v * (3 - 2 * v); };
  const mix = (a, b, f) => a + (b - a) * f;

  function box(c, x, y, w, h, radius, fill, stroke, width = 2) {
    c.beginPath(); c.roundRect(x, y, w, h, radius);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }

  function oval(c, x, y, rx, ry, fill, stroke, width = 2) {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, tau);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }

  function line(c, points, color, width = 2) {
    c.beginPath(); c.moveTo(...points[0]);
    for (const pt of points.slice(1)) c.lineTo(...pt);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }

  function arrow(c, ax, ay, bx, by, color, width = 4) {
    line(c, [[ax, ay], [bx, by]], color, width);
    const angle = Math.atan2(by - ay, bx - ax);
    const wing = 2.1 * width + 4;
    line(c, [[bx - Math.cos(angle - .6) * wing, by - Math.sin(angle - .6) * wing], [bx, by],
      [bx - Math.cos(angle + .6) * wing, by - Math.sin(angle + .6) * wing]], color, width);
  }

  function text(c, content, x, y, size, color = chalk, align = 'center', font = sans) {
    c.fillStyle = color; c.font = `${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle';
    c.fillText(content, x, y);
  }

  function math(c, name, x, y, w, h) {
    const im = equations[name];
    const scale = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    const width = im.naturalWidth * scale, height = im.naturalHeight * scale;
    c.drawImage(im, x - width / 2, y - height / 2, width, height);
  }

  function show(c, opacity, draw) {
    if (opacity <= 0) return;
    c.save(); c.globalAlpha *= clamp(opacity); draw(); c.restore();
  }

  function label(c, content, x, y, w, fill = '#315e50', size = 23) {
    box(c, x - w / 2, y - 20, w, 40, 10, fill, '#71957f', 1);
    text(c, content, x, y + 1, size);
  }

  function board(c, title, tag = '', theme = 'green') {
    const bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, theme === 'pond' ? '#122e3f' : '#38372c');
    bg.addColorStop(1, theme === 'pond' ? '#345a61' : '#212e29');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    box(c, 52, 30, 1176, 610, 16, '#1a2729');
    box(c, 54, 19, 1172, 596, 18, '#9a7351', '#b89567', 3);
    const slate = c.createLinearGradient(150, 30, 1160, 620);
    slate.addColorStop(0, theme === 'pond' ? '#214759' : '#294e43');
    slate.addColorStop(1, theme === 'pond' ? '#143340' : '#183832');
    box(c, 68, 31, 1144, 561, 11, slate, '#694d38', 3);
    if (!board.grain) {
      const grain = document.createElement('canvas'); grain.width = grain.height = 140;
      const paint = grain.getContext('2d');
      paint.fillStyle = 'rgba(255,247,211,.075)';
      for (let k = 1; k <= 280; k++) paint.fillRect(k * 61 % 140, k * (13 + k % 11) % 140, k % 2 + 1, 1);
      board.grain = c.createPattern(grain, 'repeat');
    }
    c.fillStyle = board.grain; c.fillRect(74, 37, 1132, 546);
    text(c, title, 105, 82, 40, chalk, 'left', display);
    if (tag) text(c, tag, 1170, 82, 20, mint, 'right');
    line(c, [[106, 119], [1174, 119]], '#7b9a87', 1.7);
    box(c, 98, 563, 48, 6, 2, '#d9d0ac');
    box(c, 153, 563, 30, 6, 2, '#beaa79');
  }

  function flower(c, x, y, r, active = false) {
    if (active) oval(c, x, y, r * 1.8, r * 1.8, 'rgba(255,205,100,.24)');
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5;
      oval(c, x + Math.cos(a) * r * .64, y + Math.sin(a) * r * .64, r * .5, r * .5, '#fff4df');
    }
    oval(c, x, y, r * .45, r * .45, '#e3ac4f');
  }

  function lamp(c, x, y, on, color = '#d98a69', scale = 1) {
    c.save(); c.translate(x, y); c.scale(scale, scale);
    if (on) {
      const glow = c.createRadialGradient(0, -19, 3, 0, -19, 66);
      glow.addColorStop(0, 'rgba(255,201,106,.65)'); glow.addColorStop(1, 'rgba(255,201,106,0)');
      oval(c, 0, -19, 66, 66, glow);
    }
    line(c, [[0, -4], [0, 12]], '#795344', 4);
    box(c, -13, -29, 26, 26, 3, on ? '#ffdf90' : '#566b60', color, 3);
    line(c, [[-17, -29], [0, -38], [17, -29]], color, 4);
    line(c, [[-17, -3], [17, -3]], color, 4);
    c.restore();
  }

  function coin(c, x, y, side, r, color = gold, highlighted = true) {
    oval(c, x, y + 3, r, r, '#786347');
    oval(c, x, y, r, r, side ? color : '#b5c3bc', highlighted ? '#f7e3a8' : '#789186', 1.4);
    text(c, side ? '表' : '裏', x, y + 1, r * 1.04, ink);
  }

  function movingPath(points, f) {
    const i = Math.min(points.length - 1, Math.floor(f));
    const next = Math.min(i + 1, points.length - 1);
    const a = easeJump(f - i);
    return { i, x: mix(points[i], points[next], a), hop: next > i ? Math.sin(Math.PI * a) : 0 };
  }

  function easeJump(f) { return smooth((f - .1) / .78); }

  function stream(c, x, y, spacing, positions, active, p, decorate = true) {
    const left = x + Math.min(...positions) * spacing - 52;
    const right = x + Math.max(...positions) * spacing + 52;
    const water = c.createLinearGradient(0, y - 62, 0, y + 61);
    water.addColorStop(0, '#337582'); water.addColorStop(.53, '#3a8c93'); water.addColorStop(1, '#2a6579');
    box(c, left, y - 56, right - left, 109, 50, water, '#81b2a2', 1.2);
    for (let i = 0; i < 25; i++) {
      const ox = left + 20 + ((i * 41 + 45 * p) % (right - left - 65));
      const oy = y + (i * 39 % 93) - 46;
      line(c, [[ox, oy], [ox + 13 + i % 13, oy - 1]], '#76aca5', 1.1);
    }
    for (const j of positions) {
      const px = x + spacing * j;
      const r = Math.min(spacing * .42, 38);
      oval(c, px, y + 4, r, 17, '#2d6265');
      oval(c, px, y, r, 17, j % 2 ? darkLeaf : lightLeaf, j === active ? gold : '#719e94', j === active ? 3 : 1);
      if (decorate) text(c, String(j).replace('-', '−'), px, y + 39, 21);
    }
    flower(c, x, y, 10, active === 0);
  }

  function pondGrid(c, cx, cy, spacing, radius, drawHome = true) {
    for (let x = -radius; x <= radius; x++) {
      for (let y = -radius; y <= radius; y++) {
        const ox = cx + x * spacing, oy = cy - y * spacing;
        const fill = (x + y) % 2 ? '#8fa698' : '#dce5bb';
        oval(c, ox, oy + 3, spacing * .33, spacing * .26, '#244f54');
        c.beginPath(); c.ellipse(ox, oy, spacing * .33, spacing * .26, -.18, .33, tau - .2);
        c.lineTo(ox, oy); c.closePath(); c.fillStyle = fill; c.fill();
      }
    }
    if (drawHome) lamp(c, cx + 13, cy - 1, false, '#f19c8b', .54);
  }

  function pondWalk(c, cx, cy, spacing, f, radius, art, state) {
    pondGrid(c, cx, cy, spacing, radius);
    const i = Math.min(8, Math.floor(f));
    const a = easeJump(f - i);
    const [x, y] = K_POS[i];
    const [nx, ny] = K_POS[Math.min(8, i + 1)];
    for (let j = 1; j <= i; j++) {
      const [sx, sy] = K_POS[j - 1], [ex, ey] = K_POS[j];
      arrow(c, cx + sx * spacing, cy - sy * spacing, cx + ex * spacing, cy - ey * spacing, DIR[K1[j - 1]].color, 4);
    }
    if (i === 8) lamp(c, cx + 13, cy - 1, true, '#f19c8b', .64);
    const actorX = cx + mix(x, nx, a) * spacing;
    const actorY = cy - mix(y, ny, a) * spacing - Math.sin(a * Math.PI) * 16;
    if (art?.sprite) art.sprite('frog', actorX - 4, actorY + 6, .30, i === 8 ? 8 : 1, state);
    else oval(c, actorX, actorY, 9, 9, '#ace380', '#30544e');
    return i;
  }

  function lot(c, x, y, n, p) {
    box(c, x - 61, y - 5, 122, 78, 8, '#805840', '#cb9b69', 3);
    box(c, x - 67, y - 9, 134, 19, 5, '#b17b4f', '#d0a46f', 2);
    line(c, [[x - 26, y - 1], [x + 26, y - 1]], '#533c32', 5);
    show(c, p, () => {
      c.save(); c.translate(x, y - 31); c.rotate(-.14);
      box(c, -45, -19, 78, 39, 5, '#b8bab0', '#e2d9b9', 1);
      c.rotate(.27);
      box(c, -20, -26, 77, 39, 5, gold, '#ffe6a1', 1);
      c.restore();
    });
    text(c, `${n}回目`, x, y + 39, 24);
  }

  function roulette(c, p) {
    board(c, '葉っぱのルーレット', 'ケロの池', 'pond');
    const x = 456, y = 338, r = 176;
    oval(c, x, y + 9, r + 8, r + 8, '#162d34', '#8da583', 3);
    const choices = ['右', '後', '左', '前'];
    choices.forEach((name, index) => {
      const a = index * Math.PI / 2;
      c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a - Math.PI / 4, a + Math.PI / 4); c.closePath();
      c.fillStyle = DIR[name].color; c.fill(); c.strokeStyle = '#284852'; c.lineWidth = 3; c.stroke();
      text(c, `${DIR[name].glyph} ${name}`, x + Math.cos(a) * 117, y + Math.sin(a) * 117, 31, ink);
    });
    const a = -1.5 + 3 * tau * smooth(p / .68);
    arrow(c, x, y, x + Math.cos(a) * 82, y + Math.sin(a) * 82, '#fff5dc', 8);
    oval(c, x, y, 9, 9, '#fff2d6');
    label(c, '前・後・左・右', 919, 234, 298, '#325863', 26);
    text(c, 'それぞれ', 880, 326, 32);
    math(c, 'quarter', 1011, 326, 80, 82);
    text(c, '毎回、前の結果とは関係なく回す', 919, 444, 24, mint);
  }

  function walk1(c, state, art, p) {
    const shot = state.shot;
    const titles = { 15: '小川の飛び石', 16: '表なら右、裏なら左', 17: 'お花の石に帰った！',
      18: '奇数歩のあとには帰れない', 22: '帰った歩数のランタンを灯す', 28: '何度でも、お花の石へ' };
    board(c, titles[shot], '数直線上のランダムウォーク');
    let steps = 0, visiblePath = P1;
    if (shot === 16) steps = 4 * clamp((p - .07) / .78);
    if (shot === 17) {
      const arrival = Math.max(.25, (state.lineStarts?.[0] ?? 1.25) - .07);
      steps = 4 + 2 * clamp(state.t / arrival);
    }
    if (shot === 18 || shot === 22) steps = 6 * clamp((p - .10) / .56);
    if (shot === 28) { visiblePath = [0, 1, 0, -1, -2, -1, 0, 1, 0]; steps = 8 * clamp((p - .14) / .78); }
    const player = movingPath(visiblePath, steps);
    const cy = shot === 22 ? 296 : 365;
    const spacing = 91;
    stream(c, 640, cy, spacing, Array.from({ length: 11 }, (_, i) => i - 5), visiblePath[player.i], p);

    if (shot === 15) {
      art?.sprite('bear', 225, 322, .69, 2, state);
      coin(c, 285, 240, true, 29);
      arrow(c, 598, 449, 465, 449, '#bce3ed', 4);
      arrow(c, 682, 449, 815, 449, gold, 4);
      text(c, '裏なら左へ1つ', 414, 495, 25, cyan);
      text(c, '表なら右へ1つ', 867, 495, 25, gold);
    } else if (shot === 28) {
      for (let j = 1; j <= player.i; j++) {
        const x = 640 + visiblePath[j] * spacing;
        oval(c, x - 8 + j * 2, cy - 36 - j * 4, 4, 3, mint);
        if (visiblePath[j] === 0) text(c, '✦', 600 + j * 10, 208 - j * 3, 29, gold);
      }
      art?.sprite('penguin', 1024, 323, .53, 1, state);
      show(c, smooth((p - .58) / .16), () => label(c, '1次元では、ほとんど確実に帰る', 640, 489, 654, '#346253', 28));
    } else {
      for (let j = 1; j <= player.i; j++) {
        const sx = 414 + (j - 1) * 90;
        const heads = P1[j] > P1[j - 1];
        const fill = shot === 18 ? j % 2 ? '#a9b5ad' : '#e8ebd1' : '#416c61';
        box(c, sx - 36, 156, 72, 59, 9, fill, '#9cb19a', 1);
        if (shot === 18) text(c, `${j}歩`, sx, 176, 20, ink);
        else coin(c, sx - 15, 184, heads, 15);
        text(c, `${P1[j]}`, shot === 18 ? sx : sx + 18, shot === 18 ? 198 : 185, 24, shot === 18 ? ink : chalk);
        if (j === 6 && shot === 17) oval(c, sx + 18, 183, 16, 20, null, '#ff9a81', 3);
      }
      if (shot === 17 && player.i === 6) label(c, '6歩目で、お花の石へ', 640, 487, 386, '#8a5043', 27);
      if (shot === 18) {
        text(c, '奇数歩は灰色　偶数歩は白', 461, 472, 29, mint);
        math(c, 'parity', 888, 472, 258, 43);
      }
    }

    art?.sprite('chick', 640 + player.x * spacing, cy - player.hop * 38 + 2, shot === 22 ? .56 : .82,
      player.hop > .35 || shot === 17 && player.i === 6 ? 8 : 1, state);

    if (shot === 22) {
      [2, 4, 6, 8, 10].forEach((n, i) => {
        const x = 351 + i * 144;
        lamp(c, x, 445, n === 6 && player.i === 6, '#d78d69', .95);
        text(c, `${n}歩`, x, 477, 21, n === 6 && player.i === 6 ? gold : chalk);
      });
      show(c, smooth((p - .60) / .17), () => text(c, '帰ってきた回数 ＝ 灯ったランタンの数', 640, 527, 28, gold));
    }
  }

  function countFour(c, p) {
    board(c, '4回投げて、お花の石にいるには？', '1次元');
    text(c, 'Sₙ は n 歩後にいる石の番号', 640, 151, 24, mint);
    const reveal = smooth((p - .34) / .18);
    for (let i = 0; i < 16; i++) {
      const x = 230 + i % 4 * 273, y = 209 + Math.floor(i / 4) * 57;
      const faces = [3, 2, 1, 0].map(bit => Boolean((15 - i) & (1 << bit)));
      const balanced = faces.filter(Boolean).length === 2;
      show(c, smooth((p - i * .012) / .10), () => {
        box(c, x - 101, y - 22, 202, 45, 10, '#325a51', '#658c7d', 1);
        if (balanced) show(c, reveal, () => box(c, x - 101, y - 22, 202, 45, 10, '#766841', gold, 2));
        faces.forEach((side, j) => coin(c, x - 66 + j * 44, y, side, 14, gold, balanced || reveal < .3));
      });
    }
    show(c, smooth((p - .56) / .16), () => math(c, 'count4', 640, 481, 713, 88));
  }

  function probabilities(c, shot, p) {
    const planar = shot === 34;
    board(c, planar ? '2本の道が、同じ歩数で原点に帰る' : '偶数歩で、原点にいる確率', planar ? '2次元' : '1次元');
    math(c, planar ? 'twoD' : 'oneD', 640, 193, 985, 102);
    const rows = [
      ['歩数 2n', '2', '4', '10', '100'],
      ['確率', ...(planar ? ['0.250', '0.141', '0.061', '0.0063'] : ['0.500', '0.375', '0.246', '0.080'])],
      ['', ...(planar ? ['0.318', '0.159', '0.064', '0.0064'] : ['0.564', '0.399', '0.252', '0.080'])],
    ];
    const tw = planar ? 875 : 662;
    const tx = planar ? 202 : 127;
    const cell = tw / 5;
    rows.forEach((row, i) => {
      const y = 307 + i * 66;
      show(c, smooth((p - .08 - i * .12) / .16), () => {
        box(c, tx, y - 28, tw, 57, 5, i === 1 ? '#486c59' : '#2c544b', '#5e8377', 1);
        row.forEach((item, j) => text(c, item, tx + cell * (j + .5), y + 1, 23, i === 1 ? gold : chalk));
        if (i === 2) math(c, planar ? 'twoApprox' : 'oneApprox', tx + cell * .5, y, 98, 36);
      });
    });
    if (!planar) {
      const vals = [.5, .375, .246, .0796];
      line(c, [[853, 285], [853, 473], [1132, 473]], '#99b3a5', 1.6);
      vals.forEach((v, i) => {
        const x = 873 + i * 63, h = v * 333 * smooth((p - .32 - .055 * i) / .30);
        if (h > 0) box(c, x, 470 - h, 42, h, 3, '#f4cd80');
        text(c, rows[0][i + 1], x + 21, 493, 18);
      });
      text(c, 'スターリングの公式より', 460, 509, 22, mint);
    } else text(c, '同じ歩数で u = 0 と v = 0 がそろう確率', 640, 519, 26, mint);
  }

  function returnSum(c, p) {
    board(c, '灯る確率を、ひとつずつ足す', '帰宅回数の平均');
    const weights = [.500, .375, .313, .273, .246];
    text(c, 'R はお花の石に帰ってくる回数', 640, 157, 25, mint);
    for (let i = 0; i < weights.length; i++) {
      const x = 259 + i * 132;
      lamp(c, x, 277, true, '#e19370', .88);
      text(c, `${2 + 2 * i}歩`, x, 296, 21);
      text(c, weights[i].toFixed(3), x, 325, 21, gold);
      const shift = smooth((p - .28 - .047 * i) / .25);
      const targetY = 397 - 66 * weights.slice(0, i).reduce((a, b) => a + b, 0);
      const barH = 66 * weights[i];
      box(c, mix(x - 29, 1003, shift), mix(400, targetY, shift) - barH, 59, barH - 1, 3,
        ['#f1cc78', '#e8ad71', '#c9d796', '#9fcbac', '#91c4ce'][i]);
    }
    text(c, '…', 925, 325, 33, gold);
    show(c, smooth((p - .56) / .15), () => math(c, 'expectR', 640, 486, 756, 89));
  }

  function blocksOne(c, p) {
    board(c, '積み木はどこまでも高くなる', '1次元');
    math(c, 'lowerBound', 845, 168, 483, 73);
    const count = 16;
    const colors = ['#dc976e', '#f2ca7d', '#a7c690', '#83b6ac'];
    let height = 0, returnProbability = 1;
    c.save();
    c.beginPath(); c.rect(130, 145, 475, 338); c.clip();
    for (let i = 0; i < count; i++) {
      returnProbability *= (2 * i + 1) / (2 * i + 2);
      const h = 162 * returnProbability;
      const slide = smooth((p - .07 - i * .018) / .37);
      const x = mix(161 + 27 * i, 344, slide);
      const y = mix(447, 477 - height * .79, slide);
      box(c, x, y - h * mix(.5, .79, slide), mix(24, 62, slide), h * mix(.5, .79, slide) - 1.1, 3,
        colors[i % 4], '#ece7b0', 1);
      height += h;
    }
    c.restore();
    show(c, smooth((p - .45) / .17), () => {
      oval(c, 377, 226, 91, 19, 'rgba(228,240,210,.32)');
      oval(c, 333, 224, 59, 16, 'rgba(228,240,210,.22)');
      arrow(c, 475, 303, 475, 173, gold, 4);
    });
    const counters = [['100歩まで', '約7.0回'], ['1000歩まで', '約24回'], ['1万歩まで', '約79回']];
    counters.forEach(([steps, value], index) => {
      show(c, smooth((p - .12 - .17 * index) / .17), () => {
        const y = 250 + index * 70;
        box(c, 630, y - 29, 432, 55, 8, '#30564c', '#668b78', 1.1);
        text(c, steps, 662, y, 23, chalk, 'left');
        text(c, value, 1029, y, 27, gold, 'right');
      });
    });
    show(c, smooth((p - .5) / .17), () => {
      box(c, 161, 456, 968, 93, 13, '#163e35', '#84a98e', 2);
      math(c, 'sqrtN', 640, 502, 898, 73);
    });
  }

  function reset(c, state, art, p) {
    board(c, '帰るたびに、またスタート', '将来のコインは過去と独立');
    const step = 6 * clamp((p - .04) / .45);
    const chick = movingPath(P1, step);
    stream(c, 529, 314, 83, [-3, -2, -1, 0, 1, 2, 3], P1[chick.i], p);
    art?.sprite('chick', 529 + chick.x * 83, 310 - 29 * chick.hop, .64, chick.hop > .35 ? 8 : 1, state);
    const returned = chick.i === 6;
    for (let i = 0; i < 6; i++) {
      const x = 347 + i * 73;
      box(c, x - 24, 153, 48, 47, 8, '#2c5549', '#769989', 1);
      if (chick.i > i && !returned) coin(c, x, 176, P1[i + 1] > P1[i], 17);
    }
    if (returned) {
      lot(c, 1009, 255, 1, smooth((p - .49) / .18));
      label(c, 'また帰る', 1009, 374, 205, '#7b643d');
      label(c, 'もう帰らない', 1009, 423, 205, '#54645d');
      text(c, 'p はここから出発して、いつか帰ってくる確率', 640, 512, 28, gold);
    }
  }

  function lottery(c, p) {
    board(c, '帰るたび、同じ確率 p のくじ', '帰宅回数の分布');
    for (let i = 0; i < 3; i++) {
      const x = 338 + 304 * i;
      show(c, smooth((p - i * .11) / .15), () => {
        arrow(c, x - 145, 230, x + 125, 230, '#e2b96c', 11 - i * 2);
        lot(c, x, 194, i + 1, smooth((p - .10 - i * .11) / .16));
      });
    }
    text(c, '…', 1079, 232, 35, gold);
    show(c, smooth((p - .27) / .18), () => math(c, 'geomTail', 640, 321, 979, 45));
    show(c, smooth((p - .48) / .17), () => math(c, 'geomMean', 640, 415, 907, 77));
    show(c, smooth((p - .71) / .15), () => math(c, 'example', 640, 512, 525, 44));
  }

  function contradiction(c, p, art, state) {
    board(c, '平均は無限大。だから帰る確率は1', '1次元の結論');
    label(c, 'もしも p < 1', 382, 186, 300, '#626c58', 28);
    label(c, '積み木を足すと', 900, 186, 318, '#416e52', 28);
    text(c, '有限', 382, 272, 54, chalk, 'center', display);
    text(c, '無限大', 900, 272, 57, gold, 'center', display);
    show(c, smooth((p - .27) / .16), () => {
      line(c, [[310, 238], [454, 301]], '#f19a86', 6);
      line(c, [[451, 238], [312, 301]], '#f19a86', 6);
    });
    show(c, smooth((p - .44) / .18), () => math(c, 'pIsOne', 640, 411, 787, 71));
    art?.sprite('chick', 285, 552, .80, 8, state);
    art?.sprite('bear', 1004, 558, .62, 8, state);
  }

  function fullPond(c, p, art, state) {
    board(c, '池でも、白い葉に戻れるのは偶数歩だけ', '無限に続く格子の一部', 'pond');
    const f = 8 * clamp((p - .07) / .74);
    const step = pondWalk(c, 494, 344, 57, f, 3, art, state);
    for (let k = 0; k < K1.length; k++) {
      const x = 802 + k % 4 * 88, y = 248 + Math.floor(k / 4) * 85;
      const dir = DIR[K1[k]];
      box(c, x - 37, y - 31, 74, 62, 9, k < step ? '#325f65' : '#254753', '#6b9b95', 1);
      text(c, `${k + 1}`, x - 18, y - 12, 15, mint);
      if (k < step) text(c, dir.glyph, x + 9, y + 8, 29, dir.color);
    }
    text(c, step === 8 ? '8歩目で家に到着' : '一歩ごとに、葉の色が変わる', 930, 472, 23, step === 8 ? gold : chalk);
  }

  function rotatePond(c, p) {
    board(c, '斜めの物差しを2本当てる', 'ケロの池', 'pond');
    math(c, 'rotate', 915, 173, 403, 55);
    const cx = 399, cy = 356;
    const a = -Math.PI / 4 * smooth((p - .03) / .30) * (1 - smooth((p - .40) / .20));
    c.save(); c.translate(cx, cy); c.rotate(a);
    pondGrid(c, 0, 0, 65, 2);
    if (p < .60) {
      arrow(c, -159, 0, 157, 0, 'rgba(238,245,218,.7)', 2);
      arrow(c, 0, 145, 0, -141, 'rgba(238,245,218,.7)', 2);
    }
    c.restore();
    const ruler = smooth((p - .31) / .22);
    show(c, ruler, () => {
      arrow(c, cx - 137, cy + 137, cx + 152, cy - 152, rose, 4);
      arrow(c, cx - 137, cy - 137, cx + 152, cy + 152, cyan, 4);
      text(c, 'u', cx + 174, cy - 158, 31, rose);
      text(c, 'v', cx + 174, cy + 157, 31, cyan);
    });
    Object.entries(DIR).forEach(([name, dir], i) => {
      show(c, smooth((p - .36 - .085 * i) / .15), () => {
        const y = 251 + i * 60;
        box(c, 735, y - 24, 383, 49, 9, '#2c535d', '#628e89', 1.1);
        text(c, `${dir.glyph} ${name}`, 789, y, 24, dir.color);
        text(c, `u ${dir.u > 0 ? '+1' : '−1'}`, 922, y, 25, rose);
        text(c, `v ${dir.v > 0 ? '+1' : '−1'}`, 1038, y, 25, cyan);
      });
    });
  }

  function independentCoins(c, p) {
    board(c, '2枚のコインで、池の1歩が決まる', '各方向は同じ確率', 'pond');
    text(c, 'u のコイン', 360, 170, 27, rose);
    text(c, 'v のコイン', 566, 170, 27, cyan);
    text(c, '池の方向', 887, 170, 27, mint);
    Object.entries(DIR).forEach(([name, dir], i) => {
      show(c, smooth((p - .02 - .095 * i) / .16), () => {
        const y = 225 + i * 65;
        box(c, 229, y - 27, 797, 55, 11, '#28525d', '#568986', 1.1);
        coin(c, 360, y, dir.u === 1, 21, rose);
        coin(c, 566, y, dir.v === 1, 21, cyan);
        arrow(c, 645, y, 785, y, '#a6c1a9', 3);
        text(c, `${dir.glyph} ${name}`, 883, y, 28, dir.color);
      });
    });
    show(c, smooth((p - .50) / .17), () => {
      math(c, 'indep', 420, 502, 310, 65);
      text(c, 'u と v は独立な1次元の歩き', 814, 505, 26, gold);
    });
  }

  function splitWalk(c, p, art, state) {
    board(c, '家に戻るには、u と v が両方 0', '同じ道を2通りで見る', 'pond');
    // Hold the sixth step for the question, then complete the eighth step for the answer.
    const sixth = Math.max(.25, (state.lineStarts?.[0] ?? 3.25) - .07);
    const resume = Math.max(sixth + .40, state.lineStarts?.[1] ?? state.duration * .58);
    const f = 6 * clamp(state.t / sixth) + 2 * clamp((state.t - resume) / .98);
    const step = pondWalk(c, 348, 340, 53, f, 3, art, state);
    line(c, [[574, 151], [574, 499]], '#6f9e98', 1.7);
    text(c, '池の道', 349, 526, 24, mint);
    for (const [i, coords, color] of [[0, U, rose], [1, V, cyan]]) {
      const y = 276 + i * 158;
      const player = movingPath(coords, f);
      stream(c, 910, y, 65, [-3, -2, -1, 0, 1, 2, 3], coords[step], p);
      text(c, i ? 'v' : 'u', 633, y, 41, color);
      art?.sprite('frog', 910 + player.x * 65, y - 23 * player.hop, .34, step === 8 ? 8 : 1, state);
      text(c, coords.slice(1, step + 1).join('　').replaceAll('-', '−'), 906, y - 82, 21, color);
    }
    text(c, step === 8 ? '8歩目　u と v が両方 0' : step === 6 ? '6歩目　u は 0、v は −2' : `${step}歩目`, 884, 526, 25,
      step === 8 ? gold : chalk);
  }

  function harmonic(c, p) {
    board(c, '調和級数は、いくらでも高くなる', 'まとまりごとに 1/2 以上');
    const groups = [[1, 1, '#efc779'], [2, 2, '#e7a780'], [3, 4, '#a0cdb2'], [5, 8, '#8bbfcb'], [9, 16, '#b6bce0'], [17, 32, '#d2b6d5']];
    const floor = 383, scale = 182;
    line(c, [[134, floor], [1142, floor]], '#a7b6a0', 2);
    c.save(); c.setLineDash([9, 7]);
    line(c, [[138, floor - scale / 2], [1139, floor - scale / 2]], gold, 2.5);
    c.restore();
    text(c, '1/2', 124, floor - scale / 2, 23, gold, 'right');
    groups.forEach(([lo, hi, color], i) => {
      show(c, smooth((p - .04 - .095 * i) / .19), () => {
        const x = 206 + 165 * i;
        let y = floor;
        for (let n = lo; n <= hi; n++) {
          const height = scale / n;
          box(c, x - 43, y - height, 86, height - .6, 2, color, '#466956', .7);
          if (height >= 21) text(c, `1/${n}`, x, y - height / 2, 16, ink);
          y -= height;
        }
        text(c, `${hi - lo + 1}個`, x, 405, 20, chalk);
      });
    });
    show(c, smooth((p - .42) / .18), () => math(c, 'harmonic', 666, 457, 874, 55));
    show(c, smooth((p - .66) / .17), () => math(c, 'harmonicSum', 666, 526, 337, 60));
  }

  function blocksTwo(c, p, state) {
    board(c, '2次元でも、帰る回数の平均は無限大', '無限に続く格子');
    const vals = [1.3162577, 2.7774304];
    const steps = ['100歩まで', '1万歩まで'];
    const growth = smooth(state.t / Math.max(.10, (state.lineStarts?.[0] ?? .35) - .08));
    for (let i = 0; i < 2; i++) {
      const x = 278 + 218 * i;
      const h = 88 * vals[i] * growth;
      const colors = ['#ebb87d', '#c6d49e', '#8abfa8', '#8eb8cd'];
      let remaining = h;
      let base = 439;
      for (let j = 0; remaining > .6; j++) {
        const band = Math.min(remaining, 22 - j * .58);
        box(c, x - 36, base - band, 72, band - .3, 2, colors[j % 4]);
        base -= band;
        remaining -= band;
      }
      text(c, steps[i], x, 468, 24, chalk);
      text(c, i ? '約2.8回' : '約1.3回', x, 509, 31, gold);
    }
    line(c, [[145, 440], [609, 440]], '#9ab4a4', 2);
    math(c, 'twoLower', 886, 220, 426, 87);
    show(c, smooth((p - .41) / .18), () => math(c, 'twoBound', 886, 339, 438, 82));
    show(c, smooth((p - .65) / .20), () => label(c, 'くじの話から　p = 1', 890, 479, 396, '#4c7153', 27));
  }

  function finiteSum(c, p, art, state) {
    board(c, 'もしも、全部足しても有限なら？', '帰宅回数の平均');
    const bottom = 470, top = 218;
    c.save(); c.setLineDash([11, 8]);
    line(c, [[320, top], [960, top]], '#edc77e', 2.7);
    c.restore();
    text(c, '上限', 981, top, 25, gold, 'left');
    text(c, '積み木は一定の高さを越えない', 650, 526, 25, mint);
    let y = bottom;
    for (let i = 0; i < 8; i++) {
      const h = (bottom - top) * (1 - .62) * Math.pow(.62, i);
      const reveal = smooth((p - .14 - .067 * i) / .24);
      if (reveal <= 0) break;
      box(c, 562, y - h * reveal, 156, h * reveal, 4, ['#e4ae72', '#ead28c', '#aacb9e', '#8fc0b7'][i % 4]);
      y -= h * reveal;
    }
    art?.sprite('chick', 290, 485, .83, 8, state);
    art?.sprite('penguin', 1009, 488, .83, 1, state);
  }

  function borelCantelli(c, p) {
    board(c, 'ボレル＝カンテリの補題', '出来事 Aₙ の回数');
    math(c, 'borel', 640, 206, 511, 103);
    show(c, smooth((p - .24) / .15), () => {
      arrow(c, 640, 276, 640, 321, gold, 5);
      text(c, 'ほとんど確実に、Aₙ は有限回しか起きない', 640, 365, 36, chalk, 'center', display);
    });
    show(c, smooth((p - .46) / .18), () => {
      text(c, 'R は、出来事が起きた総回数', 640, 427, 23, mint);
      math(c, 'borelTail', 640, 478, 741, 64);
      text(c, '平均が有限なら、無限回起きる確率は 0', 640, 537, 24, gold);
    });
  }

  function dependentReturns(c, p, art, state) {
    board(c, '同じ道の帰宅どうしは、独立じゃない', '1次元の例');
    const twice = smooth((p - .37) / .16);
    const normal = smooth((p - .60) / .17);
    show(c, twice, () => {
      box(c, 132, 192, 466, 197, 13, '#375f52', '#82a58d', 2);
      text(c, '2歩目に帰ったと分かっている', 365, 228, 25, gold);
      math(c, 'givenHome', 365, 300, 409, 79);
      flower(c, 365, 356, 9, true);
    });
    show(c, normal, () => {
      box(c, 682, 192, 466, 197, 13, '#38584c', '#729986', 2);
      text(c, '2歩目について何も知らない', 915, 228, 25, mint);
      math(c, 'noInfo', 915, 300, 399, 79);
      flower(c, 915, 356, 9);
      text(c, '≠', 640, 302, 45, gold);
    });
    art?.sprite('chick', 235, 548, .81, 2, state);
    art?.sprite('penguin', 1044, 551, .81, 2, state);
    text(c, '独立なら、和が無限大のとき無限回起きる', 639, 480, 23, mint);
  }

  function randomSeries(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  const seeded = randomSeries(3);
  const dots = Array.from({ length: 200 }, (_, index) => ({
    threshold: (index + .5) / 200,
    angle: seeded() * tau,
    scale: .28 + .72 * seeded(),
    phase: seeded() * tau,
    speed: .5 + seeded() * 1.8,
  }));

  function firstReturns(c, p) {
    board(c, '一度は家に帰っている確率', '2次元の無限格子', 'pond');
    const cx = 414, cy = 350;
    pondGrid(c, cx, cy, 47, 3, false);
    const positions = [0, .28, .56, .82], percentages = [0, .583222, .678223, .738700];
    let segment = positions.findIndex(a => a > p) - 1;
    if (segment < 0) segment = positions.length - 2;
    const progress = smooth((p - positions[segment]) / (positions[segment + 1] - positions[segment]));
    const probability = mix(percentages[segment], percentages[segment + 1], progress);
    const elapsed = smooth(p / .34);
    for (const dot of dots) {
      const home = probability >= dot.threshold;
      const angle = home ? dot.angle : dot.angle + p * dot.speed;
      const radius = home ? 12 * dot.scale : 166 * dot.scale * elapsed * (.78 + .16 * Math.sin(dot.phase + p * 12));
      const x = cx + Math.cos(angle) * radius + (home ? 0 : Math.cos(dot.phase - p * 20) * 6 * elapsed);
      const y = cy + Math.sin(angle) * radius;
      oval(c, x, y, home ? 2.1 : 2.6, home ? 2.1 : 2.6, home ? '#ffd283' : '#9eea96');
    }
    lamp(c, cx + 11, cy - 5, probability > .12, '#f3a091', .72);
    text(c, '200匹の動きはイメージ', cx, 531, 21, mint);
    const meterX = 700, meterW = 441;
    text(c, '理論値', meterX + 8, 194, 22, mint, 'left');
    text(c, `${Math.round(probability * 100)}%`, meterX + meterW - 7, 194, 42, gold, 'right');
    box(c, meterX, 232, meterW, 24, 9, '#294e53', '#91aeb0', 1);
    if (probability > .006) box(c, meterX + 3, 235, (meterW - 6) * probability, 18, 6, '#edc77f');
    const milestones = [['100歩', '58%'], ['1000歩', '68%'], ['1万歩', '74%']];
    milestones.forEach(([step, ratio], i) => {
      const opacity = smooth((p - positions[i + 1] + .08) / .09);
      show(c, opacity, () => {
        const y = 307 + 65 * i;
        box(c, meterX, y - 24, meterW, 50, 9, '#2c5461', '#688b95', 1);
        text(c, step, meterX + 23, y, 25, chalk, 'left');
        text(c, ratio, meterX + meterW - 25, y, 28, gold, 'right');
      });
    });
  }

  function tailTime(c, p) {
    board(c, '「いつか帰る」と「平均何歩で帰る」', 'はじめての帰宅時間');
    text(c, 'T は、はじめて家に帰るまでの歩数', 640, 163, 27, mint);
    text(c, '1次元では', 208, 247, 25, gold);
    math(c, 'returnTime', 680, 248, 810, 91);
    show(c, smooth((p - .38) / .18), () => {
      arrow(c, 640, 306, 640, 352, gold, 4);
      math(c, 'meanTime', 640, 422, 770, 92);
    });
    show(c, smooth((p - .73) / .16), () => text(c, '2次元で帰るには、u と v の両方が戻るまで待つ', 640, 523, 27, mint));
  }

  function theorem(c, p, art, state) {
    board(c, 'きょうの定理', 'ポリアの定理（前編）');
    text(c, '1次元・2次元の単純ランダムウォークは再帰的', 640, 187, 38, chalk, 'center', display);
    math(c, 'polya', 640, 275, 681, 104);
    show(c, smooth((p - .27) / .20), () => {
      text(c, '1次元の数直線・2次元の無限格子', 615, 379, 29, gold);
      text(c, '毎回、同じ確率で方向を選び、元の場所に何度でも戻る', 586, 472, 25, mint);
    });
    art?.sprite('penguin', 1083, 545, .93, 8, state);
  }

  function draw(ctx, state, art) {
    const p = clamp(state.t / state.duration);
    switch (state.shot) {
      case 9: roulette(ctx, p); break;
      case 15: case 16: case 17: case 18: case 22: case 28:
        walk1(ctx, state, art, p); break;
      case 19: countFour(ctx, p); break;
      case 20: case 34: probabilities(ctx, state.shot, p); break;
      case 23: returnSum(ctx, p); break;
      case 24: blocksOne(ctx, p); break;
      case 25: reset(ctx, state, art, p); break;
      case 26: lottery(ctx, p); break;
      case 27: contradiction(ctx, p, art, state); break;
      case 29: fullPond(ctx, p, art, state); break;
      case 31: rotatePond(ctx, p); break;
      case 32: independentCoins(ctx, p); break;
      case 33: splitWalk(ctx, p, art, state); break;
      case 35: harmonic(ctx, p); break;
      case 36: blocksTwo(ctx, p, state); break;
      case 38: finiteSum(ctx, p, art, state); break;
      case 39: borelCantelli(ctx, p); break;
      case 40: dependentReturns(ctx, p, art, state); break;
      case 42: firstReturns(ctx, p); break;
      case 43: tailTime(ctx, p); break;
      case 53: theorem(ctx, p, art, state); break;
      default: return false;
    }
    return true;
  }

  window.Story3Diagrams = { prepare, draw };
})();
