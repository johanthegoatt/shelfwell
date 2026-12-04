// Shelfwell core: will the shelf sag, and how many brackets does it need?
// No DOM in here, so the same file runs in the page and under `node --test`.
//
// The idea in plain terms. A shelf is a little beam. It rests on brackets, and
// between any two brackets it dips in the middle under the weight on it. How far
// it dips depends on four things: how far apart the brackets are, how heavy the
// load is, how thick the shelf is, and what it's made of. Thickness matters most
// by a mile, because it counts three times over (it's cubed in the sum below),
// so a slightly thicker shelf is far stiffer than a wider one.
//
// The maths is the standard one for a loaded beam sitting on two supports, the
// same formula a woodworker's "sagulator" uses:
//
//     dip = 5 * w * span^4 / (384 * E * I)
//
//   w    = the weight per metre along the shelf
//   span = the clear distance between two brackets
//   E    = how stiff the material is (its modulus of elasticity)
//   I    = the stiffness of the shelf's shape = depth * thickness^3 / 12
//
// Shelfwell works out, for the shelf you describe and the weight you'll put on
// it, how far the middle would dip, and then adds brackets until that dip is
// small enough not to show. "Small enough" is judged two ways: a firm shelf dips
// no more than its span over 600 (the woodworker's "no visible sag" line, about
// 0.5 mm over a 300 mm span), and an acceptable shelf dips no more than its span
// over 360 (the usual building serviceability limit). Past that it will sag and
// wants another bracket or a thicker board.
//
// The single-span model is deliberately on the safe side: a real shelf carried
// on three or more brackets behaves as one continuous beam and actually dips a
// little less than each span treated on its own, and the small overhangs past
// the end brackets pull the middle up a touch too. So if Shelfwell says it's
// firm, it will be. The material stiffness figures are typical published values
// and vary with grade and moisture; treat the result as a planning guide.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Shelfwell = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var FT = 0.3048, IN = 0.0254;
  var TO_M = { m: 1, cm: 0.01, mm: 0.001, ft: FT, in: IN };
  var G = 9.81; // gravity, to turn a mass in kg into a force in newtons

  // How stiff each material is, in gigapascals (billions of pascals). Bigger is
  // stiffer, so it dips less. Typical published mid-range values; real timber
  // varies with grade and how dry it is.
  var E_GPA = {
    pine: 9,        // softwood, the usual bare timber shelf
    hardwood: 11,   // oak, beech, ash and the like
    plywood: 8,     // birch/structural ply, across the face
    mdf: 3.6,       // medium-density fibreboard
    chipboard: 2.8, // particleboard, the melamine-faced flat-pack shelf
    glass: 70       // toughened glass (strength, not dip, usually decides this)
  };

  // Typical weight on a shelf, per metre of its length, in kilograms. A rough
  // guide so you don't have to weigh anything; you can type an exact figure.
  var LOAD_KG_PER_M = {
    light: 10,   // framed photos, ornaments, a few light things
    medium: 20,  // mixed clutter, jars, boxed games
    books: 30,   // a packed run of books
    heavy: 45    // vinyl records, heavy kitchen, tools
  };

  // How heavy each material is, in kilograms per cubic metre. The shelf bends
  // under its own weight before anything is put on it, and for a dense or thick
  // board over a long span that is a real part of the sag, so the sagulator sum
  // counts it. Typical mid-range published densities.
  var DENSITY_KG_M3 = {
    pine: 500,
    hardwood: 700,
    plywood: 680,
    mdf: 750,
    chipboard: 650,
    glass: 2500
  };

  // The shelf's own weight per metre of its length, in kilograms: the cross
  // section (depth across by thickness) times the material's density.
  function selfWeightPerM(depthM, thickM, densityKgM3) {
    return depthM * thickM * densityKgM3;
  }

  function num(v) {
    var n = typeof v === "number" ? v : parseFloat(String(v == null ? "" : v).replace(",", "."));
    return isFinite(n) ? n : NaN;
  }
  function toM(value, unit) {
    var n = num(value), k = TO_M[unit];
    if (!isFinite(n) || !k) return NaN;
    return n * k;
  }
  function round1(x) { return Math.round(x * 10) / 10; }
  function round2(x) { return Math.round(x * 100) / 100; }

  // The second moment of area of a flat rectangular board bending downward:
  // depth across times thickness cubed, over twelve. Metres in, metres^4 out.
  function momentOfArea(depthM, thickM) {
    return depthM * thickM * thickM * thickM / 12;
  }

  // The dip in the middle of one span, in metres, for a board of this make-up
  // carrying w newtons per metre over a clear span of `spanM` metres.
  function dip(spanM, wPerM, E_Pa, I) {
    if (!(spanM > 0) || !(I > 0) || !(E_Pa > 0)) return NaN;
    return 5 * wPerM * Math.pow(spanM, 4) / (384 * E_Pa * I);
  }

  // Where the brackets go. Small overhangs past the end brackets look right and
  // keep the load-bearing span shorter; we size the overhang from the shelf
  // length (a tenth, held between 25 and 150 mm) so it never depends on the
  // answer we're working towards. With n brackets the clear span between
  // neighbours is the length less the two overhangs, shared out.
  function overhangMm(lengthMm) {
    return Math.min(150, Math.max(25, lengthMm * 0.1));
  }
  function spanBetween(lengthMm, n, oMm) {
    if (n < 2) return lengthMm - 2 * oMm; // a single bracket has no clear span
    return (lengthMm - 2 * oMm) / (n - 1);
  }

  // The whole plan. Everything arrives as strings from the form.
  function plan(input) {
    input = input || {};
    var unit = TO_M[input.unit] ? input.unit : "cm";

    var L = toM(input.length, unit);
    if (!(L > 0)) return null;
    var Lmm = L * 1000;

    // Depth front-to-back and thickness, both taken in millimetres on the form.
    var depthMm = num(input.depthMm) > 0 ? num(input.depthMm) : 200;
    var thickMm = num(input.thickMm) > 0 ? num(input.thickMm) : 18;
    var depthM = depthMm / 1000, thickM = thickMm / 1000;

    var material = E_GPA[input.material] ? input.material : "pine";
    var E_Pa = E_GPA[material] * 1e9;
    var I = momentOfArea(depthM, thickM);

    // The load per metre. A preset unless an exact total weight is given, in
    // which case it's shared along the shelf.
    var totalKg = num(input.totalKg);
    var perM;
    if (totalKg > 0) perM = totalKg / L;
    else perM = LOAD_KG_PER_M[input.load] || LOAD_KG_PER_M.medium;

    // The shelf carries its own weight too, so add it to what you put on it.
    var density = DENSITY_KG_M3[material] || DENSITY_KG_M3.pine;
    var selfKgPerM = selfWeightPerM(depthM, thickM, density);
    var wPerM = (perM + selfKgPerM) * G; // newtons per metre, load plus self-weight

    // How firm the owner wants it: "firm" holds the dip to span/600 (no visible
    // sag), "ok" to span/360 (a slight dip you'd not notice day to day).
    var strict = input.firm ? 600 : 360;

    var oMm = overhangMm(Lmm);

    // Add brackets until the worst span's dip is within the limit, or until the
    // brackets are closer than makes sense to keep adding (cap at 12).
    var MAX_BRACKETS = 12;
    var n = 2, chosen = null;
    for (; n <= MAX_BRACKETS; n++) {
      var sMm = spanBetween(Lmm, n, oMm);
      if (sMm <= 0) { n = Math.max(2, n); break; }
      var sM = sMm / 1000;
      var d = dip(sM, wPerM, E_Pa, I);
      var limitM = sM / strict;
      if (d <= limitM) { chosen = n; break; }
    }
    if (chosen == null) chosen = Math.min(n, MAX_BRACKETS);

    // The figures at the chosen bracket count, and at two brackets for contrast.
    var spanChosenMm = spanBetween(Lmm, chosen, oMm);
    var dipChosenMm = dip(spanChosenMm / 1000, wPerM, E_Pa, I) * 1000;
    var span2Mm = spanBetween(Lmm, 2, oMm);
    var dip2Mm = dip(span2Mm / 1000, wPerM, E_Pa, I) * 1000;

    // The verdict for the chosen layout, against both thresholds.
    var firmLimitMm = spanChosenMm / 600;
    var okLimitMm = spanChosenMm / 360;
    var verdict = dipChosenMm <= firmLimitMm ? "firm"
      : (dipChosenMm <= okLimitMm ? "slight" : "sag");

    // An end overhang much longer than a quarter of the span tips the load off
    // the end bracket and can see-saw; flag it so the brackets move in or an end
    // one moves out.
    var overhangWarn = oMm > spanChosenMm / 2;

    // Glass is governed by how much it can take before breaking, not by the dip,
    // so we flag that it must be toughened and sized to a glass table.
    var glassNote = material === "glass";

    return {
      unit: unit,
      lengthMm: Math.round(Lmm),
      lengthM: round2(L),
      depthMm: Math.round(depthMm),
      thickMm: Math.round(thickMm),
      material: material,
      eGpa: E_GPA[material],
      load: totalKg > 0 ? "custom" : (input.load || "medium"),
      perMKg: round1(perM),
      totalKg: round1(perM * L),
      selfPerMKg: round1(selfKgPerM),
      selfKg: round1(selfKgPerM * L),
      perMKgTotal: round1(perM + selfKgPerM),
      firm: !!input.firm,
      brackets: chosen,
      overhangMm: Math.round(oMm),
      spanMm: Math.round(spanChosenMm),
      dipMm: round2(dipChosenMm),
      brackets2Span: Math.round(span2Mm),
      dip2Mm: round2(dip2Mm),
      firmLimitMm: round2(firmLimitMm),
      okLimitMm: round2(okLimitMm),
      verdict: verdict,
      overhangWarn: overhangWarn,
      glassNote: glassNote
    };
  }

  return {
    toM: toM,
    momentOfArea: momentOfArea,
    dip: dip,
    selfWeightPerM: selfWeightPerM,
    spanBetween: spanBetween,
    plan: plan,
    E_GPA: E_GPA,
    LOAD_KG_PER_M: LOAD_KG_PER_M,
    DENSITY_KG_M3: DENSITY_KG_M3
  };
});
