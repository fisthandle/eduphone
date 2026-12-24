// „Kolorowa mapa”: sąsiednie krainy muszą mieć różne farby. Kontury i plansze są w mapa-dane.js,
// a atlas, wyprawy, zapis i lektor w index.html.
const Painting = (() => {
  const BASE = 101, PER_LESSON = 12; // numery 1–15 zajmują dawne quizy i wyprawy
  const WAKE_PAINTS = 2, WAKE_MS = 20000, SPONGE = -1;
  const SHEETS = ["PL", "PL", "PL", "PL", "PL", "PL", "PL", "SA", "EU", "AF"];
  // Farba, jej ciemniejszy brzeg i wzorek na kafelku 16 × 16, żeby dało się grać bez rozróżniania barw.
  const PAINTS = [
    { color: "#ee7d61", dark: "#a8391f", dots: [[4, 4], [12, 12]] },
    { color: "#f6cd58", dark: "#a87612" },
    { color: "#62b482", dark: "#1f6b41", lines: "M-4 12L12 -4M4 20L20 4" },
    { color: "#9c86d0", dark: "#513a90", lines: "M0 4H16M0 12H16M4 0V16M12 0V16" }
  ];
  const INK = "#3a2a1c", PAPER = "#fffdf3";
  const pairsOf = text => Object.fromEntries(text.split(" ").filter(Boolean).map(t => [t.slice(0, -1), +t.at(-1)]));
  const BOARDS = MAPA.boards.map(([paints, ids, given, caps, more], i) => {
    const lesson = Math.floor(i / PER_LESSON);
    return { id: BASE + i, lesson, place: SHEETS[lesson], sheet: MAPA[SHEETS[lesson]], paints, ids: ids.split(" "), given: pairsOf(given), caps, ...more };
  });

  /* ---------- kontury ---------- */
  function points([x, y, ...steps]) {
    const line = [[x, y]];
    for (let i = 0; i < steps.length; i += 2) line.push([x += steps[i], y += steps[i + 1]]);
    return line;
  }
  function trace(lines, closed) {
    const path = new Path2D();
    for (const line of lines) {
      line.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
      if (closed) path.closePath();
    }
    return path;
  }
  // Linia na ekranie z punktem najwyżej co `step` px. Rozmyciom i miniaturom to wystarcza, a pełne kontury opóźniały wejście.
  function thin(line, to, step) {
    let last;
    return line.map(to).filter((p, i) => (!last || i === line.length - 1 || Math.hypot(p[0] - last[0], p[1] - last[1]) > step) && (last = p));
  }
  // Każdy odcinek granicy jest zapisany raz, więc między sąsiadami nie ma szpary, a sąsiedztwo wynika z rysunku.
  const outline = (parts, line) => trace(parts.flat().map(arcs => arcs.flatMap(n => (n < 0 ? line(~n).toReversed() : line(n)).slice(1))), true);
  function unfold(sheet, name) {
    if (sheet.lines) return sheet;
    const lines = sheet.lines = sheet.arcs.map(points);
    const shape = parts => outline(parts, n => lines[n]);
    sheet.owners = lines.map(() => []);
    sheet.shape = {};
    for (const [id, parts] of Object.entries(sheet.r)) {
      sheet.shape[id] = shape(parts);
      for (const n of parts.flat(2)) sheet.owners[n < 0 ? ~n : n].push(id);
    }
    sheet.strokes = lines.map(line => trace([line]));
    sheet.ground = shape(sheet.land.flat());
    const uses = lines.map((_, n) => sheet.owners[n].length);
    for (const n of sheet.land.flat(3)) uses[n < 0 ? ~n : n]++;
    sheet.coast = lines.filter((_, n) => uses[n] === 1); // po drugiej stronie nie ma lądu
    sheet.rivers = [1, 2].map(size => trace(sheet.riv.filter(r => r[0] === size).map(r => points(r.slice(1)))));
    sheet.lakes = trace(sheet.lak.map(points), true);
    sheet.lattice = trace(sheet.net.map(points));
    // Góry dochodzą, gdy obraz się wczyta. Mapa nie czeka na nie pusta.
    sheet.relief = new Image();
    sheet.relief.onload = () => { if (live && board.sheet === sheet) fit(); };
    sheet.relief.src = `gory-${name.toLowerCase()}.webp`;
    return sheet;
  }
  // Pary sąsiadów na planszy razem z ich wspólnymi odcinkami.
  function bordersOf({ sheet, ids, place }) {
    const found = {};
    unfold(sheet, place).owners.forEach((pair, n) => {
      if (pair.length === 2 && pair.every(id => ids.includes(id))) (found[pair.toSorted()] ??= { pair, arcs: [] }).arcs.push(n);
    });
    return Object.values(found);
  }
  function frameOf({ sheet, ids }) {
    const boxes = ids.map(id => sheet.b[id]).filter(Boolean);
    return [0, 1, 2, 3].map(i => Math[i < 2 ? "min" : "max"](...boxes.map(box => box[i])));
  }
  // Rosja jest za duża na kadr: jej środek na danej planszy podają dane.
  const middle = ({ sheet, c = {} }, id) => c[id] || sheet.c[id];

  /* ---------- zasada ---------- */
  const near = id => borders.filter(({ pair }) => pair.includes(id)).map(({ pair }) => pair.find(other => other !== id));
  const used = (fill, paint) => Object.values(fill).filter(p => p === paint).length;
  const jars = () => board.paints - (board.lid && !round.open ? 1 : 0);
  const left = (fill, paint) => board.caps ? board.caps[paint] - used(fill, paint) : Infinity;
  const clashing = fill => borders.filter(({ pair: [a, b] }) => fill[a] !== undefined && fill[a] === fill[b]);
  const fitting = (fill, id, paints = jars()) => [...Array(paints).keys()].filter(p => left(fill, p) > 0 && !near(id).some(other => fill[other] === p));
  // Dokończenie rozpoczętej mapy albo undefined. Farba w zamkniętym słoiku też się liczy, bo słoik się otworzy.
  // Najpierw kraina, której zostało najmniej farb.
  function complete(fill) {
    let pick, choice;
    for (const id of board.ids) {
      if (fill[id] !== undefined) continue;
      const can = fitting(fill, id, board.paints);
      if (!choice || can.length < choice.length) [pick, choice] = [id, can];
    }
    if (!pick) return fill;
    for (const paint of choice) {
      const done = complete({ ...fill, [pick]: paint });
      if (done) return done;
    }
  }
  const solvable = fill => !clashing(fill).length && !!complete(fill);
  const full = () => board.ids.every(id => now[id] !== undefined);

  /* ---------- podpowiedź z bieżącego stanu ---------- */
  function advice() {
    const fill = { ...now }, clash = clashing(fill).flatMap(({ pair }) => pair);
    if (!solvable(fill)) {
      // Drżące krainy odkładamy i dokładamy z powrotem te, które mogą zostać, od najspokojniejszej.
      const noise = id => clash.filter(other => other === id).length;
      const shaky = Object.keys(round.fill).filter(noise).sort((a, b) => noise(a) - noise(b)), wrong = [];
      for (const id of shaky) delete fill[id];
      if (solvable(fill)) {
        for (const id of shaky) {
          if (solvable({ ...fill, [id]: now[id] })) fill[id] = now[id];
          else wrong.unshift(id);
        }
        // Spośród krain do zmiany najlepsza jest ta, którą od razu uspokoi któryś ze słoików.
        const calm = wrong.find(id => fitting(without(now, id), id).some(paint => solvable({ ...fill, [id]: paint })));
        return { ids: [calm ?? wrong[0]], say: "tipWrong" };
      }
      // Kłopot jest ukryty: najmniejszy zestaw pomalowanych krain, przez które nie da się dokończyć mapy.
      let core = Object.keys(fill);
      for (const last of core) {
        let rest = fill;
        for (const id of [...Object.keys(fill).filter(other => other !== last), last]) {
          if (!solvable(without(rest, id))) rest = without(rest, id);
        }
        const kept = Object.keys(rest);
        if (kept.length < core.length) core = kept;
      }
      return { ids: core, say: "tipWrong" };
    }
    const empty = board.ids.filter(id => fill[id] === undefined);
    const fits = id => fitting(fill, id).length;
    const forced = empty.find(id => fits(id) === 1)
      ?? empty.find(id => fitting(fill, id).filter(paint => solvable({ ...fill, [id]: paint })).length === 1);
    if (forced) return { ids: [forced], say: "tipOne" };
    return { ids: [empty.sort((a, b) => fits(a) - fits(b) || near(b).length - near(a).length)[0]], say: "tipNext" };
  }
  const without = (fill, id) => Object.fromEntries(Object.entries(fill).filter(([other]) => other !== id));

  /* ---------- dźwięki farby, szkła i korka ---------- */
  let hiss;
  function sound(kind) {
    try {
      audioCtx ??= new AudioContext();
      audioCtx.resume();
      const t = audioCtx.currentTime;
      const out = (from, volume, seconds) => {
        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(volume, from);
        gain.gain.exponentialRampToValueAtTime(.0008, from + seconds);
        return gain.connect(audioCtx.destination) && gain;
      };
      const tone = (hz, volume, seconds, to = hz, type = "sine", from = t) => {
        const o = audioCtx.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(hz, from);
        o.frequency.exponentialRampToValueAtTime(to, from + seconds);
        o.connect(out(from, volume, seconds));
        o.start(from);
        o.stop(from + seconds);
      };
      const brush = (hz, volume, seconds, to = hz) => {
        if (!hiss) {
          hiss = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
          const wave = hiss.getChannelData(0);
          for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
        }
        const source = audioCtx.createBufferSource(), band = audioCtx.createBiquadFilter();
        source.buffer = hiss;
        band.type = "bandpass";
        band.Q.value = .8;
        band.frequency.setValueAtTime(hz, t);
        band.frequency.exponentialRampToValueAtTime(to, t + seconds);
        source.connect(band).connect(out(t, volume, seconds));
        source.start(t, Math.random() * .4);
        source.stop(t + seconds);
      };
      if (kind === "paint") { brush(900, .5, .3, 2600); tone(300, .13, .12, 520); }
      if (kind === "jar") { tone(2100, .07, .3); tone(3380, .04, .22); }
      if (kind === "empty") { tone(1150, .09, .2); tone(1720, .05, .16); tone(960, .06, .16, 960, "sine", t + .1); }
      if (kind === "wash") { brush(2400, .4, .4, 700); tone(520, .06, .18, 300); }
      if (kind === "dry") tone(190, .2, .09, 130, "triangle");
      if (kind === "sea") { tone(420, .09, .2, 760); brush(500, .2, .25, 300); }
      if (kind === "cork") { tone(240, .3, .1, 900); brush(1800, .3, .06); tone(2100, .06, .5, 2100, "sine", t + .1); }
    } catch (_) {}
  }

  /* ---------- widok ---------- */
  let board, borders, round, now = {}, view, W, H, dpr, chosen = 0, tip, clashes = [], screen, flags = [], owners;
  let atlas, hills, still, live, frameId, pour, pressed, ripple, shine, swatches, named, started, awake, waker, finishing, won, page, drag;
  let course, flow, eager;

  function layer(scale = dpr) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    const g = canvas.getContext("2d");
    g.scale(scale, scale);
    g.lineJoin = g.lineCap = "round";
    return g;
  }
  const onScreen = path => {
    const moved = new Path2D();
    moved.addPath(path, view);
    return moved;
  };
  const through = m => ([x, y]) => [x * m.a + m.e, y * m.d + m.f];
  const place = p => through(view)(p);
  function zoomTo(box, w, h, pad) {
    const k = Math.min((w - 2 * pad) / (box[2] - box[0]), (h - 2 * pad) / (box[3] - box[1]));
    return { a: k, d: k, e: w / 2 - k * (box[0] + box[2]) / 2, f: h / 2 - k * (box[1] + box[3]) / 2 };
  }

  function tile({ color, dark, dots = [], lines = "" }) {
    const canvas = document.createElement("canvas"), g = canvas.getContext("2d");
    canvas.width = canvas.height = 32;
    g.scale(2, 2);
    g.fillStyle = color;
    g.fillRect(0, 0, 16, 16);
    g.globalAlpha = .42;
    g.fillStyle = g.strokeStyle = dark;
    g.lineWidth = 1.7;
    for (const [x, y] of dots) g.fill(new Path2D(`M${x - 2.1} ${y}a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0`));
    g.stroke(new Path2D(lines));
    return canvas;
  }
  const tiles = PAINTS.map(tile), tileUrls = tiles.map(canvas => `url(${canvas.toDataURL()})`);

  // Tło jak w papierowym atlasie: morze jaśniejsze przy brzegach, siatka, szare kraje bez udziału w zabawie.
  function drawAtlas() {
    const g = layer(), { sheet } = board, ground = onScreen(sheet.ground);
    // Rozmyte brzegi rysujemy na małym obrazie.
    const blur = layer(.5), sea = blur.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
    sea.addColorStop(0, "#b7d9e4");
    sea.addColorStop(1, "#93c0d3");
    blur.fillStyle = sea;
    blur.fillRect(0, 0, W, H);
    const coasts = trace(sheet.coast.map(line => thin(line, place, 5)));
    for (const [width, alpha] of [[40, .14], [27, .16], [16, .2], [8, .3]]) {
      blur.strokeStyle = `rgba(236,248,247,${alpha})`;
      blur.lineWidth = width;
      blur.stroke(coasts);
    }
    g.drawImage(blur.canvas, 0, 0, W, H);
    g.strokeStyle = "#ffffff80";
    g.lineWidth = .8;
    g.stroke(onScreen(sheet.lattice));
    g.fillStyle = g.strokeStyle = "#e4dabd";
    g.lineWidth = 1.5;
    g.fill(ground, "evenodd");
    g.stroke(ground);
    for (const id of Object.keys(sheet.shape)) if (!board.ids.includes(id)) {
      const path = onScreen(sheet.shape[id]);
      g.fill(path, "evenodd");
      g.stroke(path);
    }
    g.strokeStyle = "#a99a72";
    g.lineWidth = .9;
    sheet.owners.forEach((pair, n) => {
      if (!pair.some(id => board.ids.includes(id))) g.stroke(onScreen(sheet.strokes[n]));
    });
    return g.canvas;
  }

  function drawHills() {
    const g = layer(), { hill, relief } = board.sheet, [x, y] = place(hill), [right, bottom] = place(hill.slice(2));
    if (relief.naturalWidth) g.drawImage(relief, x, y, right - x, bottom - y);
    return g.canvas;
  }

  function waters(g) {
    const { sheet } = board, lakes = onScreen(sheet.lakes);
    g.strokeStyle = "#4b93b9";
    g.globalAlpha = .55;
    sheet.rivers.forEach((path, i) => {
      g.lineWidth = i ? 1.7 : .9;
      g.stroke(onScreen(path));
    });
    g.globalAlpha = 1;
    g.fillStyle = "#a9d3e2";
    g.lineWidth = .7;
    g.fill(lakes);
    g.stroke(lakes);
  }

  // Farba z wzorkiem i ciemniejszym brzegiem, jak po wyschnięciu. Obrys w kolorze farby zamyka szparę po wygładzaniu.
  function coat(g, id, paint, flowing = []) {
    const path = screen[id];
    g.fillStyle = g.strokeStyle = paint === undefined ? PAPER : swatches[paint];
    g.lineWidth = 1.2;
    g.fill(path, "evenodd");
    g.stroke(path);
    g.save();
    g.clip(path, "evenodd");
    g.strokeStyle = paint === undefined ? "#cdb98a" : PAINTS[paint].dark;
    for (const [width, alpha] of [[9, .16], [4, .2]]) {
      g.lineWidth = width;
      g.globalAlpha = alpha;
      board.sheet.owners.forEach((pair, n) => {
        if (pair.includes(id) && !flowing.includes(n)) g.stroke(onScreen(board.sheet.strokes[n]));
      });
    }
    g.restore();
  }

  // Po pomalowaniu jednej krainy odświeżamy tylko jej okolicę.
  function drawStill(only) {
    const g = only ? still : still = layer(), { sheet } = board, flowing = clashes.flatMap(({ arcs }) => arcs);
    g.save();
    if (only) {
      g.beginPath();
      g.rect(...areaOf(only));
      g.clip();
    }
    g.drawImage(atlas, 0, 0, W, H);
    for (const id of board.ids) coat(g, id, now[id], flowing);
    g.globalCompositeOperation = "soft-light";
    g.drawImage(hills, 0, 0, W, H);
    g.globalCompositeOperation = "source-over";
    waters(g);
    g.strokeStyle = INK;
    sheet.owners.forEach((pair, n) => {
      const inside = pair.filter(id => board.ids.includes(id)).length;
      if (!inside || flowing.includes(n)) return;
      g.lineWidth = inside === 2 ? 2.4 : 1.5;
      g.stroke(onScreen(sheet.strokes[n]));
    });
    // Pinezka: ta farba już wyschła.
    for (const id of Object.keys(board.given)) {
      const [x, y] = place(middle(board, id));
      dot(g, x + 1, y + 2, 5, "#0003");
      dot(g, x, y, 5, "#c9ced3");
      dot(g, x - 1.4, y - 1.6, 1.9, "#fff");
    }
    for (const flag of flags) drawFlag(g, flag);
    g.restore();
  }
  // Prostokąt krainy razem z chorągiewką i zapasem na brzegi. Wielokrotność 4 px nie zostawia szwu przy żadnej gęstości ekranu.
  function areaOf(id) {
    const at = board.sheet.r[id].flat(2).flatMap(n => board.sheet.lines[n < 0 ? ~n : n]).map(place), flag = flags.find(f => f.id === id);
    if (flag) at.push([flag.x, flag.y], [flag.x + FLAG.w, flag.y + FLAG.h]);
    const [left, top, right, bottom] = [0, 1, 2, 3].map(i => {
      const all = at.map(p => p[i % 2]);
      return i < 2 ? Math.floor((Math.min(...all) - 12) / 4) * 4 : Math.ceil((Math.max(...all) + 12) / 4) * 4;
    });
    return [left, top, right - left, bottom - top];
  }
  function dot(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }

  /* ---------- chorągiewki małych krain ---------- */
  const FLAG = { w: 48, h: 46 }, REACH = 23, SMALL = 18; // połowa celu 44 px z zapasem; mniejsza kraina dostaje chorągiewkę
  const radius = id => middle(board, id)[2] * view.a;
  // Mapa własności co 2 px: szybkie trafianie palcem i szukanie wolnego miejsca na chorągiewkę.
  function survey() {
    const canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true });
    const w = canvas.width = Math.ceil(W / 2), h = canvas.height = Math.ceil(H / 2);
    g.scale(.5, .5);
    const colors = {};
    board.ids.forEach((id, i) => {
      const red = 12 * i + 9, green = i * i * 7 % 251;
      colors[0xff000000 + green * 256 + red] = i; // bajty piksela czytane jako jedna liczba
      g.fillStyle = `rgb(${red},${green},0)`;
      g.fill(screen[id], "evenodd");
    });
    // Mieszane kolory na krawędziach nie pasują do żadnej krainy.
    owners = { w, h, at: Int8Array.from(new Uint32Array(g.getImageData(0, 0, w, h).data.buffer), pixel => colors[pixel] ?? -1) };
  }
  function ownerAt(x, y) {
    const cx = Math.floor(x / 2), cy = Math.floor(y / 2);
    return cx < 0 || cy < 0 || cx >= owners.w || cy >= owners.h ? -1 : owners.at[cy * owners.w + cx];
  }
  function plant() {
    flags = [];
    const small = board.ids.filter(id => board.given[id] === undefined && radius(id) < SMALL).sort((a, b) => radius(a) - radius(b));
    for (let turn = 0; turn < 3; turn++) for (const id of small) {
      const others = flags.filter(flag => flag.id !== id), [bx, by] = place(middle(board, id));
      let best;
      for (let size = 36; size <= 150; size += 9) for (let lean = -45; lean <= 45; lean += 15) for (const side of [1, -1]) {
        const ux = Math.sin(lean * Math.PI / 180), uy = Math.cos(lean * Math.PI / 180), tx = bx - size * ux, ty = by - size * uy;
        // Środek pola dotyku wypada na środku płótna, także przy pochylonym drzewcu.
        const flag = { id, bx, by, tx, ty, ux, uy, side, x: tx + ux * 15 + side * 19 - FLAG.w / 2, y: ty + uy * 15 - FLAG.h / 2 };
        const cost = price(flag, others, small) + size / 9 + (lean / 18) ** 2;
        if (cost < (best?.cost ?? Infinity)) best = { ...flag, cost };
      }
      if (best) flags = [...others, best];
    }
  }
  // Ile kosztuje postawienie chorągiewki w tym miejscu: nie zasłania cudzych celów, a najlepiej stoi nad morzem.
  function price({ id, x, y, bx, by, tx, ty }, others, small) {
    if (x < 3 || y < 3 || x + FLAG.w > W - 3 || y + FLAG.h > H - 3) return Infinity;
    const away = (px, py) => Math.hypot(Math.max(x - px, 0, px - x - FLAG.w), Math.max(y - py, 0, py - y - FLAG.h));
    for (const f of others) if (f.x < x + FLAG.w + 3 && x < f.x + FLAG.w + 3 && f.y < y + FLAG.h + 3 && y < f.y + FLAG.h + 3) return Infinity;
    for (const other of board.ids) if (away(...place(middle(board, other))) < (other === id || small.includes(other) ? 9 : REACH)) return Infinity;
    let cost = 0;
    const me = board.ids.indexOf(id);
    for (let dx = 2; dx < FLAG.w; dx += 5) for (let dy = 2; dy < FLAG.h; dy += 5) {
      const owner = ownerAt(x + dx, y + dy);
      if (owner < 0) continue;
      cost += small.includes(board.ids[owner]) ? .7 : .12;
      if ([ownerAt(x + dx + 5, y + dy), ownerAt(x + dx, y + dy + 5)].some(next => next >= 0 && next !== owner)) cost += .6;
    }
    // Drzewce nie wchodzi na cudze chorągiewki ani na środki innych małych krain.
    for (let t = .15; t < 1; t += .1) {
      const px = bx + (tx - bx) * t, py = by + (ty - by) * t, owner = ownerAt(px, py);
      if (others.some(f => px > f.x && px < f.x + FLAG.w && py > f.y && py < f.y + FLAG.h)) cost += 9;
      if (owner >= 0 && owner !== me && small.includes(board.ids[owner])) cost += 2;
    }
    return cost;
  }
  function drawFlag(g, { id, bx, by, tx, ty, ux, uy, side }) {
    dot(g, bx, by, 3.4, INK);
    g.strokeStyle = "#fff8";
    g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
    g.strokeStyle = INK;
    g.lineWidth = 2.2;
    g.stroke();
    const at = (along, out) => [tx + ux * along + side * out, ty + uy * along];
    g.beginPath();
    g.moveTo(...at(2, 0));
    g.bezierCurveTo(...at(-4, 13), ...at(8, 26), ...at(1, 39));
    g.lineTo(...at(29, 39));
    g.bezierCurveTo(...at(36, 26), ...at(24, 13), ...at(30, 0));
    g.closePath();
    g.shadowColor = "#0005";
    g.shadowBlur = 5 * dpr;
    g.shadowOffsetY = 2 * dpr;
    g.fillStyle = now[id] === undefined ? PAPER : swatches[now[id]];
    g.fill();
    g.shadowColor = "transparent";
    g.lineWidth = 1.8;
    g.stroke();
    dot(g, tx, ty, 3.2, "#d9a441");
  }

  /* ---------- to, co się rusza ---------- */
  function wake() { frameId ||= requestAnimationFrame(tick); }
  function tick(time) {
    frameId = 0;
    if (!live || $("paint").hidden) return;
    const g = live;
    let moving = false;
    g.drawImage(still.canvas, 0, 0, W, H);
    if (pour) {
      const t = Math.min(1, (time - (pour.from ??= time)) / 380), size = Math.hypot(W, H) * t * t;
      g.save();
      g.clip(screen[pour.id], "evenodd");
      g.beginPath();
      for (let a = 0; a < 6.3; a += .2) g.lineTo(pour.x + Math.cos(a) * size * (1 + .12 * Math.sin(a * 5 + 1)), pour.y + Math.sin(a) * size * (1 + .1 * Math.cos(a * 4)));
      g.fillStyle = pour.paint === undefined ? PAPER : swatches[pour.paint];
      g.fill();
      g.restore();
      if (t < 1) moving = true;
      else settle();
    }
    if (!pour) for (const clash of clashes) {
      tremble(g, clash, time);
      moving = true;
    }
    if (tip) {
      g.strokeStyle = "#ffd21f";
      g.lineWidth = 5 + 2.5 * Math.sin(time / 210);
      g.shadowColor = "#fff";
      g.shadowBlur = 10 * dpr;
      for (const id of tip) g.stroke(screen[id]);
      g.shadowColor = "transparent";
      moving = true;
    }
    if (eager && !pressed) {
      g.strokeStyle = `rgba(255,196,0,${.45 + .4 * Math.sin(time / 330)})`;
      g.lineWidth = 5;
      for (const id of board.ids) if (now[id] === undefined) g.stroke(screen[id]);
      moving = true;
    }
    if (pressed) {
      g.fillStyle = chosen === SPONGE ? "#ffffff80" : PAINTS[chosen].color + "80";
      g.strokeStyle = "#fff";
      g.lineWidth = 3;
      g.fill(screen[pressed], "evenodd");
      g.stroke(screen[pressed]);
    }
    if (ripple) {
      const t = (time - (ripple.from ??= time)) / 520;
      if (t < 1) {
        g.lineWidth = 3 * (1 - t) + .5;
        g.strokeStyle = `rgba(255,255,255,${1 - t})`;
        for (const r of [8, 20]) { g.beginPath(); g.arc(ripple.x, ripple.y, r + 24 * t, 0, 7); g.stroke(); }
        moving = true;
      } else ripple = undefined;
    }
    if (shine) {
      // Błysk werniksu przechodzi przez gotową mapę.
      const t = (time - (shine.from ??= time)) / 1100, x = (W + H) * 1.2 * t - H;
      if (t < 1) {
        const band = g.createLinearGradient(x, 0, x + 120, 60);
        band.addColorStop(0, "#fff0"); band.addColorStop(.5, "#ffffffa6"); band.addColorStop(1, "#fff0");
        g.save();
        const all = new Path2D();
        for (const id of board.ids) all.addPath(screen[id]);
        g.clip(all, "evenodd");
        g.fillStyle = band;
        g.fillRect(0, 0, W, H);
        g.restore();
        moving = true;
      } else shine = undefined;
    }
    if (moving) wake();
  }
  // Zlewająca się granica: farba płynie w poprzek, a dawna linia drży. Bardzo krótką granicę pokazuje jeszcze kółko.
  function tremble(g, { lines, pair, span, mid }, time) {
    const { color, dark } = PAINTS[now[pair[0]]], strong = full(), size = strong ? 4.6 : 3;
    const wave = shift => {
      g.beginPath();
      for (const line of lines) {
        const at = line.map(([x, y, nx, ny], i) => {
          const soft = Math.min(1, i / 3, (line.length - 1 - i) / 3);
          const d = soft * size * (Math.sin(i * .8 + time / 62 + shift) + .6 * Math.sin(i * .37 - time / 95));
          return [x + nx * d, y + ny * d];
        });
        g.moveTo(...at[0]);
        at.slice(1).forEach(([x, y], i) => g.quadraticCurveTo(...at[i], (x + at[i][0]) / 2, (y + at[i][1]) / 2));
        g.lineTo(...at.at(-1));
      }
    };
    wave(0);
    g.strokeStyle = color;
    g.lineWidth = 11;
    g.stroke();
    g.strokeStyle = "#ffffffb0";
    g.lineWidth = 6;
    g.stroke();
    wave(1.4);
    g.setLineDash([7, 6]);
    g.strokeStyle = dark;
    g.lineWidth = 2.6;
    g.stroke();
    g.setLineDash([]);
    if (span < 22) {
      g.lineWidth = 3;
      g.beginPath();
      g.arc(...mid, 13 + 2.5 * Math.sin(time / 80), 0, 7);
      g.stroke();
    }
  }
  // Punkty co 5 px z kierunkiem w poprzek granicy.
  function resample(line) {
    const out = [];
    let rest = 0;
    line.slice(1).forEach(([x1, y1], i) => {
      const [x0, y0] = line[i], long = Math.hypot(x1 - x0, y1 - y0);
      for (; rest < long; rest += 5) out.push([x0 + (x1 - x0) * rest / long, y0 + (y1 - y0) * rest / long, (y0 - y1) / long, (x1 - x0) / long]);
      rest -= long;
    });
    // Kierunek uśredniony z sąsiadów, inaczej wstęga łamałaby się na każdym zakręcie granicy.
    return out.map(([x, y], i) => {
      const part = out.slice(Math.max(0, i - 3), i + 4), mean = k => part.reduce((sum, p) => sum + p[k], 0) / part.length;
      return [x, y, mean(2), mean(3)];
    });
  }
  function recount() {
    now = { ...board.given, ...round.fill };
    clashes = clashing(now);
    for (const clash of clashes) {
      clash.lines = clash.arcs.map(n => resample(board.sheet.lines[n].map(place)));
      const all = clash.lines.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
      clash.span = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      clash.mid = all[all.length >> 1].slice(0, 2);
    }
  }

  /* ---------- półka ze słoikami ---------- */
  function shelf() {
    const tools = [...Array(board.paints).keys(), ...(board.caps ? [SPONGE] : [])];
    $("shelf").replaceChildren(...tools.map(paint => {
      const jar = document.createElement("button"), shut = paint >= jars();
      jar.className = paint === SPONGE ? "jar sponge" : "jar";
      jar.dataset.paint = paint;
      jar.ariaLabel = paint === SPONGE ? "Gąbka" : "Farba " + (paint + 1);
      jar.classList.toggle("shut", shut);
      jar.innerHTML = paint === SPONGE ? "<i></i>" : '<i class="glass"><i class="paint"></i></i><i class="brush"></i>';
      if (paint !== SPONGE) {
        jar.style.setProperty("--tile", tileUrls[paint]);
        jar.style.setProperty("--dark", PAINTS[paint].dark);
      }
      jar.onpointerdown = e => grab(e, paint);
      return jar;
    }));
    $("shelf").hidden = won;
    $("goBtn").hidden = !won;
    refresh();
  }
  function refresh() {
    for (const jar of $("shelf").children) {
      const paint = +jar.dataset.paint;
      jar.classList.toggle("chosen", paint === chosen);
      if (!board.caps || paint === SPONGE) continue;
      jar.style.setProperty("--level", left(now, paint) / Math.max(...board.caps));
      jar.style.setProperty("--parts", Math.max(...board.caps));
    }
    // Na dwóch pierwszych planszach drżąca granica zaprasza do innych słoików.
    $("shelf").classList.toggle("invite", board.id < BASE + 2 && !!clashes.length);
    const spare = MAX_HINTS - spent();
    $("hintBtn").textContent = "💡" + spare;
    $("hintBtn").style.opacity = awake && spare && !won ? 1 : .5;
    $("lvlLabel").lastElementChild.textContent = board.id - BASE + 1;
  }
  function choose(paint) {
    chosen = paint;
    refresh();
  }
  const shake = (el, name = "shake") => {
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
  };

  /* ---------- malowanie ---------- */
  function dab(id, x, y) {
    const before = now[id], jar = $("shelf").querySelector(`[data-paint="${chosen}"]`), heard = call(id, x, y);
    if (won || board.given[id] !== undefined) {
      ripple = { x, y };
      wake();
      if (won) return sound("sea");
      KB.logAction("dry", { level: board.id, region: id });
      sound("dry");
      // Pierwsze dotknięcie podaje nazwę, a następne mówi, czemu farba się nie zmienia.
      if (!heard && KidsVoice.remind(pl.dry)) speak("dry");
      return;
    }
    if (chosen !== SPONGE && before !== chosen && left(now, chosen) < 1) {
      KB.logAction("empty_jar", { level: board.id, region: id, paint: chosen });
      sound("empty");
      return shake(jar);
    }
    pour = { id, x, y, paint: chosen === SPONGE ? undefined : chosen };
    sound(chosen === SPONGE ? "wash" : "paint");
    tip = undefined;
    eager = false;
    if (pour.paint === before) return wake();
    if (chosen === SPONGE) delete round.fill[id];
    else {
      round.fill[id] = chosen;
      round.paints++;
      // Zlane sąsiadki to pomyłka w dzienniku: inaczej poprawianie na ślepo uchodziłoby za plan.
      if (near(id).some(other => now[other] === chosen)) round.slips++;
    }
    if (round.paints >= WAKE_PAINTS) awake = true;
    recount();
    KB.logAction(chosen === SPONGE ? "wash" : "paint", { level: board.id, region: id, paint: chosen, clashes: clashes.length });
    if (full() && !clashes.length) finishing = true; // zapisze to dopiero finish()
    else {
      // Pierwsze pełne, ale zlane malowanie to nieudana próba. Następna dopiero po kilku poprawkach.
      if (full() && round.paints - (round.failed ?? -4) >= 4) {
        round.failed = round.paints;
        log(false);
      }
      KB.save(state);
      uncork();
    }
    refresh();
    wake();
  }
  // Farba rozlała się po krainie: teraz widać nowy kolor na stałe.
  function settle() {
    drawStill(pour.id);
    pour = undefined;
    live.drawImage(still.canvas, 0, 0, W, H);
    if (finishing) finish();
  }
  // Polski nie da się pomalować trzema farbami. Czwarty słoik otwiera się, gdy dziecko samo na to trafi.
  function uncork() {
    if (!board.lid || round.open) return;
    if (!full() && !board.ids.some(id => now[id] === undefined && !fitting(now, id).length)) return;
    round.open = true;
    KB.save(state);
    KB.logAction("lid", { level: board.id });
    setTimeout(() => {
      if (!round.open || $("paint").hidden) return;
      const jar = $("shelf").lastElementChild;
      jar.classList.remove("shut");
      shake(jar, "open");
      sound("cork");
      speak("four");
      refresh();
    }, 700);
  }
  // Nazwa krainy przy pierwszym dotknięciu na tej planszy; podpis pojawia się za każdym razem.
  function call(id, x, y) {
    const label = $("name");
    label.textContent = pl[id];
    const half = label.offsetWidth / 2 + 5; // długa nazwa nie może wyjść za brzeg
    label.style.left = Math.max(half, Math.min(W - half, x)) + "px";
    label.style.top = (y > 90 ? y - 74 : y + 44) + "px";
    shake(label, "show");
    if (named.has(id)) return false;
    named.add(id);
    speak(id, ...(LINES.en[id] ? [{ en: id }] : []));
    return true;
  }
  const spent = () => state.hintsByLevel[board.id] || 0;
  const seconds = () => Math.max(1, (Date.now() - started) / 1000);
  function log(success) {
    const hints = KidsHints.finish(state, board.id, spent(), success);
    KB.logLevel(board.id, success, round.slips, hints, round.paints, seconds());
    return hints;
  }
  function finish() {
    finishing = false;
    won = true;
    const { id } = board, last = !state.solved.includes(id) && state.solved.length === BOARDS.length - 1;
    const slips = round.slips, timeSec = seconds();
    if (!state.solved.includes(id)) state.solved.push(id);
    delete state.round;
    const hints = log(true);
    const quick = flow.record({ level: id - BASE + 1, success: true, mistakes: slips, hints, timeSec }).level > id - BASE + 2;
    // Po dwóch szybkich, samodzielnych wygranych omijamy jedną planszę z tej samej lekcji.
    const ahead = course.next(id);
    if (quick && state.skipped && ahead > id && BOARDS[ahead - BASE].lesson === board.lesson) {
      state.skipped.push(ahead);
      KB.logAction("skip", { level: id, skipped: ahead });
    }
    state.curLevel = last ? BASE : following();
    KB.save(state);
    KB.report(state.solved.length, state.solved.length === BOARDS.length);
    tip = undefined;
    named.clear(); // na gotowej mapie nazw można posłuchać jeszcze raz
    shine = {};
    $("goBtn").textContent = last ? "↺" : "▶";
    shelf();
    wake();
  }
  // Najpierw trasa, a na końcu plansze pominięte po drodze.
  function following() {
    if (course.next(board.id) === undefined && state.skipped) state.skipped = false;
    return course.next(board.id) ?? BASE + (board.id - BASE + 1) % BOARDS.length;
  }

  /* ---------- palec ---------- */
  // Kraina pod palcem: chorągiewka, środek małej krainy, piksel mapy, a tuż za brzegiem najbliższa kraina.
  function at(x, y) {
    const flag = flags.find(f => x >= f.x && x <= f.x + FLAG.w && y >= f.y && y <= f.y + FLAG.h);
    if (flag) return flag.id;
    const apart = id => { const [cx, cy] = place(middle(board, id)); return Math.hypot(x - cx, y - cy); };
    // Zapas wokół środka ma tylko kraina do pomalowania. Ta bez chorągiewki wygrywa, bo innego celu nie ma.
    const [small] = board.ids.filter(id => board.given[id] === undefined && radius(id) < REACH && apart(id) <= REACH)
      .sort((a, b) => (radius(a) < SMALL) - (radius(b) < SMALL) || apart(a) - apart(b));
    if (small) return small;
    let best = ownerAt(x, y), reach = 14;
    if (best < 0) for (let dx = -14; dx <= 14; dx += 2) for (let dy = -14; dy <= 14; dy += 2) {
      const owner = ownerAt(x + dx, y + dy), far = Math.hypot(dx, dy);
      if (owner >= 0 && far < reach) [best, reach] = [owner, far];
    }
    return board.ids[best];
  }
  const spot = e => {
    const box = $("mapStage").getBoundingClientRect();
    return [e.clientX - box.x, e.clientY - box.y];
  };
  function hover(e) {
    const id = at(...spot(e)), next = won || board.given[id] !== undefined ? undefined : id;
    if (next !== pressed) { pressed = next; wake(); }
  }
  function drop(e) {
    const [x, y] = spot(e), id = at(x, y);
    pressed = undefined;
    wake();
    if (id) return dab(id, x, y);
    if (x < 0 || y < 0 || x > W || y > H) return;
    KB.logAction("sea", { level: board.id });
    sound("sea");
    ripple = { x, y };
  }
  const idle = () => !finishing && !drag?.isActive();
  const release = () => { pressed = undefined; $("drop").hidden = true; wake(); };
  function press(e) {
    if (!idle()) return;
    if (pour) settle();
    drag = KidsSafeDrag.begin(e, { captureEl: $("mapStage"), onMove: hover, onEnd: drop, onCancel: release });
    if (drag) hover(e);
  }
  // Dotknięcie słoika wybiera farbę, a przeciągnięcie niesie z niego kroplę na mapę.
  function grab(e, paint) {
    if (!idle()) return;
    if (pour) settle();
    const jar = e.currentTarget, blob = $("drop");
    if (paint >= jars()) {
      KB.logAction("lid_tap", { level: board.id });
      sound("dry");
      return shake(jar);
    }
    drag = KidsSafeDrag.begin(e, {
      captureEl: jar, onCancel: release,
      onMove(m, { moved }) {
        if (!moved || (paint !== SPONGE && left(now, paint) < 1)) return;
        blob.hidden = false;
        blob.style.translate = `${m.clientX}px ${m.clientY}px`;
        hover(m);
      },
      onEnd(m) {
        const carried = !blob.hidden;
        release();
        if (carried) drop(m);
      }
    });
    if (!drag) return;
    choose(paint);
    blob.className = paint === SPONGE ? "sponge" : "";
    blob.style.setProperty("--tile", paint === SPONGE ? "none" : tileUrls[paint]);
    const dry = paint !== SPONGE && left(now, paint) < 1;
    sound(dry ? "empty" : "jar");
    if (dry) shake(jar);
    KB.logAction("jar", { level: board.id, paint });
  }

  /* ---------- plansza ---------- */
  function start(id, reset = false) {
    drag?.cancel();
    const opening = !board;
    board = BOARDS[id - BASE];
    borders = bordersOf(board);
    state.curLevel = id;
    // Reset czyści mapę, ale nie pomyłki. Inaczej próby na ślepo kończyłyby się czystą wygraną.
    if (reset || state.round?.id !== id) state.round = { id, fill: {}, paints: 0, slips: reset && !won ? round.slips : 0 };
    round = state.round;
    if (chosen >= jars() || (chosen === SPONGE && !board.caps)) chosen = 0;
    won = finishing = false;
    tip = pour = pressed = ripple = shine = undefined;
    started = Date.now();
    if (!reset) {
      named = new Set();
      awake = false;
      clearTimeout(waker);
      waker = setTimeout(() => { awake = true; if (!$("paint").hidden) refresh(); }, WAKE_MS);
    }
    eager = id < BASE + 2 && !Object.keys(round.fill).length;
    $("picker").hidden = true;
    KB.save(state);
    recount();
    shelf();
    if (live) fit();
    KB.logAction("level_start", { level: id, mode: "paint", step: id - BASE + 1, lesson: board.lesson + 1, scored: !board.easy, practice: !!board.easy, reset });
    if (reset) return;
    if (full() && !clashes.length) return finish(); // wyjście do atlasu przerwało ostatnie pociągnięcie
    // Zasada na dwóch pierwszych planszach wizyty, a potem tylko to, co nowe: mało farby albo inny kontynent.
    const rule = KidsVoice.introduce("paint", id), elsewhere = KidsVoice.changedGoal(board.place + (board.lesson === 6));
    const few = !opening && board.caps && KidsVoice.introduce("few", id);
    if (opening) KidsStart.goal(pl.paint);
    if (few || rule || elsewhere) speak(few ? "few" : rule ? "paint" : board.place.toLowerCase());
  }
  function fit() {
    view = zoomTo(frameOf(board), W, H, 9);
    screen = Object.fromEntries(board.ids.map(id => [id, onScreen(board.sheet.shape[id])]));
    swatches = tiles.map(canvas => {
      const pattern = live.createPattern(canvas, "repeat");
      pattern.setTransform({ a: .5, d: .5 });
      return pattern;
    });
    survey();
    plant();
    $("flags").replaceChildren(...flags.map(({ id, x, y }) => {
      const button = document.createElement("button");
      button.ariaLabel = pl[id];
      button.dataset.region = id;
      Object.assign(button.style, { left: x + "px", top: y + "px", width: FLAG.w + "px", height: FLAG.h + "px" });
      return button;
    }));
    atlas = drawAtlas();
    hills = drawHills();
    pour = undefined;
    recount();
    drawStill();
    wake();
    if (finishing) finish();
  }

  /* ---------- album plansz ---------- */
  function thumb(target) {
    const canvas = document.createElement("canvas"), g = canvas.getContext("2d"), was = [board, borders];
    canvas.width = 208;
    canvas.height = 160;
    // Zaliczona mapa jest w albumie pomalowana, nowa czeka z tym, co na niej już wyschło.
    [board, borders] = [target, bordersOf(target)];
    const fill = state.solved.includes(target.id) ? complete(target.given) : target.given, m = zoomTo(frameOf(target), 208, 160, 8);
    [board, borders] = was;
    const lines = {}, line = n => lines[n] ??= thin(target.sheet.lines[n], through(m), 2);
    g.lineJoin = "round";
    g.strokeStyle = INK;
    g.lineWidth = 2.5;
    for (const id of target.ids) {
      const path = outline(target.sheet.r[id], line);
      g.fillStyle = fill[id] === undefined ? PAPER : PAINTS[fill[id]].color;
      g.fill(path, "evenodd");
      g.stroke(path);
    }
    return canvas;
  }
  function album(n) {
    page = n;
    const first = BOARDS[page * PER_LESSON];
    $("lesson").textContent = `${page + 1}. ${pl[first.place.toLowerCase()]}`;
    $("prevPage").disabled = !page;
    $("nextPage").disabled = page === SHEETS.length - 1;
    $("levels").replaceChildren(...BOARDS.slice(page * PER_LESSON, (page + 1) * PER_LESSON).map(target => {
      const button = document.createElement("button"), number = document.createElement("b"), done = state.solved.includes(target.id);
      number.textContent = (done ? "★ " : "") + (target.id - BASE + 1);
      button.classList.toggle("won", done);
      button.classList.toggle("here", target === board);
      button.append(thumb(target), number);
      button.onclick = () => {
        // Ta sama plansza gra dalej. Nowy start wyglądałby w raporcie na porzucenie.
        if (target === board && !won) return $("closePicker").click();
        KB.logAction("level_pick", { to: target.id });
        KB.stopSpeak();
        start(target.id);
      };
      return button;
    }));
    $("picker").hidden = false;
  }

  /* ---------- wejście i wyjście ---------- */
  function enter() {
    if (!course) {
      state.solved ??= [];
      state.skipped ??= [];
      course = KidsCourse.track(state, BOARDS.map(({ id }) => id), () => state.solved.concat(state.skipped || []));
      flow = KidsFlow.create({ kind: "mission", max: BOARDS.length, allowSkip: true });
      if (!BOARDS[state.curLevel - BASE]) state.curLevel = BASE;
      if (course.gap !== undefined) state.curLevel = course.gap;
      $("mapStage").onpointerdown = press;
      $("goBtn").onclick = () => { KB.stopSpeak(); start(state.curLevel); };
      $("prevPage").onclick = () => album(page - 1);
      $("nextPage").onclick = () => album(page + 1);
      $("closePicker").onclick = () => { $("picker").hidden = true; };
      start(state.curLevel);
      KidsLab.canvas($("mapCanvas"), $("mapStage"), size => {
        if (size.width < 201) return; // schowana w atlasie
        drag?.cancel();
        ({ ctx: live, width: W, height: H, dpr } = size);
        live.lineJoin = live.lineCap = "round";
        fit();
      });
    } else start(state.curLevel);
  }
  function hint() {
    if (won || finishing) return;
    const hintsUsed = spent();
    if (hintsUsed >= MAX_HINTS || !awake) {
      KB.logAction(hintsUsed < MAX_HINTS ? "hint_early" : "hint_blocked", { level: board.id, hintsUsed });
      return shake($("hintBtn"));
    }
    const { ids, say } = advice();
    tip = ids;
    state.hintsByLevel[board.id] = hintsUsed + 1;
    KB.save(state);
    KB.logAction("hint", { level: board.id, regions: ids, kind: say, hintsUsed: hintsUsed + 1 });
    refresh();
    wake();
    speak(say);
  }
  function restart() {
    if (finishing) return;
    KB.logAction("reset", { level: board.id });
    start(board.id, true);
  }
  return { enter, hint, restart, album: () => { if (!finishing) album(board.lesson); } };
})();
