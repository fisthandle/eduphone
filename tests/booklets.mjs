// Książeczki do druku (web/druk/ksiazeczki.html): teksty i rysunki są z gry „Czytam i Otwieram Świat”, strony 61–100.
// Gra rysuje na canvasie. Tutaj jej własne funkcje rysujące zapisują te same kształty jako SVG.
// Po zmianie w grze: UPDATE_BOOKLETS=1 E2E_FILTER='Flow 7:' node tests/test_kids_e2e_flow.mjs
export async function fillBooklets(page, html) {
  const { list, symbols, gradients } = await page.evaluate(() => {
    const n = v => +(+v).toFixed(2), symbols = {}, gradients = {}, known = {};
    let shapes = [], open = [];
    const paint = (fill, stroke, width = 2) => ` fill="${fill || "none"}"` + (stroke ? ` stroke="${stroke}"${n(width) === 2 ? "" : ` stroke-width="${n(width)}"`}` : "");
    const turn = how => { shapes.push(`<g transform="${how}">`); open[open.length - 1]++; };
    const pen = {
      save() { open.push(0); },
      restore() { for (let i = open.pop(); i; i--) shapes.push("</g>"); },
      translate(x, y) { if (x || y) turn(`translate(${n(x)} ${n(y)})`); },
      rotate(a) { if (a) turn(`rotate(${n(a * 180 / Math.PI)})`); },
      scale(x, y) { if (x !== 1 || y !== 1) turn(`scale(${n(x)} ${n(y)})`); },
    };
    window.rect = (x, y, w, h, r, ...look) => shapes.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${n(r)}"` : ""}${paint(...look)}/>`);
    window.oval = (x, y, rx, ry, ...look) => shapes.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}"${paint(...look)}/>`);
    window.path = (d, ...look) => shapes.push(`<path d="${d}"${paint(...look)}/>`);
    window.segment = (x, y, X, Y, color, width) => shapes.push(`<path d="M${n(x)} ${n(y)}L${n(X)} ${n(Y)}"${paint(null, color, width)}/>`);
    window.glow = () => {};
    window.grad = (...line) => {
      const id = known[line] ??= "g" + (Object.keys(known).length + 1), [x, y, X, Y, ...colors] = line;
      gradients[id] = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(x)}" y1="${n(y)}" x2="${n(X)}" y2="${n(Y)}">${colors.map((v, i) => `<stop offset="${n(i / (colors.length - 1))}" stop-color="${v}"/>`).join("")}</linearGradient>`;
      return `url(#${id})`;
    };
    window.local = (x, y, s, fn, angle = 0) => { pen.save(); pen.translate(x, y); pen.rotate(angle); pen.scale(s, s); fn(); pen.restore(); };
    const draw = id => {
      if (symbols[id]) return;
      shapes = []; open = [0];
      const canvas = c;
      c = pen; now = 350 * Math.PI; // ta chwila animacji: nikt nie mruga ani nie macha
      drawProp({ ...prop(id), x: 0 });
      c = canvas;
      symbols[id] = shapes.join("");
    };
    // W grze rzeczy stają za każdym razem inaczej. Na kartce kolejność jest jedna, więc trzeba ją raz pomieszać.
    const mix = (items, seed) => {
      for (let i = items.length - 1; i; i--) {
        seed = seed * 1103515245 + 12345 & 0x7fffffff;
        const j = (seed >> 8) % (i + 1);
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items.join(" ");
    };
    state.lang = "pl";
    const list = books.map(book => ({
      title: book.pl, cover: book.cover, hero: book.hero,
      pages: book.ids.map(id => {
        const { items, rows, quiz, steps, paper, verses } = levels[id - 1];
        const ids = rows || [mix(items.split(" "), id * 7919 + 13)];
        [book.hero, ...ids].join(" ").split(" ").forEach(draw);
        return {
          text: quiz ? [..."abc"].map(k => LINES.pl["s" + id + k]) : LINES.pl["s" + id], rows: ids, shelves: !!rows || undefined,
          draw: quiz ? undefined : steps.length > 1 ? 2 : steps[0].length - 1, paper, verses,
        };
      }),
    }));
    return { list, symbols, gradients };
  });
  const plain = value => JSON.stringify(value).replace(/"(\w+)":/g, "$1:");
  const art = Object.keys(symbols).sort().map(id => `<symbol id="${id}" viewBox="-84 -84 168 168">${symbols[id]}</symbol>`);
  const fills = Object.keys(gradients).filter(id => art.some(shape => shape.includes(`url(#${id})`))).map(id => gradients[id]);
  const drawings = `<defs>\n${fills.join("\n")}\n</defs>\n${art.join("\n")}\n`;
  const texts = list.map(({ pages, ...book }) => `  ${plain(book).slice(0, -1)},pages:[\n${pages.map(p => `    ${plain(p)}`).join(",\n")}\n  ]}`).join(",\n");
  return html
    .replace(/(<!-- Rysunki z gry[^\n]*\n)[^]*?(?=<!-- Koniec rysunków)/, (_, head) => head + drawings)
    .replace(/(const BOOKS = \[\n)[^]*?(?=\n\];)/, (_, head) => head + texts);
}
