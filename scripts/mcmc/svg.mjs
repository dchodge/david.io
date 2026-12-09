// Tiny monochrome SVG builder for the "12 Days of MCMC" static figures.

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== "" && v != null).map(([k, v]) => `${k}="${esc(v)}"`).join(" ");

export function linePath(xs, ys) {
  return xs.map((x, i) => `${i ? "L" : "M"}${x.toFixed(1)},${ys[i].toFixed(1)}`).join("");
}

export class Svg {
  constructor(w, h) {
    this.w = w; this.h = h; this.parts = [];
  }
  add(tag, a, body) { this.parts.push(body == null ? `<${tag} ${attrs(a)}/>` : `<${tag} ${attrs(a)}>${body}</${tag}>`); }
  line(x1, y1, x2, y2, a = {}) { this.add("line", { x1, y1, x2, y2, stroke: "#161616", ...a }); }
  rect(x, y, width, height, a = {}) { this.add("rect", { x, y, width, height, fill: "none", stroke: "#161616", ...a }); }
  circle(cx, cy, r, a = {}) { this.add("circle", { cx, cy, r, fill: "#161616", stroke: "#161616", ...a }); }
  path(d, a = {}) { this.add("path", { d, fill: "none", stroke: "#161616", ...a }); }
  text(x, y, s, a = {}) { this.add("text", { x, y, fill: "#161616", ...a }, esc(s)); }

  // Framed axes; returns scale functions X, Y.
  axes(box, dom, { xTicks = [], yTicks = [], xLabel = "", yLabel = "" } = {}) {
    const X = (v) => box.x + (v - dom.x[0]) / (dom.x[1] - dom.x[0]) * box.w;
    const Y = (v) => box.y + (1 - (v - dom.y[0]) / (dom.y[1] - dom.y[0])) * box.h;
    this.rect(box.x, box.y, box.w, box.h, { "stroke-width": 1.2 });
    for (const t of xTicks) {
      this.line(X(t), box.y + box.h, X(t), box.y + box.h + 4);
      this.text(X(t), box.y + box.h + 16, t, { "text-anchor": "middle", "font-size": 12 });
    }
    for (const t of yTicks) {
      this.line(box.x - 4, Y(t), box.x, Y(t));
      this.text(box.x - 7, Y(t) + 4, t, { "text-anchor": "end", "font-size": 12 });
    }
    if (xLabel) this.text(box.x + box.w / 2, box.y + box.h + 32, xLabel, { "text-anchor": "middle", "font-size": 13 });
    if (yLabel) this.text(14, box.y + box.h / 2, yLabel, { "text-anchor": "middle", "font-size": 13, transform: `rotate(-90 14 ${box.y + box.h / 2})` });
    return { X, Y };
  }

  toString() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" font-family="Menlo, Consolas, monospace">` +
      `<rect width="100%" height="100%" fill="#ffffff"/>${this.parts.join("")}</svg>\n`;
  }
}
