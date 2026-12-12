/* Wander Venture – seasonal overlay controller.
   Christmas + New Year decorations (garland, golden fairy lights, ornaments, gold accents, snow)
   switch OFF automatically once theme.christmasUntil has passed (default: 5 Jan 2027, 23:59 IST).
   The Winter Collection section is controlled separately (see wv-home.js / theme.winterCollection*). */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hero, snow, built = null, lastW = 0, timer;

  function theme() { return (window.WVContent && WVContent.get().theme) || {}; }
  function isLive(t) {
    if (!(t.christmasEnabled || t.newYearEnabled)) return false;
    var end = Date.parse(t.christmasUntil || "2027-01-05T23:59:59+05:30");
    return isNaN(end) ? true : Date.now() <= end;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function el(name, attrs) {
    var e = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }

  function clear() {
    [".wv-season-hero", ".wv-season-ny", ".wv-snow"].forEach(function (s) {
      Array.prototype.forEach.call(document.querySelectorAll(s), function (n) { n.parentNode.removeChild(n); });
    });
    document.documentElement.removeAttribute("data-wv-season");
    built = null;
  }

  function buildGarland(t) {
    hero = document.querySelector(".hero");
    if (!hero) return;
    var W = hero.clientWidth || window.innerWidth;
    lastW = W;
    var small = W < 640;
    var H = small ? 112 : 150;
    var swagW = small ? 150 : 250;
    var n = Math.max(2, Math.round(W / swagW));
    var sw = W / n, depth = small ? 14 : 22, y0 = 10;

    var wrap = document.createElement("div");
    wrap.className = "wv-season-hero";
    wrap.setAttribute("aria-hidden", "true");
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "none", focusable: "false" });

    var gBase = el("g"), gNeedle = el("g"), gBerry = el("g"), gBulb = el("g"), gOrn = el("g");
    var palette = ["#C8102E", "#F6B84B", "#0F2D5C", "#C8102E", "#E8E8F0"];
    var k = 0;
    for (var i = 0; i < n; i++) {
      var x0 = i * sw, x1 = x0 + sw, cx = x0 + sw / 2, cy = y0 + depth * 2;
      var d = "M" + x0.toFixed(1) + "," + y0 + " Q" + cx.toFixed(1) + "," + cy + " " + x1.toFixed(1) + "," + y0;
      gBase.appendChild(el("path", { "class": "wv-gar-base", d: d }));
      gNeedle.appendChild(el("path", { "class": "wv-gar-needle", d: d }));
      gNeedle.appendChild(el("path", { "class": "wv-gar-needle2", d: d }));
      var bulbs = small ? 4 : 6;
      for (var j = 0; j < bulbs; j++) {
        var tt = (j + 0.5) / bulbs;
        var x = (1 - tt) * (1 - tt) * x0 + 2 * (1 - tt) * tt * cx + tt * tt * x1;
        var y = (1 - tt) * (1 - tt) * y0 + 2 * (1 - tt) * tt * cy + tt * tt * y0;
        var b = el("circle", { "class": "wv-bulb" + (k % 3 === 0 ? " alt" : ""), cx: x.toFixed(1), cy: (y + 6).toFixed(1), r: small ? 2.6 : 3.4 });
        b.style.setProperty("--d", rnd(2.2, 4.6).toFixed(2) + "s");
        b.style.setProperty("--t", "-" + rnd(0, 4).toFixed(2) + "s");
        gBulb.appendChild(b);
        if (j % 2 === 0) gBerry.appendChild(el("circle", { "class": "wv-berry", cx: (x + 6).toFixed(1), cy: (y + 1).toFixed(1), r: 2.4 }));
        k++;
      }
      // ornament hanging from the middle of each swag
      var ox = cx, oy = y0 + depth + 6;
      var len = small ? 18 + (i % 3) * 8 : 24 + (i % 3) * 12;
      var col = palette[i % palette.length];
      var g = el("g", { "class": "wv-orn" });
      g.style.setProperty("--t", "-" + (i * 0.9).toFixed(1) + "s");
      g.appendChild(el("line", { "class": "wv-orn-line", x1: ox.toFixed(1), y1: oy, x2: ox.toFixed(1), y2: oy + len }));
      g.appendChild(el("rect", { "class": "wv-orn-cap", x: (ox - 2.5).toFixed(1), y: oy + len - 1, width: 5, height: 4, rx: 1 }));
      g.appendChild(el("circle", { cx: ox.toFixed(1), cy: oy + len + (small ? 9 : 11), r: small ? 8 : 10, fill: col }));
      g.appendChild(el("circle", { cx: (ox - 3).toFixed(1), cy: oy + len + (small ? 6 : 8), r: 2.2, fill: "rgba(255,255,255,.55)" }));
      gOrn.appendChild(g);
    }
    [gBase, gNeedle, gBerry, gBulb, gOrn].forEach(function (g) { svg.appendChild(g); });
    wrap.appendChild(svg);
    hero.insertBefore(wrap, hero.firstChild);

    if (t.newYearEnabled !== false) {
      var ny = document.createElement("div");
      ny.className = "wv-season-ny";
      ny.setAttribute("aria-hidden", "true");
      var spots = [[7, 56, 20], [92, 60, 18], [15, 80, 12], [84, 82, 14], [50, 90, 10], [30, 68, 9], [68, 72, 11]];
      spots.forEach(function (p, idx) {
        var s = document.createElement("span");
        s.className = "wv-spark";
        s.textContent = "\u2726";
        s.style.left = p[0] + "%"; s.style.top = p[1] + "%"; s.style.fontSize = p[2] + "px";
        s.style.setProperty("--d", (2.6 + idx * 0.4).toFixed(1) + "s");
        s.style.setProperty("--t", "-" + (idx * 0.7).toFixed(1) + "s");
        ny.appendChild(s);
      });
      hero.appendChild(ny);
    }
  }

  function buildSnow(t) {
    if (reduce || t.snowEnabled === false) return;
    var n = window.innerWidth < 640 ? 14 : 26;
    snow = document.createElement("div");
    snow.className = "wv-snow";
    snow.setAttribute("aria-hidden", "true");
    for (var i = 0; i < n; i++) {
      var f = document.createElement("i");
      f.style.setProperty("--x", rnd(0, 100).toFixed(1) + "%");
      f.style.setProperty("--s", rnd(3, 7).toFixed(1) + "px");
      f.style.setProperty("--o", rnd(0.45, 0.9).toFixed(2));
      f.style.setProperty("--dur", rnd(11, 22).toFixed(1) + "s");
      f.style.setProperty("--del", "-" + rnd(0, 20).toFixed(1) + "s");
      f.style.setProperty("--dx", rnd(-60, 60).toFixed(0) + "px");
      snow.appendChild(f);
    }
    document.body.appendChild(snow);
  }

  function render() {
    var t = theme();
    var live = isLive(t);
    var sig = live ? JSON.stringify([t.christmasEnabled, t.newYearEnabled, t.snowEnabled]) : "off";
    if (built === sig && live) return;
    clear();
    if (!live) { document.documentElement.setAttribute("data-wv-season", "off"); built = "off"; return; }
    buildGarland(t);
    buildSnow(t);
    document.documentElement.setAttribute("data-wv-season", "on");
    built = sig;
  }

  function init() {
    render();
    if (window.WVContent) WVContent.ready.then(render);
    // live expiry check, in case the page is left open across the deadline
    setInterval(function () { if (!isLive(theme())) { clear(); built = "off"; } }, 60000);
    window.addEventListener("resize", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (document.documentElement.getAttribute("data-wv-season") !== "on" || !hero) return;
        if (Math.abs((hero.clientWidth || 0) - lastW) > 60) { built = null; render(); }   // ignore mobile address-bar changes
      }, 300);
    });
    document.addEventListener("visibilitychange", function () {
      document.documentElement.classList.toggle("wv-season-paused", document.hidden);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  window.WVSeason = { isLive: function () { return isLive(theme()); }, render: render };
})();
