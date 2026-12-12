/* =============================================================================
   Wander Venture – homepage upgrade behaviour
   1. Book Your Journey (Bus / Flight / Train) with local autocomplete + manual fallback
   2. Trending trips, hot deals, upcoming departures (same-page enquiry popups)
   3. Christmas & New Year events + previous event highlights
   4. Travel stories viewer (lazy media)
   5. Winter Collection visibility, itinerary links
   All enquiries are e-mailed through wv-forms.js (WVForms) — nothing here fakes a success.
   ========================================================================== */
(function () {
  "use strict";

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var esc = function (s) { return window.WVEnquiry ? WVEnquiry.esc(s) : String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  function today() { return WVForms.today(); }
  function parseISO(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function safeUrl(u) { return /^(https?:\/\/|\/|images\/|[\w.-]+\.html|#)/i.test(u || "") ? u : ""; }

  /* ============================================================ 1. AUTOCOMPLETE */
  var acCache = {};
  function acItems(kind) {
    if (acCache[kind]) return acCache[kind];
    var D = window.WV_DATA || { bus: [], airports: [], stations: [] }, out = [];
    if (kind === "bus") {
      out = D.bus.map(function (n) { return { primary: n, secondary: "", code: "", value: n, hay: n.toLowerCase() }; });
    } else if (kind === "airports") {
      out = D.airports.map(function (a) { return { primary: a[1] + " — " + a[0], secondary: "", code: a[2], value: a[1] + " — " + a[0] + " (" + a[2] + ")", hay: (a[1] + " " + a[0] + " " + a[2]).toLowerCase() }; });
    } else {
      out = D.stations.map(function (s) { return { primary: s[0], secondary: s[1], code: s[2], value: s[0] + " (" + s[2] + ")", hay: (s[0] + " " + s[1] + " " + s[2]).toLowerCase() }; });
    }
    acCache[kind] = out;
    return out;
  }
  function acSearch(kind, q) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    var res = [];
    acItems(kind).forEach(function (it) {
      var code = it.code.toLowerCase(), p = it.primary.toLowerCase(), s;
      if (code && code === q) s = 0;
      else if (code && code.indexOf(q) === 0) s = 1;
      else if (p.indexOf(q) === 0) s = 2;
      else if (it.hay.split(/[\s,()—-]+/).some(function (w) { return w.indexOf(q) === 0; })) s = 3;
      else if (it.hay.indexOf(q) > -1) s = 4;
      else return;
      res.push({ s: s, it: it });
    });
    res.sort(function (a, b) { return a.s - b.s || a.it.primary.localeCompare(b.it.primary); });
    return res.slice(0, 8).map(function (r) { return r.it; });
  }
  var acUid = 0;
  function attachAC(input, getKind) {
    var wrap = input.parentNode, list = document.createElement("ul"), id = "wvac" + (++acUid), idx = -1, items = [];
    list.className = "wv-ac-list"; list.id = id; list.setAttribute("role", "listbox"); list.hidden = true;
    wrap.appendChild(list);
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", id);
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("autocapitalize", "words");
    input.setAttribute("spellcheck", "false");

    function hide() { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); idx = -1; }
    function mark() {
      $$(".wv-ac-item", list).forEach(function (li, i) { li.setAttribute("aria-selected", i === idx ? "true" : "false"); });
      var cur = list.children[idx];
      if (cur) { input.setAttribute("aria-activedescendant", cur.id); if (cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" }); }
    }
    function pick(i) { if (items[i]) { input.value = items[i].value; input.classList.remove("is-invalid"); hide(); input.dispatchEvent(new Event("change", { bubbles: true })); } }
    function show() {
      items = acSearch(getKind(), input.value);
      if (!items.length) { hide(); return; }
      list.innerHTML = items.map(function (it, i) {
        return '<li class="wv-ac-item" role="option" id="' + id + "-" + i + '" aria-selected="false" data-i="' + i + '"><span>' + esc(it.primary) + (it.secondary ? "<small>" + esc(it.secondary) + "</small>" : "") + "</span>" + (it.code ? "<b>" + esc(it.code) + "</b>" : "") + "</li>";
      }).join("") + '<li class="wv-ac-foot" role="presentation">Not listed? Just type it in — manual entry works too.</li>';
      list.hidden = false; input.setAttribute("aria-expanded", "true"); idx = -1;
    }
    input.addEventListener("input", show);
    input.addEventListener("focus", function () { if (input.value.trim()) show(); });
    input.addEventListener("blur", function () { setTimeout(hide, 160); });
    input.addEventListener("keydown", function (e) {
      if (list.hidden) { if (e.key === "ArrowDown" && input.value.trim()) show(); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); idx = Math.min(items.length - 1, idx + 1); mark(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); idx = Math.max(0, idx - 1); mark(); }
      else if (e.key === "Enter" && idx > -1) { e.preventDefault(); pick(idx); }
      else if (e.key === "Escape") { hide(); }
    });
    list.addEventListener("mousedown", function (e) { e.preventDefault(); });
    list.addEventListener("click", function (e) { var li = e.target.closest(".wv-ac-item"); if (li) pick(+li.getAttribute("data-i")); });
  }

  /* ============================================================ 2. BOOKING WIDGET */
  function initBooking() {
    var form = $("#wvBookForm");
    if (!form) return;
    var tabs = $$(".wv-tab", form.parentNode);
    var fsets = {}; $$("fieldset.wv-mode", form).forEach(function (f) { fsets[f.getAttribute("data-mode")] = f; });
    var from = $("#wvFrom"), to = $("#wvTo"), dep = $("#wvDepart"), ret = $("#wvReturn"), retWrap = $("#wvReturnWrap");
    var paxSimple = $("#wvPaxSimple"), paxFlight = $("#wvPaxFlight");
    var fromLbl = $("#wvFromLbl"), toLbl = $("#wvToLbl");
    var adults = $("#wvAdults"), kids = $("#wvChildren"), infants = $("#wvInfants"), total = $("#wvTotalPax");
    var mode = "bus";
    var CFG = {
      bus: { subject: "New Bus Booking Enquiry", kind: "bus", from: "Departure city", to: "Destination city", fp: "e.g. Delhi", tp: "e.g. Manali", submit: "Send Bus Enquiry" },
      flight: { subject: "New Flight Booking Enquiry", kind: "airports", from: "Departure airport or city (IATA code)", to: "Arrival airport or city (IATA code)", fp: "e.g. Delhi or DEL", tp: "e.g. Srinagar or SXR", submit: "Send Flight Enquiry" },
      train: { subject: "New Train Booking Enquiry", kind: "stations", from: "Departure station (code)", to: "Arrival station (code)", fp: "e.g. New Delhi or NDLS", tp: "e.g. Haridwar or HW", submit: "Send Train Enquiry" }
    };

    function setMode(m, focusTab) {
      mode = m;
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-mode") === m;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (on) { form.setAttribute("aria-labelledby", t.id); if (focusTab) t.focus(); }
      });
      Object.keys(fsets).forEach(function (k) {
        var on = k === m;
        fsets[k].hidden = !on;
        fsets[k].disabled = !on;
        $$("input,select,textarea", fsets[k]).forEach(function (c) { c.disabled = !on; });
      });
      var flight = m === "flight";
      paxSimple.hidden = flight; $$("input,button", paxSimple).forEach(function (c) { c.disabled = flight; });
      paxFlight.hidden = !flight; $$("input,button", paxFlight).forEach(function (c) { c.disabled = !flight; });
      $("#wvPaxSimpleLbl").textContent = m === "bus" ? "Number of passengers" : "Number of passengers";
      var c = CFG[m];
      form.setAttribute("data-wv-subject", c.subject);
      fromLbl.textContent = c.from; toLbl.textContent = c.to;
      from.placeholder = c.fp; to.placeholder = c.tp;
      $(".wv-submit", form).textContent = c.submit;
      $("#wvTatkalNote").hidden = m !== "train";
      syncTrip();
      totals();
    }
    var KIND = function () { return CFG[mode].kind; };
    attachAC(from, KIND); attachAC(to, KIND);

    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { setMode(t.getAttribute("data-mode")); });
      t.addEventListener("keydown", function (e) {
        var n = null;
        if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") n = 0; else if (e.key === "End") n = tabs.length - 1;
        if (n != null) { e.preventDefault(); setMode(tabs[n].getAttribute("data-mode"), true); }
      });
    });

    /* round trip */
    function syncTrip() {
      var round = ($('input[name="trip_type"]:checked', form) || {}).value === "Round trip";
      retWrap.hidden = !round;
      ret.disabled = !round; ret.required = round;
      if (!round) ret.value = "";
    }
    $$('input[name="trip_type"]', form).forEach(function (r) { r.addEventListener("change", syncTrip); });

    /* dates */
    dep.min = today(); ret.min = today();
    function syncDates() {
      ret.min = dep.value && dep.value >= today() ? dep.value : today();
      if (ret.value && ret.value < ret.min) ret.value = "";
    }
    dep.addEventListener("change", syncDates); dep.addEventListener("input", syncDates);

    /* swap */
    $("#wvSwap").addEventListener("click", function () { var a = from.value; from.value = to.value; to.value = a; });

    /* steppers + totals */
    function clamp(inp) {
      var lo = parseInt(inp.min || "0", 10), hi = parseInt(inp.max || "99", 10), n = parseInt(inp.value, 10);
      if (isNaN(n)) n = lo; return Math.max(lo, Math.min(hi, n));
    }
    function totals() {
      if (!adults) return;
      var a = clamp(adults), c = clamp(kids), i = clamp(infants);
      total.value = (a + c + i) + (a + c + i === 1 ? " passenger" : " passengers");
    }
    $$(".wv-stepper", form).forEach(function (st) {
      var inp = $("input", st);
      $$("button", st).forEach(function (b) {
        b.addEventListener("click", function () {
          inp.value = clamp({ min: inp.min, max: inp.max, value: (parseInt(inp.value, 10) || 0) + parseInt(b.getAttribute("data-step"), 10) });
          inp.dispatchEvent(new Event("input", { bubbles: true }));
        });
      });
      inp.addEventListener("input", totals);
      inp.addEventListener("change", function () { inp.value = clamp(inp); totals(); });
    });

    /* extra validation (client-side; runs before sending) */
    form.__wvValidate = function () {
      var e = [];
      if (dep.value && dep.value < today()) e.push({ el: dep, msg: "Departure date cannot be in the past." });
      if (!ret.disabled && ret.value && dep.value && ret.value < dep.value) e.push({ el: ret, msg: "Return date cannot be before the departure date." });
      var norm = function (v) { return v.trim().toLowerCase().replace(/\s+/g, " "); };
      if (from.value && to.value && norm(from.value) === norm(to.value)) e.push({ el: to, msg: "Departure and arrival cannot be the same." });
      if (mode === "flight") {
        if (clamp(infants) > clamp(adults)) e.push({ el: infants, msg: "Each infant must travel with an adult — infants cannot exceed adults." });
      }
      return e;
    };
    form.__wvAfterReset = function () { setTimeout(function () { setMode(mode); syncDates(); }, 0); };
    setMode("bus");
  }

  /* ============================================================ 3. CONTENT RENDERERS */
  var artN = 0;
  function art(type) {
    var id = "wvg" + (++artN);
    var c = { forest: ["#2a7a73", "#0f2d5c"], snow: ["#8fb8dc", "#1b3a6b"], lake: ["#f0b273", "#1d4f7a"], peak: ["#9cc0df", "#0f2d5c"], river: ["#6ec1c4", "#0f3f6b"] }[type] || ["#7fb2d6", "#0f2d5c"];
    var shapes;
    if (type === "forest") shapes = '<path d="M0 250 L70 140 L140 250Z M90 260 L170 120 L250 260Z M200 250 L280 150 L360 250Z M300 260 L370 160 L440 260Z" fill="#0b3b3f" opacity=".85"/><path d="M0 290 L60 210 L120 290Z M110 300 L190 190 L270 300Z M250 300 L320 210 L400 300Z" fill="#06262c"/>';
    else if (type === "lake") shapes = '<path d="M0 200 L90 120 L170 200 L250 100 L340 200 L400 150 V250 H0Z" fill="#0f2d5c" opacity=".8"/><rect y="250" width="400" height="70" fill="#1d6a9a" opacity=".85"/><path d="M40 270 H140 M200 285 H330 M90 300 H220" stroke="#ffe3b3" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>';
    else if (type === "river") shapes = '<path d="M0 210 Q100 150 200 200 T400 170 V320 H0Z" fill="#0b3358" opacity=".8"/><path d="M0 270 Q100 230 200 262 T400 240" stroke="#bff0f2" stroke-opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/>';
    else shapes = '<path d="M0 230 L110 70 L190 190 L250 110 L400 250 V320 H0Z" fill="#fff" opacity=".92"/><path d="M0 260 L100 150 L180 250 L260 160 L400 270 V320 H0Z" fill="#0f2d5c" opacity=".85"/>';
    return '<svg viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient></defs><rect width="400" height="320" fill="url(#' + id + ')"/><circle cx="310" cy="70" r="26" fill="#fff" opacity=".35"/>' + shapes + "</svg>";
  }

  function railBtns(wrap) {
    var rail = $(".wv-rail", wrap);
    if (!rail || $(".wv-rail-btn", wrap)) return;
    ["prev", "next"].forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "wv-rail-btn " + d; b.setAttribute("aria-label", d === "prev" ? "Scroll to previous cards" : "Scroll to next cards");
      b.innerHTML = '<i class="fas fa-chevron-' + (d === "prev" ? "left" : "right") + '" aria-hidden="true"></i>';
      b.addEventListener("click", function () { rail.scrollBy({ left: (d === "prev" ? -1 : 1) * Math.min(rail.clientWidth * 0.85, 640), behavior: "smooth" }); });
      wrap.appendChild(b);
    });
  }

  function renderTrips(C) {
    var wrap = $("#wvTripsWrap"), rail = $("#wvTrips");
    if (!rail) return;
    var trips = (C.trips || []).filter(function (t) { return t.active !== false && t.title; });
    wrap.hidden = !trips.length;
    rail.innerHTML = trips.map(function (t, i) {
      var media = t.image
        ? '<img src="' + esc(safeUrl(t.image)) + '" alt="' + esc(t.title) + ' travel photo" loading="lazy" decoding="async" width="600" height="480">'
        : art(t.art);
      var meta = [];
      if (t.duration) meta.push(t.duration);
      if (t.stay) meta.push(t.stay);
      return '<article class="wv-trip" aria-label="' + esc(t.title) + '">' +
        '<div class="wv-trip-media">' + media + (t.badge ? '<span class="wv-badge">' + esc(t.badge) + "</span>" : "") + (t.imageCredit && t.image ? '<span class="wv-credit">' + esc(t.imageCredit) + "</span>" : "") + "</div>" +
        '<div class="wv-trip-body">' + (t.region ? '<p class="wv-trip-region">' + esc(t.region) + "</p>" : "") + "<h3>" + esc(t.title) + "</h3>" +
        (t.tagline ? "<p>" + esc(t.tagline) + "</p>" : "") +
        (meta.length ? '<ul class="wv-trip-meta">' + meta.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul>" : "") +
        '<div class="wv-trip-actions"><button type="button" class="wv-btn wv-btn-ghost" data-wv-trip="' + i + '">Explore Trip</button><button type="button" class="wv-btn wv-btn-primary" data-wv-trip="' + i + '">Get Quote</button></div></div></article>';
    }).join("");
    railBtns(wrap);
    rail.__trips = trips;
  }

  function renderDeals(C) {
    var sub = $("#wvDealsHead"), wrap = $("#wvDealsWrap"), rail = $("#wvDeals");
    if (!rail) return;
    var now = new Date();
    var deals = (C.hotDeals || []).filter(function (d) { return d.active !== false && d.title && (!d.validTill || new Date(d.validTill) >= now); });
    sub.hidden = wrap.hidden = !deals.length;
    rail.innerHTML = deals.map(function (d, i) {
      return '<article class="wv-deal">' + (d.badge ? '<span class="wv-tag">' + esc(d.badge) + "</span>" : "") + "<h4>" + esc(d.title) + "</h4>" +
        (d.destination ? "<p>" + esc(d.destination) + "</p>" : "") + (d.detail ? "<p>" + esc(d.detail) + "</p>" : "") +
        (d.validTill ? "<p><b>Valid till:</b> " + esc(d.validLabel || d.validTill.slice(0, 10)) + "</p>" : "") +
        '<button type="button" class="wv-btn wv-btn-primary" data-wv-deal="' + i + '">Get Quote</button></article>';
    }).join("");
    railBtns(wrap); rail.__deals = deals;
  }

  function renderDepartures(C) {
    var sub = $("#wvDepHead"), wrap = $("#wvDepWrap"), rail = $("#wvDeps");
    if (!rail) return;
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var deps = (C.departures || []).filter(function (d) { var dt = parseISO(d.dateISO); return d.active !== false && d.title && (!dt || dt >= t0); });
    sub.hidden = wrap.hidden = !deps.length;
    rail.innerHTML = deps.map(function (d, i) {
      return '<article class="wv-dep">' + '<span class="wv-tag">' + esc(d.dateLabel || "Upcoming departure") + "</span><h4>" + esc(d.title) + "</h4>" +
        (d.destination ? "<p>" + esc(d.destination) + "</p>" : "") + (d.duration ? "<p>" + esc(d.duration) + "</p>" : "") +
        (d.seatsLeft != null && d.seatsLeft !== "" ? "<p><b>Seats:</b> " + esc(d.seatsLeft) + "</p>" : "") +
        '<button type="button" class="wv-btn wv-btn-primary" data-wv-dep="' + i + '">Enquire Now</button></article>';
    }).join("");
    railBtns(wrap); rail.__deps = deps;
  }

  function splitEvents(C) {
    var now = new Date(), up = [], past = [];
    (C.events || []).forEach(function (e) {
      if (e.active === false || !e.title) return;
      var end = e.endISO ? new Date(e.endISO) : (e.dateISO ? new Date(e.dateISO + "T23:59:59+05:30") : null);
      (end && end < now ? past : up).push(e);
    });
    return { up: up, past: past.map(function (e) { return { id: e.id, title: e.title, location: e.location, dateLabel: e.dateLabel, note: "", link: "", poster: e.poster }; }) };
  }

  function renderEvents(C) {
    var box = $("#wvEvents");
    if (!box) return;
    var sp = splitEvents(C);
    box.__events = sp.up;
    if (!sp.up.length) {
      box.innerHTML = '<div class="wv-event-empty"><h3>Christmas &amp; New Year celebrations — details coming soon</h3><p>Party nights, festive stays and New Year getaways are being finalised. Tell us what you are planning and our team will share the best available options as soon as they are confirmed.</p><button type="button" class="wv-btn wv-btn-primary" data-wv-generic="events">Enquire About Celebrations</button></div>';
    } else {
      box.innerHTML = sp.up.map(function (e, i) {
        var passes = (e.passes || []).filter(function (p) { return p && p.name; });
        return '<article class="wv-event">' +
          (e.poster ? '<div class="wv-event-poster"><img src="' + esc(safeUrl(e.poster)) + '" alt="' + esc(e.title) + ' poster" loading="lazy" decoding="async"></div>' : "") +
          '<div class="wv-event-body"><h3>' + esc(e.title) + "</h3><ul class=\"wv-event-meta\">" +
          (e.location ? "<li><b>Location:</b> " + esc(e.location) + "</li>" : "") + (e.dateLabel ? "<li><b>Date:</b> " + esc(e.dateLabel) + "</li>" : "") + (e.time ? "<li><b>Time:</b> " + esc(e.time) + "</li>" : "") +
          (e.availability ? "<li><b>Availability:</b> " + esc(e.availability) + "</li>" : "") + "</ul>" +
          (passes.length ? '<ul class="wv-passes">' + passes.map(function (p) { return "<li><span>" + esc(p.name) + "</span><b>" + esc(p.price || "") + "</b></li>"; }).join("") + "</ul>" : "") +
          ((e.inclusions || []).length ? '<ul class="wv-trip-meta">' + e.inclusions.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") +
          '<button type="button" class="wv-btn wv-btn-primary" data-wv-event="' + i + '">Enquire Now</button></div></article>';
      }).join("");
    }
    /* previous highlights */
    var prev = (C.pastEvents || []).concat(sp.past);
    var pbox = $("#wvPast"), phead = $("#wvPastHead");
    if (pbox) {
      phead.hidden = pbox.hidden = !prev.length;
      pbox.innerHTML = prev.map(function (p) {
        return '<article class="wv-past-card"><span class="ic" aria-hidden="true"><i class="fas fa-champagne-glasses"></i></span><div><h4>' + esc(p.title) + "</h4><p>" + esc([p.dateLabel, p.location].filter(Boolean).join(" • ")) + (p.note ? " • " + esc(p.note) : "") + "</p>" +
          (safeUrl(p.link) ? '<a href="' + esc(safeUrl(p.link)) + '">' + esc(p.linkLabel || "View highlights") + "</a>" : "") + "</div></article>";
      }).join("");
    }
  }

  function renderWinter(C) {
    var sec = $("#wvWinter"); if (!sec) return;
    var t = C.theme || {};
    var until = t.winterCollectionUntil ? Date.parse(t.winterCollectionUntil) : NaN;
    var on = t.winterCollectionEnabled !== false && (isNaN(until) || Date.now() <= until);
    sec.hidden = !on;
    if (t.winterTitle) $("#wvWinterTitle").textContent = t.winterTitle;
    if (t.winterSubtitle) $("#wvWinterSub").textContent = t.winterSubtitle;
    var ny = $("#wvNyPill");
    if (ny) ny.hidden = !(window.WVSeason ? WVSeason.isLive() : false) || t.newYearEnabled === false;
  }

  function renderItineraries(C) {
    var sec = $("#wvItin"), box = $("#wvItinLinks");
    if (!sec) return;
    var list = (C.itineraries || []).filter(function (i) { return i.title && safeUrl(i.url) && i.active !== false; });
    sec.hidden = !list.length;
    box.innerHTML = list.map(function (i) { return '<a href="' + esc(safeUrl(i.url)) + '" rel="noopener">' + esc(i.title) + (i.note ? " — " + esc(i.note) : "") + "</a>"; }).join("");
  }

  /* ============================================================ 4. STORIES */
  var stories = [], sv, svState;
  function renderStories(C) {
    var sec = $("#wvStoriesSec"), row = $("#wvStoryRow");
    if (!sec) return;
    stories = (C.stories || []).filter(function (s) { return s.active !== false && s.items && s.items.length; });
    sec.hidden = !stories.length;
    row.innerHTML = stories.map(function (s, i) {
      var cover = s.cover || (s.items[0].type === "image" ? s.items[0].src : "");
      return '<button type="button" class="wv-story-btn" data-wv-story="' + i + '" aria-label="Open story: ' + esc(s.title) + '"><span class="wv-story-ring">' + (cover ? '<img src="' + esc(safeUrl(cover)) + '" alt="" loading="lazy" decoding="async" width="70" height="70">' : "<span></span>") + "</span><small>" + esc(s.title) + "</small></button>";
    }).join("");
  }

  function buildViewer() {
    if (sv) return;
    sv = document.createElement("div");
    sv.className = "wv-sv"; sv.setAttribute("role", "dialog"); sv.setAttribute("aria-modal", "true"); sv.setAttribute("aria-label", "Travel stories");
    sv.innerHTML = '<div class="wv-sv-stage"></div>' +
      '<button type="button" class="wv-sv-zone l" aria-label="Previous"></button><button type="button" class="wv-sv-zone r" aria-label="Next"></button>' +
      '<div class="wv-sv-top"><div class="wv-sv-bars"></div><div class="wv-sv-meta"><strong></strong>' +
      '<button type="button" class="wv-sv-ctrl" data-a="pause" aria-label="Pause story"><i class="fas fa-pause" aria-hidden="true"></i></button>' +
      '<button type="button" class="wv-sv-ctrl" data-a="mute" aria-label="Unmute video" hidden><i class="fas fa-volume-xmark" aria-hidden="true"></i></button>' +
      '<button type="button" class="wv-sv-ctrl" data-a="close" aria-label="Close stories"><i class="fas fa-xmark" aria-hidden="true"></i></button></div></div>' +
      '<div class="wv-sv-cap"></div>';
    document.body.appendChild(sv);
    svState = { si: 0, ii: 0, paused: false, muted: true, raf: 0, last: 0, elapsed: 0, dur: 5000, video: null, held: false, holdT: 0, pushed: false };

    sv.addEventListener("click", function (e) {
      var a = e.target.closest("[data-a]"); if (!a) return;
      var act = a.getAttribute("data-a");
      if (act === "close") closeViewer();
      else if (act === "pause") setPaused(!svState.paused);
      else if (act === "mute") { svState.muted = !svState.muted; applyMute(); }
    });
    var zl = $(".wv-sv-zone.l", sv), zr = $(".wv-sv-zone.r", sv);
    [zl, zr].forEach(function (z) {
      z.addEventListener("pointerdown", function () { svState.held = false; clearTimeout(svState.holdT); svState.holdT = setTimeout(function () { svState.held = true; setPaused(true, true); }, 260); });
      var up = function () { clearTimeout(svState.holdT); if (svState.held) setPaused(false, true); };
      z.addEventListener("pointerup", up); z.addEventListener("pointercancel", up); z.addEventListener("pointerleave", up);
    });
    zl.addEventListener("click", function () { if (svState.held) { svState.held = false; return; } prevItem(); });
    zr.addEventListener("click", function () { if (svState.held) { svState.held = false; return; } nextItem(); });

    var sx = 0, sy = 0;
    sv.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    sv.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dy) > 90 && Math.abs(dy) > Math.abs(dx) && dy > 0) { closeViewer(); }
      else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? nextStory() : prevStory(); }
    }, { passive: true });
    document.addEventListener("keydown", function (e) {
      if (!sv.classList.contains("is-open")) return;
      if (e.key === "Escape") closeViewer();
      else if (e.key === "ArrowRight") nextItem();
      else if (e.key === "ArrowLeft") prevItem();
      else if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); setPaused(!svState.paused); }
      else if (e.key === "Tab") { var f = $$("button", sv).filter(function (b) { return !b.hidden; }); if (!f.length) return; var first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    });
    window.addEventListener("popstate", function () { if (sv.classList.contains("is-open")) closeViewer(true); });
    document.addEventListener("visibilitychange", function () { if (document.hidden && sv.classList.contains("is-open")) setPaused(true, true); });
  }

  function applyMute() {
    var b = $('[data-a="mute"]', sv);
    if (svState.video) svState.video.muted = svState.muted;
    b.setAttribute("aria-label", svState.muted ? "Unmute video" : "Mute video");
    b.innerHTML = '<i class="fas fa-volume-' + (svState.muted ? "xmark" : "high") + '" aria-hidden="true"></i>';
  }
  function setPaused(p, silent) {
    svState.paused = p;
    if (svState.video) { if (p) svState.video.pause(); else svState.video.play().catch(function () {}); }
    var b = $('[data-a="pause"]', sv);
    b.setAttribute("aria-label", p ? "Resume story" : "Pause story");
    b.innerHTML = '<i class="fas fa-' + (p ? "play" : "pause") + '" aria-hidden="true"></i>';
  }
  function showItem() {
    cancelAnimationFrame(svState.raf);
    var s = stories[svState.si], it = s.items[svState.ii], stage = $(".wv-sv-stage", sv);
    if (svState.video) { try { svState.video.pause(); svState.video.removeAttribute("src"); svState.video.load(); } catch (e) {} svState.video = null; }
    stage.innerHTML = "";
    $(".wv-sv-meta strong", sv).textContent = s.title;
    $(".wv-sv-cap", sv).textContent = it.caption || "";
    $(".wv-sv-bars", sv).innerHTML = s.items.map(function (_, i) { return '<i class="' + (i < svState.ii ? "done" : "") + '"><b></b></i>'; }).join("");
    var mute = $('[data-a="mute"]', sv);
    svState.elapsed = 0; svState.last = 0;
    if (it.type === "video") {
      var v = document.createElement("video");
      v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
      v.muted = svState.muted; v.preload = "metadata"; v.controls = false;
      if (it.poster) v.poster = it.poster;
      v.src = it.src;                                  // only the CURRENT video is ever loaded
      v.addEventListener("ended", nextItem);
      stage.appendChild(v); svState.video = v; svState.dur = 0; mute.hidden = false; applyMute();
      if (!svState.paused) v.play().catch(function () {});
    } else {
      var img = new Image(); img.alt = it.caption || s.title; img.decoding = "async"; img.src = it.src; stage.appendChild(img);
      svState.dur = (it.duration || 5) * 1000; mute.hidden = true;
    }
    svState.raf = requestAnimationFrame(tick);
  }
  function tick(ts) {
    if (!sv.classList.contains("is-open")) return;
    var bar = $$(".wv-sv-bars i", sv)[svState.ii] && $$(".wv-sv-bars i b", sv)[svState.ii];
    if (svState.last && !svState.paused && !svState.video) svState.elapsed += ts - svState.last;
    svState.last = ts;
    var p;
    if (svState.video) p = svState.video.duration ? svState.video.currentTime / svState.video.duration : 0;
    else p = svState.elapsed / svState.dur;
    if (bar) bar.style.width = Math.min(100, p * 100) + "%";
    if (!svState.video && p >= 1) { nextItem(); return; }
    svState.raf = requestAnimationFrame(tick);
  }
  function nextItem() {
    var s = stories[svState.si];
    if (svState.ii < s.items.length - 1) { svState.ii++; showItem(); } else nextStory();
  }
  function prevItem() {
    if (svState.ii > 0) { svState.ii--; showItem(); } else if (svState.si > 0) { svState.si--; svState.ii = 0; showItem(); } else showItem();
  }
  function nextStory() { if (svState.si < stories.length - 1) { svState.si++; svState.ii = 0; showItem(); } else closeViewer(); }
  function prevStory() { if (svState.si > 0) { svState.si--; svState.ii = 0; showItem(); } }
  function openViewer(i, trigger) {
    buildViewer();
    svState.si = i; svState.ii = 0; svState.paused = false; svState.trigger = trigger;
    sv.classList.add("is-open");
    if (window.WVEnquiry) WVEnquiry.lockScroll();
    try { history.pushState({ wvStory: 1 }, ""); svState.pushed = true; } catch (e) { svState.pushed = false; }
    setPaused(false);
    showItem();
    $('[data-a="close"]', sv).focus({ preventScroll: true });
  }
  function closeViewer(fromPop) {
    if (!sv || !sv.classList.contains("is-open")) return;
    cancelAnimationFrame(svState.raf);
    if (svState.video) { try { svState.video.pause(); svState.video.removeAttribute("src"); svState.video.load(); } catch (e) {} svState.video = null; }
    $(".wv-sv-stage", sv).innerHTML = "";
    sv.classList.remove("is-open");
    if (window.WVEnquiry) WVEnquiry.unlockScroll();
    if (svState.pushed && !fromPop) { svState.pushed = false; try { history.back(); } catch (e) {} }
    svState.pushed = false;
    if (svState.trigger && svState.trigger.focus) svState.trigger.focus({ preventScroll: true });
  }

  /* ============================================================ 5. CLICK ROUTING */
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-wv-trip],[data-wv-deal],[data-wv-dep],[data-wv-event],[data-wv-generic],[data-wv-story]");
    if (!t || !window.WVEnquiry) return;
    var C = WVContent.get();
    if (t.hasAttribute("data-wv-trip")) { var trips = $("#wvTrips").__trips; WVEnquiry.openTrip(trips[+t.getAttribute("data-wv-trip")].title, { trigger: t }); }
    else if (t.hasAttribute("data-wv-deal")) WVEnquiry.openDeal($("#wvDeals").__deals[+t.getAttribute("data-wv-deal")], t);
    else if (t.hasAttribute("data-wv-dep")) WVEnquiry.openDeparture($("#wvDeps").__deps[+t.getAttribute("data-wv-dep")], t);
    else if (t.hasAttribute("data-wv-event")) WVEnquiry.openEvent($("#wvEvents").__events[+t.getAttribute("data-wv-event")], t);
    else if (t.hasAttribute("data-wv-story")) openViewer(+t.getAttribute("data-wv-story"), t);
    else {
      var kind = t.getAttribute("data-wv-generic");
      if (kind === "events") WVEnquiry.openGeneric("Christmas & New Year celebrations", "New Year Party Enquiry", { selected: "Christmas & New Year celebrations", selectedLabel: "Interested in", trigger: t });
      else if (kind === "winter") WVEnquiry.openGeneric("Plan your winter trip", "New Winter Collection Enquiry", { selected: (C.theme && C.theme.winterTitle) || "Winter Collection 2026–27", selectedLabel: "Collection", trigger: t });
    }
  });

  function renderAll() {
    var C = WVContent.get();
    renderTrips(C); renderDeals(C); renderDepartures(C); renderEvents(C); renderWinter(C); renderStories(C); renderItineraries(C);
  }

  function init() {
    initBooking();
    renderAll();
    WVContent.ready.then(renderAll);
    setInterval(function () { renderWinter(WVContent.get()); }, 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
