(function () {
  "use strict";

  var THEME_KEY = "theme";
  var TILES = [
    { id: "abstract", kicker: "01", label: "Abstract → Concrete", tilt: -2.4 },
    { id: "harnesses", kicker: "02", label: "AI Harnesses", tilt: 1.8 },
    { id: "messy", kicker: "03", label: "Messy Problems", tilt: -1.2 },
    { id: "tools", kicker: "04", label: "Creative Tools", tilt: 2.1 },
    { id: "zero", kicker: "05", label: "Zero → One", tilt: -1.6 },
    { id: "systems", kicker: "06", label: "Systems", tilt: 1.4 }
  ];
  var DESKTOP_HOMES = {
    abstract: { x: 0.04, y: 0.1 },
    harnesses: { x: 0.4, y: 0.06 },
    messy: { x: 0.96, y: 0.16 },
    tools: { x: 0.1, y: 0.78 },
    zero: { x: 0.48, y: 0.82 },
    systems: { x: 0.94, y: 0.72 }
  };
  var MOBILE_HOMES = {
    abstract: { x: 0.0, y: 0.02 },
    harnesses: { x: 1.0, y: 0.08 },
    messy: { x: 0.04, y: 0.36 },
    tools: { x: 1.0, y: 0.42 },
    zero: { x: 0.02, y: 0.74 },
    systems: { x: 0.98, y: 0.8 }
  };
  var THREAD_WORDS = ["thread", "pair", "spark", "link", "click"];
  var PROMPTS = {
    think: {
      kicker: "How I think",
      body: "Start in the messy middle. Name the constraint, make a first working slice, then tighten until the idea is concrete enough to ship."
    },
    messy: {
      kicker: "Messy problems",
      body: "Give me the unclear brief, the half-built system, or the room with too many opinions. I’ll map it, pick a first move, and keep going until it holds."
    },
    building: {
      kicker: "What I’m building",
      body: "A living workbench for thinking in public, quietly. Experiments in tactile canvases, agent harnesses, and tools that help ideas become prototypes."
    }
  };
  var CONCEPTS = [
    "jazz phrasing",
    "paper prototypes",
    "agent loops",
    "first principles",
    "messy rooms",
    "tactile tools",
    "constraint maps",
    "zero-to-one bets",
    "systems thinking",
    "studio critiques",
    "sketch notes",
    "harness design"
  ];
  var COMBINE_LINES = [
    function (a, b) {
      return "Pair " + a + " with " + b + ". What’s the smallest prototype that proves the overlap?";
    },
    function (a, b) {
      return "If " + a + " borrowed one habit from " + b + ", what would you build this week?";
    },
    function (a, b) {
      return "Treat " + a + " as the material and " + b + " as the constraint. Ship a rough first version.";
    }
  ];

  var themeToggle = document.getElementById("theme-toggle");
  var themeLabel = document.getElementById("theme-toggle-label");
  var workbench = document.getElementById("workbench");
  var tileLayer = document.getElementById("tile-layer");
  var threadLayer = document.getElementById("thread-layer");
  var sketchLayer = document.getElementById("sketch-layer");
  var workbenchHint = document.getElementById("workbench-hint");
  var modeConnect = document.getElementById("mode-connect");
  var modeSketch = document.getElementById("mode-sketch");
  var connectControls = document.getElementById("connect-controls");
  var sketchControls = document.getElementById("sketch-controls");
  var shuffleBtn = document.getElementById("shuffle-tiles");
  var resetBtn = document.getElementById("reset-tiles");
  var clearSketchBtn = document.getElementById("clear-sketch");
  var promptCard = document.getElementById("prompt-card");
  var promptKicker = document.getElementById("prompt-kicker");
  var promptBody = document.getElementById("prompt-body");

  var tiles = [];
  var tileEls = {};
  var mode = "connect";
  var drag = null;
  var sketching = false;
  var lastPoint = null;
  var currentInk = "ink";
  var sketchCtx = sketchLayer.getContext("2d");
  var activePrompt = null;
  var userMovedTiles = false;
  var lastLayoutMode = null;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function isNarrowBoard() {
    return boardSize().width < 700;
  }

  function homesForBoard() {
    return isNarrowBoard() ? MOBILE_HOMES : DESKTOP_HOMES;
  }

  function connectDistance() {
    return isNarrowBoard() ? 118 : 168;
  }

  function applyHomes(force) {
    var homes = homesForBoard();
    var modeName = isNarrowBoard() ? "mobile" : "desktop";
    tiles.forEach(function (tile) {
      var home = homes[tile.id];
      tile.homeX = home.x;
      tile.homeY = home.y;
      if (force || !userMovedTiles || lastLayoutMode !== modeName) {
        tile.x = home.x;
        tile.y = home.y;
        tile.tilt = tile.homeTilt;
      }
    });
    lastLayoutMode = modeName;
  }

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    var dark = theme === "dark";
    themeToggle.setAttribute("aria-pressed", dark ? "true" : "false");
    themeToggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    themeLabel.textContent = dark ? "Dark" : "Light";
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
    redrawSketchBackground();
  }

  function inkColor(name) {
    var styles = getComputedStyle(document.documentElement);
    if (name === "terracotta") return styles.getPropertyValue("--terracotta").trim();
    if (name === "cobalt") return styles.getPropertyValue("--cobalt").trim();
    if (name === "ochre") return styles.getPropertyValue("--ochre").trim();
    return styles.getPropertyValue("--ink").trim();
  }

  function boardSize() {
    return {
      width: workbench.clientWidth,
      height: workbench.clientHeight
    };
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function tileMetrics(tile) {
    var el = tileEls[tile.id];
    return {
      width: el.offsetWidth,
      height: el.offsetHeight
    };
  }

  function tileCenter(tile) {
    var size = tileMetrics(tile);
    return {
      x: tile.px + size.width / 2,
      y: tile.py + size.height / 2
    };
  }

  function placeTile(tile) {
    var el = tileEls[tile.id];
    el.style.setProperty("--x", tile.px + "px");
    el.style.setProperty("--y", tile.py + "px");
    el.style.setProperty("--tilt", tile.tilt + "deg");
  }

  function travelRange(board, size) {
    return {
      x: Math.max(1, board.width - size.width - 20),
      y: Math.max(1, board.height - size.height - 36)
    };
  }

  function layoutFromPercents() {
    var board = boardSize();
    tiles.forEach(function (tile) {
      var size = tileMetrics(tile);
      var range = travelRange(board, size);
      tile.px = 10 + clamp(tile.x, 0, 1) * range.x;
      tile.py = 10 + clamp(tile.y, 0, 1) * range.y;
      placeTile(tile);
    });
    drawThreads();
  }

  function persistPercents() {
    var board = boardSize();
    tiles.forEach(function (tile) {
      var size = tileMetrics(tile);
      var range = travelRange(board, size);
      tile.x = clamp((tile.px - 10) / range.x, 0, 1);
      tile.y = clamp((tile.py - 10) / range.y, 0, 1);
    });
  }

  function createTiles() {
    TILES.forEach(function (spec) {
      var tile = {
        id: spec.id,
        kicker: spec.kicker,
        label: spec.label,
        x: 0,
        y: 0,
        tilt: spec.tilt,
        px: 0,
        py: 0,
        homeX: 0,
        homeY: 0,
        homeTilt: spec.tilt
      };
      tiles.push(tile);

      var el = document.createElement("button");
      el.type = "button";
      el.className = "idea-tile";
      el.id = "tile-" + spec.id;
      el.setAttribute("aria-label", spec.label + ". Drag to rearrange, or use arrow keys.");
      el.innerHTML = '<span class="tile-kicker">' + spec.kicker + '</span><span class="tile-label">' + spec.label + "</span>";
      tileLayer.appendChild(el);
      tileEls[spec.id] = el;

      el.addEventListener("pointerdown", onTilePointerDown);
      el.addEventListener("keydown", onTileKeyDown);
    });
    layoutFromPercents();
  }

  function onTilePointerDown(event) {
    if (mode !== "connect") return;
    var el = event.currentTarget;
    var tile = tiles.find(function (item) {
      return tileEls[item.id] === el;
    });
    if (!tile) return;
    event.preventDefault();
    try {
      el.setPointerCapture(event.pointerId);
    } catch (err) {}
    el.classList.add("is-dragging");
    drag = {
      tile: tile,
      el: el,
      pointerId: event.pointerId,
      offsetX: event.clientX - workbench.getBoundingClientRect().left - tile.px,
      offsetY: event.clientY - workbench.getBoundingClientRect().top - tile.py
    };
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    var rect = workbench.getBoundingClientRect();
    var size = tileMetrics(drag.tile);
    var board = boardSize();
    drag.tile.px = clamp(event.clientX - rect.left - drag.offsetX, 8, board.width - size.width - 8);
    drag.tile.py = clamp(event.clientY - rect.top - drag.offsetY, 8, board.height - size.height - 8);
    placeTile(drag.tile);
    persistPercents();
    userMovedTiles = true;
    drawThreads();
  }

  function endDrag(event) {
    if (!drag || (event && event.pointerId !== drag.pointerId)) return;
    drag.el.classList.remove("is-dragging");
    drag = null;
  }

  function onTileKeyDown(event) {
    if (mode !== "connect") return;
    var step = event.shiftKey ? 24 : 12;
    var dx = 0;
    var dy = 0;
    if (event.key === "ArrowLeft") dx = -step;
    else if (event.key === "ArrowRight") dx = step;
    else if (event.key === "ArrowUp") dy = -step;
    else if (event.key === "ArrowDown") dy = step;
    else return;

    event.preventDefault();
    var el = event.currentTarget;
    var tile = tiles.find(function (item) {
      return tileEls[item.id] === el;
    });
    var size = tileMetrics(tile);
    var board = boardSize();
    tile.px = clamp(tile.px + dx, 8, board.width - size.width - 8);
    tile.py = clamp(tile.py + dy, 8, board.height - size.height - 8);
    placeTile(tile);
    persistPercents();
    userMovedTiles = true;
    drawThreads();
  }

  function drawThreads() {
    var board = boardSize();
    threadLayer.setAttribute("viewBox", "0 0 " + board.width + " " + board.height);
    threadLayer.innerHTML = "";
    if (mode !== "connect") return;

    for (var i = 0; i < tiles.length; i += 1) {
      for (var j = i + 1; j < tiles.length; j += 1) {
        var a = tileCenter(tiles[i]);
        var b = tileCenter(tiles[j]);
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > connectDistance()) continue;

        var mx = (a.x + b.x) / 2;
        var my = (a.y + b.y) / 2;
        var curve = Math.min(28, dist * 0.12);
        var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("class", "thread-line");
        path.setAttribute(
          "d",
          "M " + a.x + " " + a.y + " Q " + (mx + curve) + " " + (my - curve) + " " + b.x + " " + b.y
        );
        threadLayer.appendChild(path);

        var spark = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        spark.setAttribute("class", "thread-spark");
        spark.setAttribute("cx", String(mx));
        spark.setAttribute("cy", String(my));
        spark.setAttribute("r", reduceMotion ? "2.4" : "3.1");
        threadLayer.appendChild(spark);

        var label = document.createElementNS("http://www.w3.org/2000/svg", "text");
        label.setAttribute("class", "thread-label");
        label.setAttribute("x", String(mx + 8));
        label.setAttribute("y", String(my - 8));
        label.textContent = THREAD_WORDS[(i + j) % THREAD_WORDS.length];
        threadLayer.appendChild(label);
      }
    }
  }

  function shuffleTiles() {
    var board = boardSize();
    tiles.forEach(function (tile) {
      var size = tileMetrics(tile);
      tile.px = 10 + Math.random() * Math.max(1, board.width - size.width - 20);
      tile.py = 10 + Math.random() * Math.max(1, board.height - size.height - 36);
      tile.tilt = (Math.random() * 6 - 3).toFixed(2) * 1;
      placeTile(tile);
    });
    persistPercents();
    userMovedTiles = true;
    drawThreads();
  }

  function resetTiles() {
    userMovedTiles = false;
    applyHomes(true);
    layoutFromPercents();
  }

  function resizeSketchCanvas() {
    var board = boardSize();
    var ratio = window.devicePixelRatio || 1;
    var snapshot = null;
    if (sketchLayer.width && sketchLayer.height) {
      snapshot = sketchCtx.getImageData(0, 0, sketchLayer.width, sketchLayer.height);
    }
    sketchLayer.width = Math.max(1, Math.floor(board.width * ratio));
    sketchLayer.height = Math.max(1, Math.floor(board.height * ratio));
    sketchLayer.style.width = board.width + "px";
    sketchLayer.style.height = board.height + "px";
    sketchCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    sketchCtx.lineCap = "round";
    sketchCtx.lineJoin = "round";
    sketchCtx.lineWidth = 2.4;
    if (snapshot) {
      sketchCtx.setTransform(1, 0, 0, 1, 0, 0);
      sketchCtx.putImageData(snapshot, 0, 0);
      sketchCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
  }

  function redrawSketchBackground() {
    // Keep existing strokes; ink colors are chosen at draw time.
  }

  function sketchPoint(event) {
    var rect = sketchLayer.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  function startSketch(event) {
    if (mode !== "sketch") return;
    sketching = true;
    lastPoint = sketchPoint(event);
    try {
      sketchLayer.setPointerCapture(event.pointerId);
    } catch (err) {}
    sketchCtx.strokeStyle = inkColor(currentInk);
    sketchCtx.beginPath();
    sketchCtx.moveTo(lastPoint.x, lastPoint.y);
    sketchCtx.lineTo(lastPoint.x + 0.01, lastPoint.y + 0.01);
    sketchCtx.stroke();
  }

  function moveSketch(event) {
    if (!sketching || mode !== "sketch" || !lastPoint) return;
    var point = sketchPoint(event);
    sketchCtx.strokeStyle = inkColor(currentInk);
    sketchCtx.beginPath();
    sketchCtx.moveTo(lastPoint.x, lastPoint.y);
    sketchCtx.lineTo(point.x, point.y);
    sketchCtx.stroke();
    lastPoint = point;
  }

  function endSketch() {
    sketching = false;
    lastPoint = null;
  }

  function clearSketch() {
    var ratio = window.devicePixelRatio || 1;
    sketchCtx.setTransform(1, 0, 0, 1, 0, 0);
    sketchCtx.clearRect(0, 0, sketchLayer.width, sketchLayer.height);
    sketchCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function setMode(nextMode) {
    mode = nextMode;
    var sketch = mode === "sketch";
    modeConnect.classList.toggle("is-active", !sketch);
    modeSketch.classList.toggle("is-active", sketch);
    modeConnect.setAttribute("aria-pressed", sketch ? "false" : "true");
    modeSketch.setAttribute("aria-pressed", sketch ? "true" : "false");
    connectControls.hidden = sketch;
    sketchControls.hidden = !sketch;
    workbench.classList.toggle("is-sketching", sketch);
    workbenchHint.textContent = sketch
      ? "Doodle on the bench. Pick an ink, then clear when you’re done."
      : "Drag a tile. Nearby ideas draw a thread.";
    workbench.setAttribute(
      "aria-label",
      sketch
        ? "Sketch workbench. Draw with the selected ink."
        : "Interactive workbench. Drag idea tiles, or switch to sketch mode to doodle."
    );
    drawThreads();
  }

  function pickPair() {
    var first = CONCEPTS[Math.floor(Math.random() * CONCEPTS.length)];
    var second = first;
    while (second === first) {
      second = CONCEPTS[Math.floor(Math.random() * CONCEPTS.length)];
    }
    var line = COMBINE_LINES[Math.floor(Math.random() * COMBINE_LINES.length)];
    return {
      kicker: first + " × " + second,
      body: line(first, second)
    };
  }

  function showPrompt(key) {
    var payload = key === "combine" ? pickPair() : PROMPTS[key];
    activePrompt = key;
    promptKicker.textContent = payload.kicker;
    promptBody.textContent = payload.body;
    promptCard.hidden = false;
    document.querySelectorAll(".chip").forEach(function (chip) {
      chip.classList.toggle("is-active", chip.getAttribute("data-prompt") === key);
    });
  }

  function bindChips() {
    document.querySelectorAll(".chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        showPrompt(chip.getAttribute("data-prompt"));
      });
    });
  }

  function bindExperiments() {
    document.querySelectorAll(".experiment-toggle").forEach(function (button) {
      button.addEventListener("click", function () {
        var expanded = button.getAttribute("aria-expanded") === "true";
        var panel = document.getElementById(button.getAttribute("aria-controls"));
        document.querySelectorAll(".experiment-toggle").forEach(function (other) {
          if (other === button) return;
          other.setAttribute("aria-expanded", "false");
          var otherPanel = document.getElementById(other.getAttribute("aria-controls"));
          if (otherPanel) otherPanel.hidden = true;
        });
        button.setAttribute("aria-expanded", expanded ? "false" : "true");
        panel.hidden = expanded;
      });
    });
  }

  function bindInks() {
    document.querySelectorAll(".ink-swatch").forEach(function (swatch) {
      swatch.addEventListener("click", function () {
        currentInk = swatch.getAttribute("data-ink");
        document.querySelectorAll(".ink-swatch").forEach(function (other) {
          var active = other === swatch;
          other.classList.toggle("is-active", active);
          other.setAttribute("aria-checked", active ? "true" : "false");
        });
      });
    });
  }

  function onResize() {
    applyHomes(false);
    layoutFromPercents();
    resizeSketchCanvas();
  }

  applyTheme(currentTheme());
  createTiles();
  applyHomes(true);
  layoutFromPercents();
  resizeSketchCanvas();
  bindChips();
  bindExperiments();
  bindInks();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      applyHomes(false);
      layoutFromPercents();
      resizeSketchCanvas();
    });
  }

  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      applyHomes(false);
      layoutFromPercents();
      resizeSketchCanvas();
    }).observe(workbench);
  }

  themeToggle.addEventListener("click", function () {
    applyTheme(currentTheme() === "dark" ? "light" : "dark");
  });
  modeConnect.addEventListener("click", function () {
    setMode("connect");
  });
  modeSketch.addEventListener("click", function () {
    setMode("sketch");
  });
  shuffleBtn.addEventListener("click", shuffleTiles);
  resetBtn.addEventListener("click", resetTiles);
  clearSketchBtn.addEventListener("click", clearSketch);

  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  sketchLayer.addEventListener("pointerdown", startSketch);
  sketchLayer.addEventListener("pointermove", moveSketch);
  sketchLayer.addEventListener("pointerup", endSketch);
  sketchLayer.addEventListener("pointercancel", endSketch);
  window.addEventListener("resize", onResize);
})();
