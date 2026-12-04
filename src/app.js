// Shelfwell page glue: read the form, run the engine in core.js, show how many
// brackets the shelf wants and how far it would dip, draw the shelf sagging
// between its brackets to scale, keep a share link in the URL, and tell Brack
// what's happening. The sums all live in core.js.
(function () {
  "use strict";
  var S = window.Shelfwell;
  var $ = function (id) { return document.getElementById(id); };
  var ids = ["length", "unit", "depth", "thick", "material", "load", "weight", "firm"];
  var el = {};
  ids.forEach(function (id) { el[id] = $(id); });
  var out = $("out");

  function readState() {
    var s = {};
    ids.forEach(function (id) {
      s[id] = el[id].type === "checkbox" ? (el[id].checked ? "1" : "") : el[id].value;
    });
    return s;
  }

  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]; }); }

  // A front view of the shelf dipping between its brackets. The dip is tiny in
  // real life (under a couple of millimetres), so it's drawn larger than life
  // against a dashed flat line — the number beside it is the true dip in mm.
  function drawShelf(r) {
    var vw = 340, vh = 150, pad = 18;
    var innerW = vw - pad * 2;
    var Lmm = r.lengthMm;
    var sx = innerW / Lmm;
    var x0 = pad, baseY = 58, board = 9;

    function X(mm) { return x0 + mm * sx; }

    // bracket x-positions: an overhang in from each end, the rest shared evenly
    var o = r.overhangMm, n = r.brackets;
    var xs = [];
    if (n < 2) xs = [Lmm / 2];
    else for (var i = 0; i < n; i++) xs.push(o + i * (Lmm - 2 * o) / (n - 1));

    // how far to draw the dip: scale the real dip up so it reads, with a small
    // floor if there's any sag at all and a cap so it never looks alarming
    var visDip = Math.max(r.dipMm > 0.02 ? 5 : 0, Math.min(18, r.dipMm * 7));

    var g = ['<svg class="plan" viewBox="0 0 ' + vw + ' ' + vh + '" role="img" aria-label="The shelf on ' + n + ' brackets, dipping about ' + r.dipMm + ' mm between them">'];

    // the wall behind
    g.push('<rect x="0" y="0" width="' + vw + '" height="' + (baseY - 2) + '" fill="var(--wall)"/>');
    // a dashed flat reference line where a stiff shelf would sit
    g.push('<line x1="' + X(0) + '" y1="' + baseY + '" x2="' + X(Lmm) + '" y2="' + baseY + '" stroke="var(--muted)" stroke-width="1" stroke-dasharray="4 3" opacity="0.7"/>');

    // the sagging board, sampled across its length; flat over the overhangs,
    // a dip in each span that is zero at the brackets and deepest in the middle
    function dipAt(mm) {
      if (n < 2) return 0;
      if (mm <= xs[0] || mm >= xs[n - 1]) return 0;
      for (var k = 0; k < n - 1; k++) {
        if (mm >= xs[k] && mm <= xs[k + 1]) {
          var t = (mm - xs[k]) / (xs[k + 1] - xs[k]);
          return 4 * t * (1 - t) * visDip;
        }
      }
      return 0;
    }
    var top = [], bot = [];
    for (var mm = 0; mm <= Lmm; mm += Lmm / 48) {
      var y = baseY + dipAt(mm);
      top.push(X(mm).toFixed(1) + "," + y.toFixed(1));
      bot.push(X(mm).toFixed(1) + "," + (y + board).toFixed(1));
    }
    bot.reverse();
    g.push('<polygon points="' + top.concat(bot).join(" ") + '" fill="var(--shelf)" stroke="var(--shelf-edge)" stroke-width="1"/>');

    // a weight band sitting on the board to show the load
    g.push('<rect x="' + X(o) + '" y="' + (baseY - 10) + '" width="' + ((Lmm - 2 * o) * sx) + '" height="8" rx="2" fill="var(--load)" opacity="0.8"/>');
    g.push('<text x="' + X(Lmm / 2) + '" y="' + (baseY - 13) + '" text-anchor="middle" font-size="9" fill="var(--muted)">' + r.totalKg + ' kg</text>');

    // the brackets, little L-shapes under each support point
    xs.forEach(function (mm) {
      var bx = X(mm), by = baseY + board;
      g.push('<path d="M' + bx + ' ' + by + ' l0 20 l14 0 l0 -3 l-11 0 l0 -17 z" fill="var(--bracket)"/>');
      g.push('<path d="M' + bx + ' ' + by + ' l0 20 l14 0 l0 -3 l-11 0 l0 -17 z" fill="none" stroke="var(--bracket-edge)" stroke-width="0.8"/>');
    });

    // span dimension between the first two brackets
    if (n >= 2) {
      var a = X(xs[0]), b = X(xs[1]), yd = baseY + board + 30;
      g.push('<line x1="' + a + '" y1="' + yd + '" x2="' + b + '" y2="' + yd + '" stroke="var(--muted)" stroke-width="1"/>');
      g.push('<line x1="' + a + '" y1="' + (yd - 3) + '" x2="' + a + '" y2="' + (yd + 3) + '" stroke="var(--muted)" stroke-width="1"/>');
      g.push('<line x1="' + b + '" y1="' + (yd - 3) + '" x2="' + b + '" y2="' + (yd + 3) + '" stroke="var(--muted)" stroke-width="1"/>');
      g.push('<text x="' + ((a + b) / 2) + '" y="' + (yd + 12) + '" text-anchor="middle" font-size="10" fill="var(--muted)">' + r.spanMm + ' mm apart</text>');
    }

    g.push('<text x="' + x0 + '" y="' + (vh - 4) + '" font-size="10" fill="var(--muted)">' + r.lengthMm + ' mm long · dips ~' + r.dipMm + ' mm</text>');
    g.push('</svg>');
    return g.join("");
  }

  var MAT_NAME = { pine: "pine", hardwood: "hardwood", plywood: "plywood", mdf: "MDF", chipboard: "chipboard", glass: "glass" };

  function render(r) {
    if (!r) {
      out.innerHTML = "";
      window.Brack && window.Brack.context("start");
      return;
    }

    var verdictText = r.verdict === "firm"
      ? "This sits firm — no dip you'd notice."
      : (r.verdict === "slight" ? "A slight dip, fine for most rooms." : "It will sag. Add a bracket or go thicker.");

    var cards = [
      ["brackets", r.brackets, r.spanMm + " mm apart, " + r.overhangMm + " mm past each end"],
      ["the dip", "~" + r.dipMm + " mm", "in the middle of a span, under " + r.totalKg + " kg"],
      ["shelf", r.thickMm + " mm " + MAT_NAME[r.material], r.depthMm + " mm deep, " + r.lengthMm + " mm long"]
    ];
    var cardHtml = cards.map(function (c) {
      return '<div class="card"><div class="n">' + esc(c[1]) + '</div><div class="k">' + esc(c[0]) + '</div><div class="x">' + esc(c[2]) + '</div></div>';
    }).join("");

    var notes = [];
    var vClass = r.verdict === "firm" ? "good" : (r.verdict === "slight" ? "" : "warn");
    notes.push('<div class="note ' + vClass + '"><b>' + (r.brackets) + ' brackets:</b> ' + verdictText + ' With two brackets this board would dip about ' + r.dip2Mm + ' mm; at ' + r.brackets + ' it comes down to ' + r.dipMm + ' mm.</div>');

    notes.push('<div class="note"><b>Thickness beats width:</b> a shelf dips on its thickness cubed, so stepping an 18 mm board up to 22 or 25 mm stiffens it far more than making it deeper. A deeper shelf carries more but does not sag less.</div>');

    notes.push('<div class="note"><b>Its own weight counts:</b> this board weighs about ' + r.selfPerMKg + ' kg per metre (' + r.selfKg + ' kg across its length), and that is in the dip above before you put anything on it. A dense or thick board over a long span sags on its own weight alone, which is why the sum adds it to the ' + r.perMKg + ' kg per metre you load on.</div>');

    notes.push('<div class="note"><b>Fixing to the wall:</b> on a stud or plasterboard wall, try to land the brackets on the studs (usually 400 mm apart) so the screws bite into timber; where one falls on bare plasterboard, use a heavy-duty cavity anchor rated for the share of the load. On masonry, plug and screw into the brick, not the mortar line.</div>');

    if (r.overhangWarn) {
      notes.push('<div class="note warn"><b>The ends:</b> the shelf hangs a long way past the end brackets, so a weight right on a tip can see-saw. Move the end brackets nearer the ends, or keep heavy things between them.</div>');
    }

    if (r.glassNote) {
      notes.push('<div class="note warn"><b>Glass:</b> a glass shelf is sized by what it can take before it breaks, not by how far it dips, and it must be toughened. Follow a glass-shelf load table for the span and thickness rather than this guide, and never use annealed (ordinary) glass.</div>');
    }

    out.innerHTML =
      '<div class="headline"><div class="big"><span>' + r.brackets + '</span> brackets · dips <span>~' + r.dipMm + ' mm</span></div>' +
      '<div class="sub">' + r.lengthMm + ' mm ' + MAT_NAME[r.material] + ' shelf · ' + r.totalKg + ' kg on it · ' + (r.firm ? "firm" : "everyday") + ' setting</div></div>' +
      '<div class="cards">' + cardHtml + '</div>' +
      drawShelf(r) +
      notes.join("");

    if (window.Brack) {
      window.Brack.context(r.verdict === "sag" ? "sag" : "result");
      window.Brack.react(r.verdict === "sag" ? "care" : "happy");
    }
  }

  function run() {
    var s = readState();
    render(S.plan({
      length: s.length, unit: s.unit,
      depthMm: s.depth, thickMm: s.thick,
      material: s.material, load: s.load,
      totalKg: s.weight, firm: s.firm === "1"
    }));
    syncUrl(s);
  }

  function syncUrl(s) {
    try {
      var q = Object.keys(s).filter(function (k) { return s[k] !== ""; })
        .map(function (k) { return k + "=" + encodeURIComponent(s[k]); }).join("&");
      history.replaceState(null, "", q ? "#" + q : location.pathname);
    } catch (e) {}
  }

  function loadFromUrl() {
    try {
      var h = (location.hash || "").replace(/^#/, "");
      if (!h) return;
      h.split("&").forEach(function (pair) {
        var kv = pair.split("=");
        var k = decodeURIComponent(kv[0] || ""), v = decodeURIComponent(kv[1] || "");
        if (el[k] == null) return;
        if (el[k].type === "checkbox") el[k].checked = v === "1";
        else el[k].value = v;
      });
    } catch (e) {}
  }

  ids.forEach(function (id) {
    el[id].addEventListener("input", run);
    el[id].addEventListener("change", run);
  });
  loadFromUrl();
  run();
})();
