// Brack, the little shelf bracket who helps you hang it straight. Brack offers a
// tip when tapped, grins when the shelf sits firm, looks after you when it would
// sag, and keeps quiet while you type. Everything Brack says goes through the
// bubble's live region so a screen reader hears it too. Moods come from the app,
// never a timer.
(function () {
  "use strict";
  var btn = document.getElementById("brack");
  var bubble = document.getElementById("brack-bubble");
  var dock = document.getElementById("brack-dock");
  var hide = document.getElementById("brack-hide");
  if (!btn) { window.Brack = { react: function () {}, context: function () {}, say: function () {} }; return; }

  var baseMood = "calm", tipKey = "start", bubbleTimer = null, flashTimer = null, taps = [], tipAt = {};

  var TIPS = {
    start: [
      "Hi, I'm Brack! Tell me how long the shelf is, how thick, what it's made of and what goes on it, and I'll say how many brackets it needs.",
      "A thick shelf beats a deep one every time. Going from 18 to 25 mm stiffens it far more than making it wider.",
      "Flat-pack chipboard and MDF shelves bend easily, so they want their brackets closer than a solid timber one."
    ],
    result: [
      "Mark one bracket, level across to the next, and check it before you screw the second in.",
      "Try to hit the studs with your brackets so the screws grip timber, not just the plasterboard.",
      "Load the heavy things over a bracket, not out in the middle of a span."
    ],
    sag: [
      "That's a fair old dip. One more bracket, or a thicker board, and it'll firm right up.",
      "A span that long under this weight will show. Bring the brackets in a bit.",
      "Books are heavier than they look. Closer brackets or a stiffer shelf will sort it."
    ]
  };

  function setMood(m) { btn.setAttribute("data-mood", m); }
  function say(text, ms) {
    if (dock.classList.contains("tucked")) return;
    bubble.textContent = text;
    bubble.classList.remove("pop"); void bubble.offsetWidth; bubble.classList.add("pop");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { bubble.textContent = ""; }, ms || 7000);
  }
  function flash(m, ms) {
    setMood(m);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { setMood(baseMood); }, ms || 1600);
  }
  function tip() {
    var list = TIPS[tipKey] || TIPS.start;
    var i = (tipAt[tipKey] || 0) % list.length;
    tipAt[tipKey] = i + 1;
    say(list[i]);
  }

  btn.addEventListener("click", function () {
    tip();
    var now = Date.now();
    taps = taps.filter(function (t) { return now - t < 1200; });
    taps.push(now);
    if (taps.length >= 5) { taps = []; flash("happy", 1200); say("Steady on! I only hold so much.", 2500); }
  });
  hide.addEventListener("click", function () { dock.classList.add("tucked"); bubble.textContent = ""; });

  window.Brack = {
    react: function (m) { flash(m); },
    context: function (k) { tipKey = k; },
    say: say
  };
})();
