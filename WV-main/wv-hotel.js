/* Wander Venture – advanced hotel enquiry behaviour (hotels.html only).
   Delivery is handled by wv-forms.js; this file only drives the form UI. */
(function () {
  "use strict";
  var form = document.getElementById("wvHotelForm");
  if (!form) return;

  var $ = function (id) { return document.getElementById(id); };
  var checkin = $("h-checkin"), checkout = $("h-checkout"), nights = $("h-nights");
  var adults = $("h-adults"), children = $("h-children"), rooms = $("h-rooms");
  var agesBox = $("wvhAges"), agesGrid = $("wvhAgesGrid"), roomsGrid = $("wvhRoomsGrid"), cap = $("wvhCapacity");

  var OCC = [["Single", 1], ["Double", 2], ["Twin", 2], ["Triple", 3], ["Quad", 4]];
  var TYPES = ["No preference", "Standard", "Deluxe", "Super Deluxe", "Superior", "Premium", "Executive", "Suite", "Family Room", "Dormitory"];

  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function parse(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function clampInt(el, lo, hi) {
    var n = parseInt(el.value, 10);
    if (isNaN(n)) n = lo;
    return Math.max(lo, Math.min(hi, n));
  }

  /* ---- dates & nights ---- */
  var todayIso = WVForms.today();
  checkin.min = todayIso;
  function syncDates() {
    var a = parse(checkin.value);
    if (a) {
      var next = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1);
      checkout.min = iso(next);
      if (checkout.value && checkout.value < checkout.min) checkout.value = "";
    } else {
      checkout.min = todayIso;
    }
    var b = parse(checkout.value);
    if (a && b && b > a) {
      var n = Math.round((b - a) / 86400000);
      nights.value = n + (n === 1 ? " night" : " nights");
    } else {
      nights.value = "";
    }
  }
  checkin.addEventListener("change", syncDates);
  checkout.addEventListener("change", syncDates);
  checkin.addEventListener("input", syncDates);
  checkout.addEventListener("input", syncDates);

  /* ---- children ages ---- */
  function buildAges() {
    var n = clampInt(children, 0, 20);
    var have = agesGrid.querySelectorAll("select").length;
    if (n === 0) { agesGrid.innerHTML = ""; agesBox.hidden = true; return; }
    agesBox.hidden = false;
    for (var i = have; i < n; i++) {
      var wrap = document.createElement("label");
      wrap.className = "wvh-age";
      var opts = '<option value="">Age</option><option value="Under 1 year">Under 1 year</option>';
      for (var a = 1; a <= 17; a++) opts += '<option value="' + a + ' years">' + a + (a === 1 ? " year" : " years") + "</option>";
      wrap.innerHTML = "<span>Child " + (i + 1) + '</span><select required data-label="Child ' + (i + 1) + ' age">' + opts + "</select>";
      agesGrid.appendChild(wrap);
    }
    while (agesGrid.children.length > n) agesGrid.removeChild(agesGrid.lastChild);
  }
  children.addEventListener("input", function () { buildAges(); capacity(); });
  children.addEventListener("change", function () { children.value = clampInt(children, 0, 20); buildAges(); capacity(); });

  /* ---- rooms ---- */
  function roomCard(i) {
    var div = document.createElement("div");
    div.className = "wvh-room";
    var occ = OCC.map(function (o, idx) { return "<option" + (idx === 1 ? " selected" : "") + ' value="' + o[0] + '">' + o[0] + " (" + o[1] + (o[1] === 1 ? " guest" : " guests") + ")</option>"; }).join("");
    var types = TYPES.map(function (t) { return '<option value="' + (t === "No preference" ? "No preference" : t) + '">' + t + "</option>"; }).join("");
    div.innerHTML = '<strong>Room ' + (i + 1) + '</strong>' +
      '<label><span>Occupancy</span><select data-room="occ" data-label="Room ' + (i + 1) + ' — Occupancy">' + occ + "</select></label>" +
      '<label><span>Room type</span><select data-room="type" data-label="Room ' + (i + 1) + ' — Room type">' + types + "</select></label>";
    return div;
  }
  function buildRooms() {
    var n = clampInt(rooms, 1, 12);
    for (var i = roomsGrid.children.length; i < n; i++) roomsGrid.appendChild(roomCard(i));
    while (roomsGrid.children.length > n) roomsGrid.removeChild(roomsGrid.lastChild);
    capacity();
  }
  rooms.addEventListener("input", buildRooms);
  rooms.addEventListener("change", function () { rooms.value = clampInt(rooms, 1, 12); buildRooms(); });
  roomsGrid.addEventListener("change", capacity);
  adults.addEventListener("input", capacity);
  adults.addEventListener("change", function () { adults.value = clampInt(adults, 1, 60); capacity(); });

  function capacity() {
    var sel = roomsGrid.querySelectorAll('select[data-room="occ"]');
    var total = 0;
    Array.prototype.forEach.call(sel, function (s) {
      OCC.forEach(function (o) { if (o[0] === s.value) total += o[1]; });
    });
    var guests = clampInt(adults, 1, 60) + clampInt(children, 0, 20);
    cap.textContent = guests > total
      ? "Heads-up: " + guests + " guests selected but the chosen rooms sleep " + total + ". We can suggest extra beds or more rooms — you can still submit."
      : "";
  }

  /* ---- extra validation (runs before sending) ---- */
  form.__wvValidate = function () {
    var errs = [];
    var a = parse(checkin.value), b = parse(checkout.value);
    if (a && checkin.value < todayIso) errs.push({ el: checkin, msg: "Check-in date cannot be in the past." });
    if (a && b && b <= a) errs.push({ el: checkout, msg: "Check-out date must be after the check-in date." });
    if (parseInt(rooms.value, 10) > parseInt(adults.value, 10) + parseInt(children.value || "0", 10)) {
      errs.push({ el: rooms, msg: "Number of rooms cannot be more than the number of guests." });
    }
    return errs;
  };
  form.__wvAfterReset = function () { setTimeout(function () { roomsGrid.innerHTML = ""; agesGrid.innerHTML = ""; buildRooms(); buildAges(); syncDates(); }, 0); };

  buildRooms(); buildAges(); syncDates();
})();
