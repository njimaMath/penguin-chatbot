(() => {
  "use strict";

  const cream = "#fff5d9";
  const light = "#c9e2df";
  const dimension = ["#ffe290", "#adf1b8", "#80ceff"];
  const blue = "#498bd2";
  const red = "#ec6d7f";
  const yarn = "#b9415e";
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));

  function stroke(g, points, color, width = 3, dash = []) {
    const { ctx } = g;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    points.slice(1).forEach((point) => ctx.lineTo(...point));
    ctx.stroke();
    ctx.restore();
  }

  function ellipse(g, x, y, rx, ry, color) {
    const { ctx } = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function arrow(g, x, y, endX, endY, color, width = 3) {
    const angle = Math.atan2(endY - y, endX - x);
    if (Math.hypot(endX - x, endY - y) < 3) return;
    const head = 10 + width;
    stroke(g, [[x, y], [endX, endY]], color, width);
    stroke(g, [
      [endX - head * Math.cos(angle - .48), endY - head * Math.sin(angle - .48)],
      [endX, endY],
      [endX - head * Math.cos(angle + .48), endY - head * Math.sin(angle + .48)],
    ], color, width);
  }

  function glow(g, x, y, radius, rgb, alpha = .55) {
    const { ctx } = g;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
    gradient.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.circle(x, y, radius, gradient);
  }

  function die(g, x, y, size, tilt, face) {
    const { ctx } = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    const shadow = size * .14;
    g.box(-size * .5 + shadow, -size * .5 + shadow, size, size, size * .19, "#445f82");
    g.box(-size * .5, -size * .5, size, size, size * .19, "#fff4db", "#466180");
    const corners = [[-.25, -.25], [.25, .25], [.25, -.25], [-.25, .25], [-.25, 0], [.25, 0]];
    const points = face < 2 ? [] : corners.slice(0, face - (face % 2));
    if (face % 2) points.push([0, 0]);
    for (const [dx, dy] of points) g.circle(dx * size, dy * size, size * .061, "#456286");
    ctx.restore();
  }

  function feather(g, x, y, size, angle) {
    const { ctx } = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(-4, 19);
    ctx.quadraticCurveTo(-15, 1, 5, -18);
    ctx.quadraticCurveTo(19, -29, 15, -14);
    ctx.quadraticCurveTo(15, 9, -4, 19);
    ctx.fillStyle = "#60a6e8";
    ctx.fill();
    ctx.strokeStyle = "#3c71ad";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 13; i++) {
      const f = i / 12;
      const sx = -4 + 17 * f, sy = 18 - 39 * f;
      stroke(g, [[sx - 12, sy - 11], [sx - 4, sy - 3], [sx, sy]], "#8fc4ef", .8);
      stroke(g, [[sx + .6, sy], [sx + 6, sy - 2], [sx + 12, sy - 7]], "#357fb6", .8);
    }
    ctx.restore();
    stroke(g, [[-8, 25], [0, 11], [11, -15]], "#c0e2ff", 1.6);
    ctx.restore();
  }

  function cloud(g, x, y, r, color) {
    ellipse(g, x, y, r * 1.06, r * .37, color);
    ellipse(g, x - r * .42, y - r * .17, r * .46, r * .36, color);
    ellipse(g, x + r * .16, y - r * .24, r * .61, r * .46, color);
  }

  // A few illuminated points mark one cell in the painted cloud field.
  // The landscape supplies the volume; the construction only traces the walk.
  function latticeClouds(g, t, night = false) {
    const { ctx } = g;
    ctx.save();
    if (night) {
      for (const [x, y] of flight.slice(0, 6)) {
        g.circle(x, y, 7, null, "rgba(222,242,245,.28)");
        g.circle(x, y, 2, "#f1edda");
      }
    }
    for (let i = 0; i < 7; i++) {
      const phase = (t * .026 + i * .293) % 1;
      const x = ((i * 263 + t * (6 + i % 3)) % 1500) - 110;
      const y = 145 + ((i * 197) % 390) + 4 * Math.sin(t * .28 + i);
      ctx.globalAlpha = .18 * Math.sin(Math.PI * phase);
      ctx.strokeStyle = night ? "#e7f3fb" : "#fff7df";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 21, y + 3, x + 38, y - 11, x + 79, y - 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  const flight = [[516, 380], [604, 422], [454, 422], [454, 319], [603, 319], [603, 422], [603, 232]];
  const turns = ["前", "左", "上", "右", "下"];
  const cloudWalk = (g, shot, s) => {
    latticeClouds(g, s.t, true);
    glow(g, 520, 383, 35, "237,244,255", .76);
    stroke(g, [[516, 382], [516, 353], [539, 359], [516, 366]], "#f4f6ff", 3);
    const u = Math.min(4.9999, g.progress * 5);
    const k = Math.floor(u);
    const at = smooth(u - k);
    const a = flight[k], b = flight[k + 1];
    const destination = [mix(a[0], b[0], at), mix(a[1], b[1], at)];
    stroke(g, [...flight.slice(0, k + 1), destination], "rgba(222,241,252,.8)", 2, [5, 7]);
    g.sprite("blue_bird", destination[0], destination[1] - 15 * Math.sin(at * Math.PI), 1.05, k === 1 ? 5 : 3, s);
    die(g, 755, 419 - 30 * Math.sin(Math.PI * at), 74, at * Math.PI * 1.5, k + 1);
    g.box(723, 473, 65, 37, 13, "#354672");
    g.text(turns[k], 755, 498, 23, cream, "center");
  };

  const cloudFeather = (g, shot, s) => {
    latticeClouds(g, s.t, true);
    const p = g.progress;
    for (const [x, y] of [[544, 559], [591, 539], [666, 566], [732, 540], [776, 556]]) {
      glow(g, x, y, 45, "255,217,130", .72);
      g.circle(x, y, 4, "#ffe8a2");
    }
    die(g, 738, 385 - 25 * Math.sin(Math.PI * p), 69, p * 2, 6);
    g.text("上", 738, 444, 25, cream, "center");
    arrow(g, 557, 412, 557, 231, "#e7ecfd", 3);
    g.sprite("blue_bird", 603, mix(422, 232, smooth(p * 1.43)), 1.12, 3, s);
    feather(g, 605 + 35 * Math.sin(p * 8), mix(328, 586, smooth((p - .24) / .76)), .85, .1 + p * 6);
  };

  function opening(g, shot, s) {
    const {ctx} = g;
    const roll = smooth(s.t / 1.4);
    const wash = ctx.createLinearGradient(0, 0, 0, 720);
    wash.addColorStop(0, "rgba(11,26,47,.15)");
    wash.addColorStop(.45, "rgba(10,25,49,.50)");
    wash.addColorStop(.68, "rgba(10,25,49,.60)");
    wash.addColorStop(1, "rgba(12,28,48,.25)");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1280, 720);
    // Contours of a cloud bank frame the open paper like an endpaper engraving.
    for (let side = 0; side < 2; side++) {
      ctx.save();
      if (side) { ctx.translate(1280, 720); ctx.rotate(Math.PI); }
      for (let i = 0; i < 10; i++) {
        ctx.beginPath();
        ctx.moveTo(-20, 79 + 7 * i);
        ctx.bezierCurveTo(73, 129 + 7 * i, 121, 39 + 7 * i, 185, 58 + 7 * i);
        ctx.bezierCurveTo(263, 81 + 7 * i, 233, -12 + 7 * i, 360, -18 + 7 * i);
        ctx.strokeStyle = i === 2 ? "rgba(255,224,166,.33)" : "rgba(235,238,214,.15)";
        ctx.lineWidth = i === 2 ? 1.5 : .8;
        ctx.stroke();
      }
      ctx.restore();
    }
    const x = mix(392, 645, roll);
    const bounce = Math.abs(Math.sin(s.t * 8.4)) * (1 - roll);
    ellipse(g, x + 4, 272, 39 - 9 * bounce, 6, "rgba(49,75,89,.14)");
    die(g, x, 227 - bounce * 36, 73, -.09 - (1 - roll) * 5.6, roll < .82 ? 3 : 5);
    feather(g, 725 + 15 * Math.cos(s.t * 1.1), 226 + 13 * Math.sin(s.t * 1.2), 1.29, .52 + .13 * Math.sin(s.t));
    const ink = "#fff6da", mutedInk = "#f7dfae";
    g.line(471, 334, 558, 334, mutedInk, 1);
    g.line(722, 334, 809, 334, mutedInk, 1);
    g.text("第 五 話", 640, 334, 23, mutedInk, "center");
    const reveal = .75 + .25 * smooth(s.t / .55);
    ctx.save();
    ctx.globalAlpha = reveal;
    ctx.font = '68px "Yu Mincho", "MS PMincho", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    ctx.shadowColor = "#112941"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
    ctx.fillText("青い鳥は、かえれない", 640, 429);
    ctx.restore();
    g.line(584, 506, 623, 506, mutedInk, 1);
    g.line(657, 506, 696, 506, mutedInk, 1);
    g.circle(640, 506, 3.5, mutedInk);
  }

  function perch(g, shot) {
    stroke(g, [[332, 530], [332, 328], [286, 331], [396, 326]], "#78503d", 13);
    ellipse(g, 335, 531, 82, 12, "rgba(109,72,66,.22)");
    if (shot.shot !== 6) return;
    g.box(652, 291, 160, 151, 13, "#fff2c9", "#674e51");
    g.box(652, 291, 160, 44, 9, "#9e5571");
    g.text("るりちゃん", 732, 321, 21, cream, "center");
    for (let i = 0; i < 7; i++) {
      const x = 676 + 36 * (i % 4), y = 360 + 48 * Math.floor(i / 4);
      g.text(String(i + 1), x, y + 7, 19, "#674e51", "center");
      if (i < 6 || g.progress > .24) {
        stroke(g, [[x - 9, y - 9], [x + 9, y + 9]], red, 2.5);
        stroke(g, [[x - 9, y + 9], [x + 9, y - 9]], red, 2.5);
      }
    }
  }

  function table(g) {
    const columns = [
      ["1次元", "小川", "0.246", "0.080"],
      ["2次元", "池", "0.061", "0.0063"],
      ["3次元", "空", "0.019", "0.00065"],
    ];
    g.text("元の場所にいる確率", 452, 194, 25, cream, "center");
    columns.forEach(([d, label, short, long], i) => {
      const x = 211 + i * 162;
      g.box(x, 221, 151, 277, 15, "rgba(19,45,52,.55)", dimension[i]);
      g.text(d, x + 75, 259, 27, dimension[i], "center");
      g.text(label, x + 75, 291, 23, light, "center");
      g.text("10歩後", x + 75, 338, 18, light, "center");
      g.text(short, x + 75, 371, 26, cream, "center");
      g.text("100歩後", x + 75, 423, 18, light, "center");
      g.text(long, x + 75, 459, 26, cream, "center");
    });
  }

  function dilution(g) {
    const p = g.progress;
    const radius = mix(32, 67, smooth((p - .13) / .56));
    [284, 452, 620].forEach((x, dim) => {
      const y = 318;
      const color = dimension[dim];
      g.text(["線分", "円", "球"][dim], x, 220, 24, color, "center");
      if (dim === 0) g.line(x - radius, y, x + radius, y, color, 2);
      else g.circle(x, y, radius, "rgba(187,227,235,.08)", color);
      if (dim === 2) {
        for (let i = -1; i <= 1; i++) {
          const { ctx } = g;
          ctx.beginPath();
          ctx.ellipse(x, y + 29 * i, radius * Math.sqrt(1 - .2 * (i * i)), 11, 0, 0, Math.PI * 2);
          ctx.strokeStyle = "#71aac0";
          ctx.stroke();
        }
      }
      for (let z = dim > 1 ? -3 : 0; z <= (dim > 1 ? 3 : 0); z++) {
        for (let j = dim > 0 ? -4 : 0; j <= (dim > 0 ? 4 : 0); j++) {
          for (let i = -4; i <= 4; i++) {
            if (Math.hypot(i, j, z) * 11.8 > radius - 3) continue;
            const { ctx } = g;
            ctx.save();
            ctx.globalAlpha *= [.87, .57, .32][dim] * (1.12 - .33 * p);
            g.circle(x + i * 11.8 + z * 4.1, y + j * 11.8 + z * 5, 3, color);
            ctx.restore();
          }
        }
      }
      g.circle(x, y, 6, color);
      g.text(["点の数 ∼ √n", "点の数 ∼ n", "点の数 ∼ n√n"][dim], x, 435, 20, color, "center");
    });
  }

  function blocks(g) {
    const colors = ["#ffce93", "#f2ad9a", "#cfbaff", "#a6d6f9", "#9bdfcc"];
    const groups = ["1", "2", "4", "8", "16"];
    const upper = ["1", "0.71", "0.50", "0.35", "0.25"];
    g.text("各組の和の上限", 452, 197, 23, cream, "center");
    g.line(218, 438, 688, 438, light, 2);
    g.line(218, 341, 688, 341, "rgba(228,234,218,.25)", 1.5);
    colors.forEach((color, i) => {
      const x = 226 + i * 94;
      const reveal = smooth((g.progress - i * .12) * 3.5);
      const h = 192 * (Math.SQRT1_2 ** i) * reveal;
      if (h > .5) g.box(x, 438 - h, 70, h, Math.min(6, h / 2), color);
      if (reveal > .4) g.text(upper[i], x + 35, 425 - h, 19, color, "center");
      g.text(groups[i] + "個", x + 35, 468, 19, light, "center");
    });
    g.text("調和級数の組は、どれも1/2以上", 452, 503, 18, light, "center");
  }

  function visits(g) {
    const stops = [[100, "0.45"], [800, "0.49"], ["極限", "0.516"]];
    stops.forEach(([steps, value], k) => {
      const y = 214 + 90 * k;
      const active = g.progress >= k * .24;
      g.box(221, y, 459, 72, 14, active ? "#376673" : "rgba(34,61,66,.47)", active ? "#6c9aa3" : "#52737a");
      g.text(typeof steps === "number" ? steps + "歩まで" : steps, 249, y + 47, 24, light);
      g.text(value + " 回", 644, y + 47, 32, active ? cream : "#88a6ad", "right");
    });
    g.text("帰ってくる回数の平均", 452, 508, 20, light, "center");
  }

  const samples = [
    [2, .5, .25, .166667], [4, .625, .328125, .208333], [6, .6875, .371094, .229681],
    [10, .753906, .420761, .252770], [16, .803619, .461713, .270282],
    [24, .838820, .493498, .282774], [40, .874629, .529265, .295544],
    [64, .900653, .558429, .304855], [100, .920411, .583222, .311938],
    [160, .937020, .606676, .317899], [250, .949588, .626751, .322413],
    [400, .960131, .645882, .326201], [640, .968473, .663217, .329200],
    [1000, .974775, .678223, .331466], [1600, .980056, .692684, .333365],
    [2500, .984044, .705289, .334799], [4000, .987385, .717515, .336000],
    [6400, .990027, .728786, .336951], [10000, .992021, .738700, .337668],
  ];

  function returnGraph(g) {
    const x = (n) => 252 + 371 * Math.log(n / 2) / Math.log(5000);
    const y = (f) => 462 - f * 238;
    for (const p of [0, .25, .5, .75, 1]) {
      g.line(x(2), y(p), x(10000), y(p), "#638685", 1);
      g.text(Math.round(p * 100) + "%", 245, y(p) + 6, 16, light, "right");
    }
    for (const [steps, caption] of [[2, "2"], [10, "10"], [100, "100"], [1000, "1000"], [10000, "1万歩"]]) {
      g.line(x(steps), y(0), x(steps), y(1), "rgba(127,161,159,.40)", 1);
      g.text(caption, x(steps), 493, 16, light, "center");
    }
    stroke(g, [[x(2), y(.340537)], [x(10000), y(.340537)]], "rgba(148,208,248,.46)", 1.5, [5, 5]);
    const end = 2 + Math.floor((samples.length - 2) * smooth(g.progress / .82));
    for (let k = 1; k <= 3; k++) {
      const points = samples.slice(0, end).map((sample) => [x(sample[0]), y(sample[k])]);
      stroke(g, points, dimension[k - 1], 3.4);
      const [lastX, lastY] = points.at(-1);
      g.circle(lastX, lastY, 4.5, dimension[k - 1]);
      g.text(k + "次元", 637, lastY + 5, 17, dimension[k - 1]);
    }
  }

  function quotation(g) {
    g.box(185, 75, 910, 440, 32, "#f7ead1", "#d4af87");
    g.line(641, 95, 641, 492, "#e7d3ad", 1);
    g.text("“A drunk man will find his way home,", 640, 226, 34, "#493b4e", "center");
    g.text("but a drunk bird may get lost forever.”", 640, 287, 34, "#493b4e", "center");
    feather(g, 643, 364, 1.32, .56);
    g.text("角谷静夫のことばとして伝わる", 640, 451, 24, "#725d54", "center");
  }

  function dimensions(g) {
    arrow(g, 230, 364, 684, 364, cream, 3);
    const stops = [285, 444, 604];
    stops.forEach((x, i) => {
      g.circle(x, 364, 8, dimension[i]);
      g.text("d = " + (i + 1), x, 401, 22, dimension[i], "center");
    });
    const x = stops[1];
    g.line(x, 360, x, 250, dimension[1], 3);
    g.box(x - 77, 232, 154, 46, 10, "#355b56", dimension[1]);
    g.text("発散と収束の境目", x, 262, 17, dimension[1], "center");
    ellipse(g, x - 14, 319, 45, 13, "#82bf85");
    ellipse(g, x + 4, 321, 18, 6, "#73aecf");
    g.text("発散", 370, 454, 24, dimension[1], "center");
    g.text("収束", 595, 454, 24, dimension[2], "center");
  }

  const path = [
    [[-2,0],[2,0]], [[-1,0],[3,0]], [[-2,0],[2,0]], [[-2,-1],[1,0]],
    [[-2,-2],[1,-1]], [[-2,-1],[1,0]], [[-3,-1],[2,0]], [[-4,-1],[1,0]],
    [[-4,0],[0,0]], [[-3,0],[0,-1]], [[-3,-1],[-1,-1]], [[-3,-2],[-1,-2]],
    [[-3,-3],[-2,-2]], [[-3,-2],[-2,-1]], [[-4,-2],[-3,-1]], [[-4,-3],[-3,0]],
    [[-4,-2],[-2,0]], [[-3,-2],[-2,1]], [[-3,-1],[-3,1]], [[-3,0],[-3,2]],
    [[-2,0],[-4,2]], [[-2,1],[-5,2]], [[-2,2],[-5,1]], [[-1,2],[-6,1]],
    [[-1,3],[-6,0]], [[-1,2],[-5,0]], [[-1,3],[-5,1]], [[-1,2],[-4,1]],
    [[-2,2],[-4,2]], [[-3,2],[-3,2]],
  ];

  const airborne = [
    [[0,1,0],[3,0,0]], [[0,0,0],[3,1,0]], [[0,0,1],[2,1,0]],
    [[1,0,1],[2,1,1]], [[1,1,1],[2,0,1]], [[1,1,2],[3,0,1]],
    [[1,2,2],[3,0,2]], [[0,2,2],[3,1,2]], [[0,1,2],[3,1,3]], [[0,1,3],[4,1,3]],
  ];

  function difference(g, inSky) {
    const moves = inSky ? airborne : path.slice(22);
    const project = inSky ? ([x, y, z]) => [248 + x * 42 + y * 15, 395 - y * 20 - z * 34]
                          : ([x, y]) => [448 + x * 33, 340 + y * 30];
    const insetX = 598, insetY = 353;
    const index = Math.min(moves.length - 1, Math.floor(g.progress * (moves.length + .45)));
    const [a, b] = moves[index];
    const [x, y] = project(a), [endX, endY] = project(b);
    if (inSky) {
      for (let row = 0; row <= 4; row++) {
        for (let col = 0; col <= 4; col++) {
          g.line(...project([col, row, 0]), ...project([col, row, 4]), "rgba(150,208,230,.23)", 1);
          g.line(...project([col, 0, row]), ...project([col, 4, row]), "rgba(150,208,230,.23)", 1);
          g.line(...project([0, col, row]), ...project([4, col, row]), "rgba(150,208,230,.23)", 1);
        }
      }
      g.text("3次元の雲", 344, 217, 22, light, "center");
    } else {
      for (let j = -2; j < 4; j++) {
        for (let i = -7; i < 1; i++) {
          const [tx, ty] = project([i, j]);
          g.box(tx - 15, ty - 14, 31, 28, 0, (i + j) % 2 ? "#355e6b" : "#62958f");
        }
      }
      ellipse(g, 290, 212, 53, 18, "#668c88");
      ellipse(g, 278, 206, 44, 10, "#b6dae1");
      ellipse(g, 305, 217, 20, 6, "#417086");
      g.text("北の氷原", 350, 215, 20, light);
    }
    g.box(insetX - 91, insetY - 96, 183, 192, 16, "#284b58", "#6e9296");
    g.text("差の先", insetX, insetY - 68, 18, cream, "center");
    g.line(insetX - 70, insetY, insetX + 70, insetY, "#658589", 1);
    g.line(insetX, insetY - 47, insetX, insetY + 65, "#658589", 1);
    g.text("0", insetX, insetY + 88, 16, light, "center");
    const delta = b.map((coordinate, i) => coordinate - a[i]);
    const dx = 12 * delta[0] + (delta[1] || 0) * (inSky ? 4 : 0);
    const dy = 13 * delta[1] - (delta[2] || 0) * 10;
    arrow(g, x, y, endX, endY, "#f9f7ea");
    arrow(g, insetX, insetY, insetX + dx, insetY + dy, "#f9f7ea", 2.3);
    g.circle(x, y, 9, red);
    g.circle(endX, endY, 8, blue, "#bee5ff");
    if (Math.hypot(dx, dy) < 1) {
      glow(g, endX, endY, 38, "255,225,131");
      g.circle(insetX, insetY, 7, dimension[0]);
      g.text("出会い", 349, 487, 23, dimension[0], "center");
    }
  }

  function flatten(g) {
    const at = smooth((g.progress - .24) / .68);
    const x = 444, y = 337;
    const h = 127 * (1 - at);
    arrow(g, x - 149, y, x + 149, y, dimension[0]);
    arrow(g, x - 123, y + 67, x + 123, y - 67, dimension[1]);
    if (h > 4) {
      arrow(g, x, y, x, y - h, dimension[2], 5);
      arrow(g, x, y, x, y + h, dimension[2], 5);
      g.text("重力", x + 26, y + h - 9, 19, dimension[2]);
    }
    g.text("左右", x + 163, y + 8, 22, dimension[0]);
    g.text("前後", x - 152, y + 94, 22, dimension[1]);
    g.circle(x, y, 6, cream);
    if (at > .72) g.text("平面", x, 484, 32, cream, "center");
  }

  function relay(g) {
    const levels = [[454], [365, 542], [273, 418, 505, 634], [225, 316, 372, 448, 476, 550]];
    const parents = [[], [0, 0], [0, 0, 1, 1], [0, 0, 1, 1, 2, 2]];
    const ended = [[], [], [3], [0, 2, 4]];
    levels.forEach((xs, level) => {
      const show = smooth((g.progress - level * .145) * 5);
      if (show <= 0) return;
      g.ctx.save();
      g.ctx.globalAlpha *= show;
      const y = 223 + level * 82;
      xs.forEach((x, i) => {
        const isEnded = ended[level].includes(i);
        const color = isEnded ? "#95a6a8" : dimension[0];
        if (level > 0) g.line(levels[level - 1][parents[level][i]], y - 82, x, y, color, 2);
        g.circle(x, y, 17, "#355463", color);
        g.circle(x, y, 5, color);
        ellipse(g, x - 3, y - 8, 2, 6, color);
        ellipse(g, x + 3, y - 8, 2, 6, color);
      });
      g.ctx.restore();
    });
  }

  function propeller(g, x, y, t, broken = false) {
    g.line(x, y + 12, x, y - 3, "#6b574b", 5);
    const spin = broken ? .35 : t * 12;
    const width = 22 * Math.cos(spin);
    g.line(x - width, y - Math.sin(spin) * 6, x + width, y + Math.sin(spin) * 6, "#7f796d", 5);
    g.circle(x, y, 5, "#9a7d58");
  }

  function memory(g, shot, s) {
    const { ctx } = g;
    const flightScene = shot.shot < 24;
    const lost = shot.shot === 23;
    const walk = shot.shot === 25;
    if (flightScene) latticeClouds(g, s.t * .55);
    ctx.fillStyle = flightScene ? "rgba(155,107,71,.23)" : "rgba(171,113,75,.22)";
    ctx.fillRect(0, 0, 1280, 720);
    if (lost) {
      const haze=ctx.createLinearGradient(0,80,1160,540);
      haze.addColorStop(0,"rgba(59,77,99,.54)");
      haze.addColorStop(.52,"rgba(203,213,210,.30)");
      haze.addColorStop(1,"rgba(223,216,195,.72)");
      ctx.fillStyle=haze;ctx.fillRect(0,0,1280,720);
    }
    g.box(103, 115, 148, 44, 17, "rgba(69,58,49,.7)");
    g.text("あのころ", 177, 137, 23, "#fff0ca", "center");
    const p = smooth(g.progress);
    const x = lost ? 696-229*p+27*Math.sin(p*Math.PI*2) : mix(flightScene ? 389 : 598, walk ? 846 : 692, p);
    const foot = lost ? 349+56*Math.sin(p*Math.PI*1.5) : flightScene ? 386 - 50 * Math.sin(g.progress * Math.PI) : walk ? 526 - 4 * Math.abs(Math.sin(s.t * 4)) : mix(300, 534, p);
    ctx.save();
    if (lost) {
      ctx.translate(x,foot);ctx.rotate(-.11*Math.sin(p*Math.PI*2));ctx.scale(-1,1);ctx.translate(-x,-foot);
    }
    ctx.filter = "sepia(.68) saturate(.72)";
    g.sprite("penguin", x, foot, .77, flightScene ? 16 : walk ? 3 : 13, s);
    ctx.filter = "none";
    if (!walk) propeller(g, x - 3, foot - (flightScene ? 170 : 162), s.t, !flightScene && p > .78);
    ctx.restore();
    if (walk) propeller(g, 549, 520, s.t, true);
    if (shot.shot === 24) {
      g.box(879, 117, 220, 106, 16, "#49647e");
      stroke(g, [[900, 201], [917, 181], [940, 164], [975, 150], [1015, 145], [1074, 144]], dimension[2], 3);
      g.text("0.34", 1078, 191, 25, cream, "right");
    }
  }

  function voiceRings(g, s, x, y, color, count = 5) {
    const { ctx } = g;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let i = 0; i < count; i++) {
      const phase = ((s.t * .9 + i / count) % 1);
      ctx.globalAlpha = .62 * (1 - phase);
      ctx.beginPath();
      ctx.ellipse(x, y - phase * 107, 21 + 133 * phase, 14 + 55 * phase, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function playCall(g, shot, s) {
    if (shot.shot === 32) latticeClouds(g, s.t);
    if (shot.shot === 31) {
      voiceRings(g, s, 339, 461, "#cdf1a7", 3);
      voiceRings(g, s, 969, 411, cream);
    } else if (shot.shot === 34) {
      voiceRings(g, s, 802, 299, cream);
    } else {
      voiceRings(g, s, 527, 381, "#fff5d6");
      voiceRings(g, s, 824, 363, "#ffedc1");
    }
  }

  function yarnBall(g, x, y, r) {
    ellipse(g, x, y + r * .75, r * 1.14, r * .4, "rgba(132,61,89,.18)");
    g.circle(x, y, r, "#d67081", "#a74460");
    const { ctx } = g;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r - 1, 0, Math.PI * 2);
    ctx.clip();
    for (let i = -2; i <= 2; i++) {
      const k = i * r * .26;
      ctx.beginPath();
      ctx.moveTo(x - r - 2, y + k);
      ctx.quadraticCurveTo(x, y - r + k, x + r + 2, y + k + r * .6);
      ctx.strokeStyle = i % 2 ? "#ef9cab" : yarn;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  function peg(g, x, y) {
    g.box(x - 5, y - 47, 10, 47, 4, "#789da8", "#527785");
    stroke(g, [[x - 13, y - 25], [x + 10, y - 30], [x - 9, y - 33], [x + 12, y - 39]], yarn, 2.6);
  }

  function slide(g, shot, s) {
    const loose = shot.shot === 42;
    const p = smooth(g.progress);
    const x = mix(loose ? 575 : 403, loose ? 1005 : 985, p);
    const foot = mix(527, 429, p);
    if (!loose) stroke(g, [[146, 533], [310, 542], [mix(310, 682, p), 540], [x - 16, foot]], yarn, 3);
    else {
      stroke(g, [[155, 549], [319, 544], [535, 528]], yarn, 3);
      peg(g, 535, 531);
    }
    for (let i = 0; i < 4; i++) {
      const y = foot - 21 + i * 6;
      g.line(x - 106 - i * 10, y, x - 54, y - 6, "rgba(119,161,178,.48)", 2);
    }
    g.ctx.save();
    g.ctx.globalAlpha *= 1 - .37 * p;
    g.sprite("penguin", x, foot, 1.13, 13, s);
    g.ctx.restore();
  }

  function iceLines(g, alpha = .4) {
    for (let i = -5; i < 8; i++)
      g.line(640 + i * 54, 296, 640 + i * 232, 586, "rgba(89,135,158," + alpha + ")", 1.2);
    for (const y of [314, 337, 366, 411, 482, 578])
      g.line(159, y, 1124, y, "rgba(89,135,158," + alpha + ")", 1.2);
  }

  function search(g, shot, s) {
    const p = g.progress;
    const t = Math.min(p * 28, 27.999);
    const index = Math.floor(t), fraction = smooth(t - index);
    const position = ([x, y]) => [670 + x * 70 + y * 20, 447 + y * 32];
    iceLines(g, .22);
    const { ctx } = g;
    const night = smooth((p - .22) / .09) * (1 - smooth((p - .46) / .12));
    ctx.fillStyle = "rgba(26,43,84," + (.04 + .35 * night) + ")";
    ctx.fillRect(0, 0, 1280, 720);
    const moving = [];
    for (let k = 0; k < 2; k++) {
      const points = path.slice(0, index + 1).map((frame) => position(frame[k]));
      const a = path[index][k], b = path[index+1][k];
      const point = [mix(a[0], b[0], fraction), mix(a[1], b[1], fraction)];
      const [x,y] = position(point);
      stroke(g, [...points, [x,y]], k === 0 ? "#ab4160" : "#3874af", 3, [6, 5]);
      moving.push({k, point, x, y, facing: k === 0 ? 13 : (b[0] < a[0] || (b[0] === a[0] && b[1] < a[1]) ? 5 : 3)});
    }
    for (const m of [...moving].sort((a,b) => a.y - b.y)) {
      g.sprite(m.k === 0 ? "penguin" : "blue_bird", m.x, m.y - Math.sin(fraction * Math.PI) * (m.k ? 4 : 1.5), .62, m.facing, s);
    }
    const labels = ["昼", "夜", "雪", "晴れ"];
    g.box(95, 173, 67, 41, 14, "#597986");
    g.text(labels[Math.floor(p * 3.999)], 128, 201, 21, cream, "center");
    yarnBall(g, 162, 512, mix(51, 15, p));
    const [a, b] = moving.map(m => m.point);
    searchInset(g, b[0] - a[0], b[1] - a[1]);
  }

  function searchInset(g, dx, dy) {
    const x = 1039, y = 478;
    g.box(x - 90, y - 82, 176, 155, 17, "#3c616e", "#d2e6e4");
    g.text("二人の差", x, y - 51, 18, cream, "center");
    g.line(x - 63, y, x + 63, y, "#7796a0", 1.5);
    g.line(x, y - 37, x, y + 47, "#7796a0", 1.5);
    g.text("0", x + 13, y + 21, 15, light);
    if (dx || dy) {
      arrow(g, x, y, x + dx * 9, y + dy * 9, "#f6e9da");
      g.circle(x + dx * 9, y + dy * 9, 5, dimension[2]);
    } else {
      glow(g, x, y, 43, "255,231,136", .76);
      g.circle(x, y, 7, dimension[0]);
    }
  }

  function meet(g, shot, s) {
    const p = smooth(s.t / .40);
    const x = mix(489, 597, p);
    const endX = mix(797, 661, p);
    const recoil = Math.sin(Math.PI * clamp((s.t - .4) / .56)) * 15;
    g.sprite("penguin", x - recoil, 529 - recoil * .19, 1.17, s.t < 1.1 ? 3 : 2, s);
    g.sprite("blue_bird", endX + recoil, 520 - recoil * .58, 1.17, s.t < .7 ? 5 : 7, s);
    searchInset(g, p >= 1 ? 0 : 2, 0);
    if (s.t >= .40 && s.t < 1.04) {
      g.ctx.save();
      g.ctx.globalAlpha *= 1 - smooth((s.t - .4) / .64);
      glow(g, 627, 396, 65, "255,228,105", .66);
      for (let i = 0; i < 7; i++) {
        const theta = i / 7 * Math.PI * 2;
        g.line(627 + 25 * Math.cos(theta), 396 + 25 * Math.sin(theta),
               627 + 37 * Math.cos(theta), 396 + 37 * Math.sin(theta), "#f2c569", 3);
      }
      g.ctx.restore();
    }
  }

  function picnic(g) {
    const { ctx } = g;
    ctx.beginPath();
    ctx.moveTo(470, 487);
    ctx.lineTo(799, 482);
    ctx.lineTo(920, 580);
    ctx.lineTo(352, 580);
    ctx.closePath();
    ctx.fillStyle = "#f0a4ad";
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = -100; i < 600; i += 40)
      g.line(355 + i, 475, 290 + i, 591, "rgba(255,219,207,.43)", 20);
    for (let j = 505; j < 599; j += 33)
      g.line(320, j, 938, j, "rgba(255,219,207,.43)", 14);
    ctx.restore();
    ellipse(g, 638, 525, 99, 33, "#fff0d8");
    ellipse(g, 638, 522, 77, 24, "#dfad98");
    for (let i = 0; i < 4; i++) ellipse(g, 624, 525 - 6 * i, 51, 17, i === 3 ? "#ffd594" : "#bd7952");
    const wedge = [[665, 521], [701, 509], [720, 522], [695, 532], [665, 526], [665, 521]];
    ctx.beginPath();
    ctx.moveTo(...wedge[0]);
    wedge.slice(1).forEach((point) => ctx.lineTo(...point));
    ctx.fillStyle = "#ffe29f";
    ctx.fill();
    stroke(g, wedge, "#bb7b55", 2);
  }

  function preview(g) {
    const p = g.progress;
    const cracks = [
      [[87, 448], [244, 481], [322, 452], [473, 470], [531, 435], [648, 450], [765, 406], [804, 430]],
      [[322, 452], [315, 411], [343, 384], [440, 370]],
      [[473, 470], [493, 506], [463, 548], [467, 594]],
      [[648, 450], [623, 490], [659, 552]],
    ];
    cracks.forEach((crack, i) => {
      const visible = clamp((p - i * .09) * 3.5);
      const end = 1 + Math.floor((crack.length - 1) * visible);
      if (end > 1) stroke(g, crack.slice(0, end), "#6c96ac", 3);
    });
    const {ctx} = g;
    const fissure = [[210,424],[303,413],[343,416],[407,401],[479,403],[550,397],[627,402],[679,391],[757,388],[694,410],[621,417],[559,412],[502,429],[450,421],[390,430],[335,426],[275,435]];
    ctx.beginPath();
    ctx.moveTo(...fissure[0]);
    fissure.slice(1).forEach(point => ctx.lineTo(...point));
    ctx.closePath(); ctx.fillStyle = "#518397"; ctx.fill();
    stroke(g, fissure.slice(0,9), "#c7eced", 2);
    const sink = smooth((p-.49)/.14);
    if (sink < .999) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(...fissure[0]);
      fissure.slice(1).forEach(point => ctx.lineTo(...point));
      ctx.closePath(); ctx.clip();
      const lower = 22*sink;
      const floe = [[475,404],[501,399],[533,406],[525,415],[504,422],[479,417],[475,404]]
        .map(([x,y]) => [x,y+lower]);
      stroke(g,floe,"#b2dbe4",4);
      ctx.fillStyle="#e3f5ed"; ctx.fill();
      ctx.restore();
    } else {
      const ripple = clamp((p-.63)/.22);
      ctx.save(); ctx.globalAlpha *= 1-ripple;
      ctx.strokeStyle = "#e9ffff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(506,414,7+59*ripple,3+9*ripple,0,0,2*Math.PI); ctx.stroke();
      ctx.restore();
    }
  }

  const draws = {
    cloudWalk, cloudFeather, opening, perch, quotation, picnic,
    cloudLost: (g, shot, s) => latticeClouds(g, s.t),
    cloudTired: (g, shot, s) => {
      latticeClouds(g, s.t * .54);
    },
    searchSky: (g, shot, s) => {
      cloud(g, 823, 211 + 5 * Math.sin(s.t), 171, "rgba(235,250,239,.82)");
      arrow(g, 762, 343, 820, 243, "#f9efe0", 4);
    },
    memoryFlight: memory, memoryLost: memory, memoryFall: memory, memoryWalk: memory,
    call: playCall, echo: playCall,
    descend: (g, shot, s) => {
      latticeClouds(g, s.t * .53);
      const p = smooth(g.progress);
      die(g, 713 + 72 * p, mix(332, 671, p), 41, g.progress * 9, 3);
      for (let i = 0; i < 5; i++) g.line(511 + i * 41, 214 + p * 109 + i * 12, 511 + i * 41, 257 + p * 126 + i * 12, "rgba(232,248,249,.8)", 2);
      g.sprite("blue_bird", 633, mix(313, 630, p), 1.14, 6, s);
    },
    land: (g, shot, s) => {
      const p = smooth(s.t / 2.30);
      ellipse(g, 639, 532, 26 + p * 21, 7, "rgba(83,127,144,.24)");
      g.sprite("blue_bird", 638, mix(338, 528, p), 1.10, p < .8 ? 5 : 1, s);
      if (s.t >= 2.3 && s.t < 2.92) {
        const puff = (s.t-2.30)/.62;
        g.ctx.save(); g.ctx.globalAlpha *= 1-puff;
        for (let i=0;i<7;i++) {
          const side = i%2 ? 1 : -1;
          g.circle(638+side*(19+puff*(28+i*6)), 525-12*Math.sin(puff*Math.PI), (3+i*.6)*(1-puff*.35), "#f1fbf8");
        }
        g.ctx.restore();
      }
    },
    yarnKnot: (g) => {
      for (const [x, y, r] of [[159, 505, 40], [217, 515, 35], [262, 513, 42], [187, 467, 34]]) yarnBall(g, x, y, r);
      stroke(g, [[193, 504], [288, 544], [470, 560], [651, 546], [735, 546]], yarn, 3.5);
    },
    slide, search, slideAway: slide, meeting: meet,
    lastYarn: (g) => {
      yarnBall(g, 483, 516, 14);
      stroke(g, [[484, 521], [573, 550], [704, 560], [975, 532], [1142, 536]], yarn, 3);
    },
    icePeg: (g) => {
      const tied=smooth((g.progress-.34)/.42);
      stroke(g, [[110,548],[319,544],[484,519],[526,514],[mix(635,526,tied),mix(527,490,tied)]], yarn, 3);
      peg(g, 526, 520);
    },
    embrace: (g, shot, s) => {
      const p = smooth(g.progress);
      glow(g, 643, shot.shot === 48 ? 373 : 405, 172, "255,232,151", .51);
      for (let i = 0; i < 9; i++) {
        const a = i * Math.PI * 2 / 9;
        const x = 639 + (95 + p * 177) * Math.cos(a), y = 407 + (43 + p * 116) * Math.sin(a);
        g.circle(x, y, 2 + (i % 3), "#ffebac");
      }
    },
    findYarn: (g, shot, s) => {
      const p = g.progress;
      const x = mix(386, 699, smooth(p));
      const y = 524 - 26 * Math.sin(p * Math.PI);
      stroke(g, [[158, 553], [437, 550], [603, 529], [770, 530]], yarn, 3);
      peg(g, 771, 533);
      g.sprite("penguin", x - 31, y, 1.02, 3, s);
      g.sprite("blue_bird", x + 58, y, 1.02, 3, s);
    },
    homeEntrance: (g, shot, s) => {
      const p = g.progress;
      const y = mix(356, 490, smooth(p));
      stroke(g, [[542, 545], [668, 525], [747, 480], [748, y]], yarn, 3);
      g.sprite("blue_bird", 742, y - 9, .53 + p * .39, 7, s);
      g.sprite("penguin", 839, y, .53 + p * .39, 7, s);
    },
    icePreview: preview,
    returnTable: table, dilution, blocks, visits, returnGraph, dimensions, flatten, relay,
    difference3: (g) => difference(g, true),
    difference2: (g) => difference(g, false),
  };

  function leafHorn(g, x, y, length, tilt) {
    const {ctx}=g;
    ctx.save(); ctx.translate(x,y); ctx.rotate(tilt);
    ctx.beginPath(); ctx.moveTo(0,-3);
    ctx.quadraticCurveTo(length*.56,-9,length,-length*.29);
    ctx.lineTo(length,length*.28);
    ctx.quadraticCurveTo(length*.43,10,0,3);
    ctx.closePath(); ctx.fillStyle="#79a66a"; ctx.fill();
    ctx.lineWidth=2; ctx.strokeStyle="#466a57"; ctx.stroke();
    g.line(4,0,length-4,3,"#c4d58e",2);
    ellipse(g,length,0,length*.08,length*.28,"#496e54");
    ctx.restore();
  }

  // Keep all motion tied to the cut's local clock so shots can be rendered independently.
  window.stageStoryCast = (shot,s) => shot.cast.map(([role,x,y,scale,pose])=>{
    const n=shot.shot;
    if ([3,4,32,33].includes(n) && role==="blue_bird") {
      x+=Math.sin(s.t*.8)*5;
      y+=Math.sin(s.t*1.27)*4;
      if (n===3 && s.t>2.9) pose=5;
    }
    if (n===17 && role==="chick") {
      const approach=smooth(s.t/1.0);
      x+=47*approach; y-=12*Math.sin(approach*Math.PI);
      pose=2;
    }
    if (n===44 && role==="blue_bird") {
      const hug=smooth(s.t/.75);
      x+=68*(1-hug)-13*hug; y-=17*Math.sin(Math.PI*hug);
      pose=7;
    }
    if (n===44 && role==="penguin") pose=2;
    if (n===48) {
      const arrival=smooth(s.t/(role==="blue_bird"?.74:1.85));
      x+=(x-640)*.36*(1-arrival);
      if (role==="blue_bird") { x+=128*(1-arrival); y+=36*(1-arrival); }
      y-=Math.sin(Math.PI*arrival)*9;
    }
    if (n===49) pose=role==="penguin"?7:2;
    if (n===50 && role==="blue_bird") {
      const bite=smooth(s.t/.63)*(1-smooth((s.t-1.05)/.55));
      x-=38*bite; y+=29*bite;
    }
    return [role,x,y,scale,pose];
  });

  window.drawStoryForeground = (g, shot, s) => {
    if (shot.effect==="cloudTired") {
      const [,x,y,scale]=window.stageStoryCast(shot,s)[0];
      die(g,x+38*scale,y-35*scale,38,-.17+.035*Math.sin(s.t*1.27),3);
    }
    if (shot.effect==="feather") {
      const [,x,y,scale] = shot.cast.find(([role])=>role==="penguin");
      const sway=Math.sin(s.t*2.23+1);
      feather(g,x+13+sway*1.6,y-293*scale-7-sway*2.4,.70,.44+.12*Math.sin(s.t*1.5));
    }
    if (shot.shot===31) {
      g.box(600,483,79,55,12,"#985d58","#694d52");
      ellipse(g,640,486,40,10,"#f1cb91");
      stroke(g,[[604,495],[615,530],[626,496],[641,531],[654,496],[670,528]],"#f5d6a7",2);
      const beat=Math.abs(Math.sin(s.t*9));
      stroke(g,[[597,466],[623,485-20*beat]],"#785341",5);
      stroke(g,[[682,461],[655,465+20*beat]],"#785341",5);
      leafHorn(g,932,467,59,-.46);
    }
    if (shot.shot===34) leafHorn(g,715,341+2*Math.sin(s.t*2.23+1),86,-.43);
    if (shot.shot===49 && s.t>3.6 && s.t<5.6) {
      const p=(s.t-3.6)/2, xx=744, yy=188+2*Math.sin(s.t*2.23);
      g.ctx.save(); g.ctx.globalAlpha*=Math.sin(p*Math.PI);
      g.ctx.beginPath();g.ctx.ellipse(xx,yy,35,9,-.08,-Math.PI+p*2.6,-.1+p*2.6);
      g.ctx.strokeStyle="#ffe3a3";g.ctx.lineWidth=2.4;g.ctx.stroke();
      g.ctx.restore();
    }
  };

  window.drawStoryArt = (g, shot, state) => {
    const kind = shot.effect || shot.board?.diagram;
    if (!kind || !draws[kind]) return;
    g.ctx.save();
    draws[kind](g, shot, state);
    g.ctx.restore();
  };
})();
