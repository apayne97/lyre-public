// Mockup-only drawing helper for ADR 0009 (not app code). Draws a one-voice
// treble staff with repeat barlines; `style` "A" = plain dots barlines + ×N
// above the closing barline, "B" = same barlines + a bracket lane above the staff.
function drawMock(host, o) {
  const NS = "http://www.w3.org/2000/svg", S = 14, topY = 90, x0 = 16, startX = 90, barW = 230;
  const svg = document.createElementNS(NS, "svg");
  const W = startX + o.bars.length * barW + 30;
  svg.setAttribute("width", W); svg.setAttribute("height", 200); svg.setAttribute("viewBox", `0 0 ${W} 200`);
  const add = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; svg.appendChild(e); return e; };
  const bottom = topY + 4 * S, ink = "#222";
  for (let i = 0; i < 5; i++) add("line", { x1: x0, x2: startX + o.bars.length * barW, y1: topY + i * S, y2: topY + i * S, stroke: ink, "stroke-width": 1.5 });
  add("text", { x: x0 + 6, y: topY + 3.3 * S, "font-size": 92, fill: ink }, "𝄞");
  const bx = i => startX + i * barW;
  const line = (x, w) => add("line", { x1: x, x2: x, y1: topY, y2: bottom, stroke: ink, "stroke-width": w });
  const dots = x => [1.5, 2.5].forEach(k => add("circle", { cx: x, cy: topY + k * S, r: 2.6, fill: ink }));
  for (let i = 0; i <= o.bars.length; i++) {
    const opens = o.repeats.find(r => r.from === i), closes = o.repeats.find(r => r.to === i);
    const x = bx(i);
    if (closes) { dots(x - 13); line(x - 7, 1.5); line(x, 4); }
    if (opens) { line(x, 4); line(x + 7, 1.5); dots(x + 13); }
    if (!closes && !opens) line(x, i === 0 || i === o.bars.length ? 4 : 1.5);
    if (closes) {
      if (o.style === "A") add("text", { x: x - 4, y: topY - 12, "text-anchor": "end", "font-size": 15, "font-style": "italic", fill: ink }, "×" + closes.times);
      else {
        const sx = bx(closes.from) + (closes.from === 0 ? 0 : 0);
        add("polyline", { points: `${sx + 2},${topY - 22} ${sx + 2},${topY - 40} ${x - 2},${topY - 40} ${x - 2},${topY - 22}`, fill: "none", stroke: "#2a6", "stroke-width": 1.5 });
        add("text", { x: sx + 8, y: topY - 44, "font-size": 14, "font-weight": 700, fill: "#2a6" }, closes.times + "×");
      }
    }
  }
  o.bars.forEach((bar, i) => {
    if (bar.chord) add("text", { x: bx(i) + 24, y: topY - 8, "font-size": 18, "font-weight": 700, fill: ink }, bar.chord);
    bar.notes.forEach((hs, k) => {
      const x = bx(i) + 34 + k * (barW - 60) / Math.max(1, bar.notes.length), y = bottom - hs * S / 2;
      if (hs <= -2) add("line", { x1: x - 13, x2: x + 13, y1: bottom + (-hs - 0) * S / 2 - (hs === -2 ? 0 : 0), y2: bottom + (-hs) * S / 2, stroke: ink, "stroke-width": 1.5 });
      add("ellipse", { cx: x, cy: y, rx: 8, ry: 6, fill: ink, transform: `rotate(-20 ${x} ${y})` });
      add("line", { x1: x + 7.5, x2: x + 7.5, y1: y, y2: y - 34, stroke: ink, "stroke-width": 1.8 });
    });
  });
  host.appendChild(svg);
}
