(function () {
  "use strict";

  var THEME_KEY = "journey-theme";
  var BAY_STOPS = [
    {
      name: "Golden Gate Bridge",
      note: "From the Bay, now in Jersey City. I still like a clear starting point and a long view of the road ahead."
    },
    {
      name: "Coit Tower",
      note: "I climb up before I build. Two ideas that look unrelated usually belong in the same sketch."
    },
    {
      name: "Ghirardelli Square",
      note: "Virtual Paint Wall is a shared canvas experiment: can a browser wall feel tactile enough that people want to leave a mark?"
    },
    {
      name: "Chase Center",
      note: "I do my best work in a loud room. Find the first useful move, then keep going until it ships."
    },
    {
      name: "Levi's Stadium",
      note: "Agent Harness experiments: give a messy idea a small set of tools and see how fast it becomes a prototype."
    },
    {
      name: "SAP Center",
      note: "Ambiguous problems are normal. I name the constraint, make a rough version, and tighten from there."
    },
    {
      name: "The Tech Interactive",
      note: "Still building, quietly. The latest work lives on GitHub.",
      link: true
    }
  ];
  var NYC_STOPS = [
    {
      name: "World Trade Center",
      note: "Jersey City now, Manhattan across the water. Same habit as the Bay: arrive, look around, start building."
    },
    {
      name: "Chinatown",
      note: "I like putting unlike things side by side and seeing what holds. A lantern and a circuit can share a sketch."
    },
    {
      name: "Flatiron Building",
      note: "A sharp edge is useful. I cut a problem down until the shape of the work is obvious."
    },
    {
      name: "Chelsea Market",
      note: "Virtual Paint Wall lives here in spirit: brick, warmth, and a surface meant for more than one person."
    },
    {
      name: "The Vessel",
      note: "Agent Harness experiments are a climb with a lot of turns. Small tools, repeated loops, a prototype at the top."
    },
    {
      name: "Empire State Building",
      note: "When the room is noisy, I look for the structure. Then I build toward something that can stand up."
    },
    {
      name: "Times Square",
      note: "The work is public enough to find. The rest stays quiet.",
      link: true
    }
  ];

  var stage = document.getElementById("stage");
  var strip = document.getElementById("landmark-strip");
  var hills = document.getElementById("hills");
  var bay = document.getElementById("bay");
  var skyline = document.getElementById("skyline");
  var route = document.getElementById("route");
  var stopName = document.getElementById("stop-name");
  var stopNote = document.getElementById("stop-note");
  var stopIndex = document.getElementById("stop-index");
  var stopLink = document.getElementById("stop-link");
  var plaqueName = document.getElementById("plaque-name");
  var kicker = document.getElementById("kicker");
  var tagline = document.getElementById("tagline");
  var prevBtn = document.getElementById("prev-stop");
  var nextBtn = document.getElementById("next-stop");
  var modeBay = document.getElementById("mode-bay");
  var modeNyc = document.getElementById("mode-nyc");

  var index = 0;
  var drivingTimer = null;
  var wheelLock = false;
  var touchStartX = 0;
  var touchStartY = 0;

  function theme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function stops() {
    return theme() === "dark" ? NYC_STOPS : BAY_STOPS;
  }

  function scenes() {
    return Array.prototype.slice.call(
      document.querySelectorAll(theme() === "dark" ? ".nyc-only" : ".bay-only")
    );
  }

  function applyTheme(next) {
    document.documentElement.setAttribute("data-theme", next);
    var dark = next === "dark";
    modeBay.setAttribute("aria-pressed", dark ? "false" : "true");
    modeNyc.setAttribute("aria-pressed", dark ? "true" : "false");
    kicker.textContent = dark ? "Jersey City · NYC after dark" : "Bay Area · now Jersey City";
    tagline.textContent = dark
      ? "A midnight subway ride through seven stops, and the way I think while I build."
      : "A white Tesla, seven Bay stops, and the way I think while I build.";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (e) {}
    renderRoute();
    renderStop(false);
  }

  function renderRoute() {
    var list = stops();
    route.innerHTML = "";
    list.forEach(function (stop, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "route-stop";
      btn.setAttribute("aria-current", i === index ? "true" : "false");
      btn.innerHTML = '<span class="dot" aria-hidden="true"></span><span class="label">' + stop.name + "</span>";
      btn.addEventListener("click", function () {
        goTo(i);
      });
      route.appendChild(btn);
    });
  }

  function renderStop(animate) {
    var list = stops();
    var stop = list[index];
    stopName.textContent = stop.name;
    stopNote.textContent = stop.note;
    stopIndex.textContent = "Stop " + (index + 1) + " of " + list.length;
    stopLink.hidden = !stop.link;
    plaqueName.textContent = stop.name;
    prevBtn.disabled = index === 0;
    nextBtn.disabled = index === list.length - 1;

    var shift = -(index * (100 / 7));
    strip.style.transform = "translateX(" + shift + "%)";
    hills.style.transform = "translateX(" + index * -4 + "%)";
    bay.style.transform = "translateX(" + index * -3 + "%)";
    skyline.style.transform = "translateX(" + index * -5 + "%)";

    scenes().forEach(function (scene, i) {
      scene.classList.toggle("is-active", i === index);
    });

    Array.prototype.forEach.call(route.querySelectorAll(".route-stop"), function (btn, i) {
      btn.setAttribute("aria-current", i === index ? "true" : "false");
    });

    if (animate) {
      stage.classList.add("is-driving");
      clearTimeout(drivingTimer);
      drivingTimer = setTimeout(function () {
        stage.classList.remove("is-driving");
      }, 760);
    }
  }

  function goTo(next) {
    var max = stops().length - 1;
    var clamped = Math.max(0, Math.min(max, next));
    if (clamped === index) return;
    index = clamped;
    renderStop(true);
  }

  function step(delta) {
    goTo(index + delta);
  }

  modeBay.addEventListener("click", function () {
    applyTheme("light");
  });
  modeNyc.addEventListener("click", function () {
    applyTheme("dark");
  });
  prevBtn.addEventListener("click", function () {
    step(-1);
  });
  nextBtn.addEventListener("click", function () {
    step(1);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    }
  });

  stage.addEventListener(
    "wheel",
    function (event) {
      var dominant = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (Math.abs(dominant) < 18) return;
      event.preventDefault();
      if (wheelLock) return;
      step(dominant > 0 ? 1 : -1);
      wheelLock = true;
      setTimeout(function () {
        wheelLock = false;
      }, 700);
    },
    { passive: false }
  );

  stage.addEventListener(
    "touchstart",
    function (event) {
      var touch = event.changedTouches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
    },
    { passive: true }
  );

  stage.addEventListener(
    "touchend",
    function (event) {
      var touch = event.changedTouches[0];
      var dx = touch.clientX - touchStartX;
      var dy = touch.clientY - touchStartY;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
      step(dx < 0 ? 1 : -1);
    },
    { passive: true }
  );

  applyTheme(theme());
})();
