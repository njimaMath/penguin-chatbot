// Drawing notes. The three chord experiments share a radius and length scale.
// What changes between them is the random choice: an arc, a radius, or a disk.
// The moving example in each is illustrative. Its chord endpoints, midpoint,
// threshold and the highlighted fraction are computed in circle coordinates.
// At the center a midpoint cannot specify a direction: rotate a full diameter.
// A plotted dot is a location marker. Magnification preserves its screen size.
// Three diameters sixty degrees apart make six equal portions of the same disk.
(() => {
    'use strict';

    const TAU = 2 * Math.PI;
    const cream = '#fff3cf';
    const ink = '#29463d';
    const rust = '#a7472d';
    const teal = '#167269';
    const mint = '#a4e1c2';
    const butter = '#ffdb88';
    const chalk = '#fff5d7';
    const sans = '"Yu Gothic", Meiryo, sans-serif';
    const serif = '"Yu Mincho", Georgia, serif';
    const math = '"Cambria Math", "Segoe UI Symbol", "Yu Gothic", serif';
    const clamp = value => Math.max(0, Math.min(1, value));
    const ease = value => { const u = clamp(value); return u * u * (3 - 2 * u); };
    const ramp = (t, begin, end) => ease((t - begin) / (end - begin));
    const polar = (angle, radius = 1) => [Math.cos(angle) * radius, Math.sin(angle) * radius];

    function path(c, points, color, width = 2, close = false) {
        c.beginPath();
        c.moveTo(...points[0]);
        for (const point of points.slice(1)) c.lineTo(...point);
        if (close) c.closePath();
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
    }

    function polygon(c, points, fill, line, width = 2) {
        c.beginPath();
        c.moveTo(...points[0]);
        for (const point of points.slice(1)) c.lineTo(...point);
        c.closePath();
        c.fillStyle = fill;
        c.fill();
        if (line) { c.lineWidth = width; c.strokeStyle = line; c.stroke(); }
    }

    function disk(c, x, y, r, fill, line, width = 2) {
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); }
    }

    function arc(c, x, y, r, a, b, color, width) {
        c.beginPath();
        c.arc(x, y, r, a, b);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
    }

    function label(c, text, x, y, size, color = ink, font = sans, align = 'left', width) {
        c.fillStyle = color;
        c.font = size + 'px ' + font;
        c.textAlign = align;
        c.textBaseline = 'middle';
        if (width === undefined) c.fillText(text, x, y);
        else c.fillText(text, x, y, width);
    }

    function rectangle(c, x, y, w, h, r, fill, line, width = 1) {
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); }
    }

    function grain(c, dark) {
        // Fixed flecks anchored to the card, so a held frame has no noise flicker.
        c.fillStyle = dark ? 'rgba(255,247,215,.055)' : 'rgba(126,81,39,.07)';
        for (let i = 1; i <= 95; i++) {
            const x = 10 + (i * 173 % 569);
            const y = 10 + (i * 107 % 352);
            c.fillRect(x, y, 0.8 + i % 4, 0.8 + (i % 2) * 0.3);
        }
    }

    function page(c, title, dark = false) {
        rectangle(c, 4, 8, 581, 363, 11, 'rgba(57,43,31,.26)');
        rectangle(c, 1, 2, 582, 363, 10, dark ? '#274e45' : '#ffefc8', dark ? '#926442' : '#9b7449', 4);
        rectangle(c, 9, 10, 566, 347, 5, null, dark ? '#7b9783' : '#ceb283', 1.3);
        grain(c, dark);
        label(c, title, 31, 41, 28, dark ? chalk : ink, serif, 'left', 535);
        path(c, [[31, 69], [550, 69]], dark ? '#799886' : '#c9ac7d', 1.6);
    }

    function pancake(c, x, y, width, heightFactor = 0.82) {
        c.save();
        c.translate(x, y);
        c.scale(width / 200, width * heightFactor / 200);
        const outline = '#864e30';
        disk(c, 0, 7, 91, '#d39344', outline, 3.1);
        disk(c, 0, 1, 92, '#efa544', outline, 3.1);
        disk(c, 0, -2, 87, '#f9c86a', '#daa057', 1.5);
        arc(c, 0, -2, 81, Math.PI * 1.04, Math.PI * 1.66, '#ffe4a0', 3);
        for (let i = 1; i <= 42; i++) {
            const radius = 78 * Math.sqrt(i / 43);
            const [px, py] = polar(i * 2.399963, radius);
            c.fillStyle = i % 3 ? 'rgba(169,96,36,.31)' : 'rgba(255,235,165,.72)';
            c.beginPath();
            c.ellipse(px, py, 1.1 + (i % 4) * .39, 1 + i % 2, i, 0, TAU);
            c.fill();
        }
        c.restore();
    }

    function target(c, x, y, w) {
        const r = w * .45;
        path(c, [[x - .25 * w, y - .28 * w], [x, y - .58 * w], [x + .25 * w, y - .28 * w]], '#785e3c', 3);
        disk(c, x, y + 4, r + 2, '#714d37', '#654d38', 3);
        const colors = ['#dda768', '#faf0cb', '#ce7653', '#fff2cf', '#427d71', '#fbdf9b', '#bb5c45'];
        colors.forEach((color, i) => disk(c, x, y, r * (1 - i / 7), color, i === 0 ? '#70563b' : null));
        disk(c, x, y, Math.max(1.8, w * .011), '#4d4535');
    }

    function dart(c, x, y, w) {
        // The tip is at the rightmost edge, where the stage aligns it to the bullseye.
        c.save();
        c.translate(x, y);
        c.scale(w / 100, w / 100);
        path(c, [[-41, 0], [41, 0]], '#5e4b3a', 5.6);
        path(c, [[-32, -1], [33, -1]], '#f1c980', 2.3);
        polygon(c, [[50,0], [31,-4], [31,4]], '#627a6c', '#40564c', 1);
        polygon(c, [[-25,0], [-41,-12], [-50,-10], [-43,-1]], '#b4593c', '#6c4a38', 1.5);
        polygon(c, [[-25,0], [-41,12], [-50,10], [-43,1]], '#df9266', '#6c4a38', 1.5);
        c.restore();
    }

    function slice(c, x, y, w) {
        c.save();
        c.translate(x, y);
        c.scale(w / 100, w / 100);
        c.beginPath();
        c.moveTo(-45,20);
        c.bezierCurveTo(-35,-32,22,-34,48,12);
        c.bezierCurveTo(20,39,-20,34,-45,20);
        c.fillStyle = '#75a374'; c.fill(); c.strokeStyle = '#45684e'; c.lineWidth = 2; c.stroke();
        path(c, [[-47,24], [28,5]], '#4f7959', 2);
        c.beginPath(); c.moveTo(12,-12); c.arc(12,-12,44,1.7,1.7 + Math.PI / 3); c.closePath();
        c.fillStyle = '#f5bd5d'; c.fill(); c.strokeStyle = '#945b34'; c.lineWidth = 2.2; c.stroke();
        c.restore();
    }

    function honey(c, x, y, w) {
        c.save(); c.translate(x, y); c.scale(w / 100, w / 100);
        c.beginPath(); c.moveTo(-27,-38);
        c.bezierCurveTo(-26,-22,-43,-28,-43,1);
        c.bezierCurveTo(-44,31,-35,39,0,39);
        c.bezierCurveTo(35,39,44,31,43,1);
        c.bezierCurveTo(43,-28,26,-22,27,-38);
        c.closePath(); c.fillStyle = '#d88c30'; c.fill(); c.strokeStyle = '#765038'; c.lineWidth = 3; c.stroke();
        rectangle(c,-31,-43,62,11,3,'#b75d3b','#754932',2);
        rectangle(c,-28,-2,56,24,5,'#f8df9c','#b27d40',1.5);
        polygon(c, [[0,1],[9,5],[9,14],[0,19],[-9,14],[-9,5]], '#af6834');
        path(c,[[-32,-12],[-34,3]],'#f6c96b',4); c.restore();
    }

    const props = {pancake, target, dart, slice, honey};
    window.drawStoryProp = (c, kind, x, y, width) => {
        if (!props[kind]) return;
        c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
        props[kind](c, x, y, width);
        c.restore();
    };

    function triangle(c, cx, cy, r, p) {
        const vs = [0, 1, 2].map(i => polar(-Math.PI / 2 + i * TAU / 3, r));
        const completed = clamp(p) * 3;
        for (let i = 0; i < Math.ceil(completed); i++) {
            const a = vs[i], b = vs[(i + 1) % 3];
            const q = Math.min(completed - i, 1);
            path(c, [[cx + a[0], cy + a[1]],
                [cx + a[0] + (b[0] - a[0]) * q, cy + a[1] + (b[1] - a[1]) * q]], '#824c36', 5);
        }
    }

    function referenceCake(c, cut, t) {
        const question = cut === 16;
        page(c, question ? '三角形の辺より、長い？' : '円に内接する正三角形');
        const cx = 151, cy = 215, r = 104;
        pancake(c, cx, cy, r * 2 / .92, 1);
        triangle(c, cx, cy, r, question ? 1 : ramp(t, .02, .62));
        if (!question) {
            label(c, 'まるいパンケーキに', 292, 174, 21);
            label(c, '正三角形', 292, 223, 39, rust, serif);
            label(c, '頂点はどれも円のふち。', 292, 281, 18);
            return;
        }
        const y = Math.sin(t * 5 - .8) * r * .73, half = Math.sqrt(r*r - y*y);
        path(c, [[cx-half, cy+y], [cx+half, cy+y]], teal, 5);
        disk(c, cx-half, cy+y, 4.5, cream, teal, 2);
        disk(c, cx+half, cy+y, 4.5, cream, teal, 2);
        label(c, '三角形の辺', 292, 130, 20);
        path(c, [[295,160],[295 + Math.sqrt(3)*r,160]], '#824c36', 5);
        label(c, '切り口（弦）', 292, 218, 20);
        path(c, [[295,249],[295 + 2*half,249]], teal, 5);
        path(c, [[295,150],[295,258]], '#a18b66', 1);
    }

    const experiments = {
        18: ['ケロの切り方', 'ふちの２点', '円周上から一様に', '120° / 360°', '1/3'],
        19: ['ミミの切り方', '半径の上の点', '長さ r の半径から一様に', '半径の半分', '1/2'],
        20: ['ゴローの切り方', '切り口の真ん中', '半径 r の円板から一様に', '(r/2)² / r²', '1/4']
    };

    function chord(c, mx, my, r, angle, x, y, showMarker = true) {
        const half = Math.sqrt(Math.max(0, r*r - mx*mx - my*my));
        const [ax, ay] = polar(angle, half);
        path(c, [[x+mx-ax,y+my-ay],[x+mx+ax,y+my+ay]], rust, 4.5);
        if (showMarker) disk(c, x+mx, y+my, 5.8, cream, rust, 2.5);
    }

    function experiment(c, id, t) {
        const [title, choice, rule, measure, result] = experiments[id];
        page(c, title);
        const x=155, y=213, r=104;
        disk(c,x,y,r,'#ffe3a0',ink,3);
        const center = () => disk(c,x,y,3.3,ink);
        if (id === 18) {
            // The fixed point is the top. Its opposite 120-degree arc is 30..150 degrees.
            const fixed = -Math.PI / 2, a = Math.PI / 6, b = Math.PI * 5 / 6;
            const theta = fixed + .37 + 4.68*ramp(t,.02,.48) - 1.24*ramp(t,.53,.74);
            const [qx,qy] = polar(theta,r);
            for (const edge of [a,b]) {
                const [dx,dy] = polar(edge,r);
                c.save(); c.setLineDash([4,5]);
                path(c,[[x,y],[x+dx,y+dy]],'#99885e',1.5); c.restore();
            }
            arc(c,x,y,r,a,b,teal,7.5);
            arc(c,x,y,25,a,b,teal,2);
            center();
            path(c,[[x,y-r],[x+qx,y+qy]],rust,4.5);
            disk(c,x,y-r,5,ink,cream,2);
            disk(c,x+qx,y+qy,6,cream,rust,2.5);
            label(c,'120°',x,y+43,18,teal,math,'center');
        } else if (id === 19) {
            const distance = r*(.84-.65*ramp(t,.03,.38)+.47*ramp(t,.46,.66)-.35*ramp(t,.71,.96));
            path(c,[[x,y],[x+r,y]],'#947952',3);
            path(c,[[x,y],[x+r/2,y]],teal,7);
            path(c,[[x+r/2,y-7],[x+r/2,y+7]],teal,2);
            center(); chord(c,distance,0,r,Math.PI/2,x,y);
            label(c,'r/2',x+r*.23,y+25,18,teal,math,'center');
        } else {
            disk(c,x,y,r/2,'#a7d3b0',teal,2.6);
            const d = r*(.74-.46*ramp(t,.01,.44)+.33*ramp(t,.44,.67)-.3*ramp(t,.7,.98));
            const theta = -.8 + 3.36*ramp(t,.01,.97), [mx,my] = polar(theta,d);
            path(c, [[x,y],[x-r/2,y]], teal, 2.2);
            label(c,'r/2',x-r*.32,y-14,17,teal,math,'center');
            center(); chord(c,mx,my,r,theta+Math.PI/2,x,y);
        }
        label(c,choice,294,124,27,ink,serif,'left',260);
        label(c,rule,295,164,19,ink);
        path(c,[[295,198],[537,198]],'#c9ac7d',1.5);
        label(c,measure,295,229,23,teal,id === 19 ? sans : math);
        c.save(); c.globalAlpha *= .18 + .82 * ramp(t,.47,.72);
        label(c,result,293,291,62,rust,math); c.restore();
    }

    function space(c,t) {
        page(c,'確率の話をはじめる三つ組',true);
        const descriptions = [
            ['Ω', '起こりうる', 'こと全部'],
            ['𝓕', '確率を聞ける', '出来事の集まり'],
            ['P', '各出来事の', '確率']
        ];
        descriptions.forEach(([letter,first,second],i) => {
            const x = 105 + i * 188;
            const active = ramp(t,.01+i*.22,.12+i*.22);
            rectangle(c,x-82,100,164,214,7,'rgba(17,44,36,.18)',active > .5 ? '#d3c795' : '#709084',1.5);
            c.save(); c.globalAlpha *= .48 + .52*active;
            label(c,letter,x,163,67,[butter,mint,chalk][i],math,'center');
            path(c,[[x-36,209],[x+36,209]],'#849e88',1);
            label(c,first,x,245,19,chalk,sans,'center');
            label(c,second,x,276,19,chalk,sans,'center'); c.restore();
        });
    }

    function singleton(c,t) {
        page(c,'的の真ん中を拡大すると');
        const x=128,y=207,r=90;
        function rings(cx,cy,radius) {
            disk(c,cx,cy,radius,'#eab578',ink,2.5);
            for (const [i,color] of ['#fff1ce','#cc8164','#fff1ce','#7ca598','#ffdf97'].entries()) {
                disk(c,cx,cy,radius*(5-i)/6,color);
            }
        }
        rings(x,y,r);
        disk(c,x,y,3.3,ink);
        const k = 1 + 11 * ramp(t,.08,.75);
        const half = 46/k;
        rectangle(c,x-half,y-half,2*half,2*half,0,null,teal,1.6);
        for (const side of [-1,1]) {
            path(c,[[x+half,y+half*side],[321,207+side*89]],'#a58c62',1.4);
        }
        c.save();
        c.beginPath(); c.rect(321,118,178,178); c.clip();
        const centerX=410,centerY=207;
        rings(centerX,centerY,r*89/half);
        c.save(); c.setLineDash([4,6]);
        path(c,[[325,centerY],[495,centerY]],'#b59e77',1.1);
        path(c,[[centerX,122],[centerX,292]],'#b59e77',1.1);
        c.restore(); disk(c,centerX,centerY,3.3,ink);
        c.restore(); rectangle(c,321,118,178,178,3,null,teal,2.5);
        label(c,'一点の面積は 0',300,328,24,ink,serif,'center');
    }

    function diameters(c,t) {
        page(c,'真ん中が中心なら');
        const x=155,y=215,r=100;
        disk(c,x,y,r,'#ffe1a2',ink,3);
        for (let i=0;i<4;i++) {
            const [dx,dy] = polar(.17+i*Math.PI/4,r);
            path(c,[[x-dx,y-dy],[x+dx,y+dy]],'#c39f77',1.4);
        }
        const a = -.39 + 1.45*Math.PI*ramp(t,.02,.95), [dx,dy]=polar(a,r);
        path(c,[[x-dx,y-dy],[x+dx,y+dy]],rust,5);
        disk(c,x,y,5,cream,teal,2.5);
        label(c,'切り口は',300,153,23);
        label(c,'どれも直径',296,215,38,rust,serif,'left',253);
        label(c,'向きはひとつに決まらない。',298,284,18,ink,sans,'left',252);
    }

    function additivity(c,t) {
        page(c,'可算加法性',true);
        const x=117,y=203,r=76;
        disk(c,x,y,r,'#37665a',mint,2);
        // Deterministic illustrative markers, not a reconstruction of a continuous area.
        const count = Math.round(1 + 114*ramp(t,.02,.74));
        for (let i=0; i<count; i++) {
            const j = (i*53)%127;
            const [dx,dy] = polar(j*2.399963, (r-4)*Math.sqrt((j+.5)/127));
            disk(c,x+dx,y+dy,i===0?2.5:1.65,i===0?butter:'#c0dec3');
        }
        label(c,'面積で一様に選ぶ',x,311,17,chalk,sans,'center');
        label(c,'どの一点にも、確率 0。',226,133,24,butter,serif,'left',336);
        label(c,'互いに素な出来事なら',227,196,19,chalk);
        label(c,'P(A₁ ∪ A₂ ∪ ⋯)',225,237,27,chalk,math);
        label(c,'= P(A₁) + P(A₂) + ⋯',225,272,27,chalk,math);
        label(c,'足せるのは、可算個まで。',225,319,19,mint,sans,'left',325);
    }

    function divide(c,t) {
        page(c,'みんなで分けるには');
        const x=155,y=216,r=99;
        const separation = 6*ramp(t,.66,.9);
        for (let i=0; i<6; i++) {
            const a=(i/6-.25)*TAU,b=a+TAU/6;
            const [dx,dy]=polar((a+b)/2,separation);
            c.beginPath(); c.moveTo(x+dx,y+dy); c.arc(x+dx,y+dy,r,a,b); c.closePath();
            c.fillStyle='#f5bf62'; c.fill();
            if (separation>.02) {
                c.strokeStyle='#935b36'; c.lineWidth=2; c.stroke();
            }
            const [sx,sy]=polar((a+b)/2,r*.62);
            disk(c,x+dx+sx,y+dy+sy,1.8,'#cd9247');
        }
        if (separation<.02) {
            disk(c,x,y,r,null,'#955c34',3);
            for (let i=0;i<3;i++) {
                const k=ramp(t,.02+i*.17,.16+i*.17);
                if (k===0) continue;
                const [dx,dy]=polar(-Math.PI/2+i*Math.PI/3,r);
                path(c,[[x-dx,y-dy],[x-dx+2*dx*k,y-dy+2*dy*k]],'#9a5b39',3.4);
            }
        }
        label(c,'中心を通る',296,157,24);
        label(c,'３本の線',293,211,38,rust,serif);
        label(c,'６人に、同じ大きさを。',295,279,20);
    }

    function axioms(c,t) {
        page(c,'きょうの定理　　コルモゴロフの公理',true);
        const rows = [
            ['非負性', 'P(A) ≥ 0'],
            ['全体の確率', 'P(Ω) = 1'],
            ['可算加法性', 'P(A₁ ∪ A₂ ∪ ⋯) = P(A₁) + P(A₂) + ⋯']
        ];
        rows.forEach(([name, formula],i) => {
            const y=115+76*i;
            c.save(); c.globalAlpha *= .55 + .45*ramp(t,i*.16,.12+i*.16);
            disk(c,36,y,3.4,butter);
            label(c,name,52,y,19,mint,sans);
            label(c,formula,167,y,i===2?21:31,chalk,math,'left',388);
            c.restore();
            if (i<2) path(c,[[30,y+39],[552,y+39]],'rgba(202,225,199,.28)',1);
        });
        label(c,'A₁, A₂, … は互いに素な出来事',168,323,19,butter,math,'left',378);
    }

    const panels = {
        15: (c,t) => referenceCake(c,15,t),
        16: (c,t) => referenceCake(c,16,t),
        18: (c,t) => experiment(c,18,t),
        19: (c,t) => experiment(c,19,t),
        20: (c,t) => experiment(c,20,t),
        28: space, 34: singleton, 38: diameters,
        39: additivity, 41: divide, 50: axioms
    };

    window.drawStoryDiagram = (c, shotId, progress, rect) => {
        const paint = panels[shotId];
        if (!paint) return;
        // Fit the page without distorting circles when the stage provides a wide box.
        const scale = Math.min(rect.w/590, rect.h/375);
        c.save();
        c.translate(rect.x+(rect.w-590*scale)/2, rect.y+(rect.h-375*scale)/2);
        c.scale(scale,scale);
        c.lineCap = 'round'; c.lineJoin = 'round';
        paint(c,clamp(progress));
        c.restore();
    };
})();
