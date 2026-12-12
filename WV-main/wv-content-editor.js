/* Wander Venture – schema-driven content editor (used by admin-content.html).
   Pure UI: edits a JS object in place and reports changes. Saving is done by the page (Firebase). */
(function () {
  "use strict";
  var T = function (key, label, extra) { return Object.assign({ key: key, label: label, type: "text" }, extra || {}); };
  var B = function (key, label) { return { key: key, label: label, type: "bool" }; };

  var SECTIONS = [
    { key: "trips", title: "Trending Trips", kind: "list", itemTitle: "title", fields: [
      T("id", "ID (no spaces)"), T("title", "Title"), T("region", "Region"), T("duration", "Duration (e.g. 2 Nights / 3 Days)"), T("stay", "Stay details (only real ones)"),
      T("tagline", "Short tagline"), T("badge", "Badge (e.g. Trending)"), { key: "art", label: "Artwork if no photo", type: "select", options: ["forest", "snow", "lake", "peak", "river"] },
      T("image", "Photo URL (https, properly licensed)", { url: true }), T("imageCredit", "Photo credit"), B("active", "Show on website")] },
    { key: "hotDeals", title: "Hot Deals", kind: "list", itemTitle: "title", fields: [
      T("id", "ID"), T("title", "Deal title"), T("destination", "Destination"), T("badge", "Badge"), T("detail", "Details (real terms only)", { area: true }),
      T("validTill", "Valid till (ISO, e.g. 2027-01-10T23:59:59+05:30)"), T("validLabel", "Valid till (display text)"), B("active", "Show on website")] },
    { key: "departures", title: "Upcoming Departures", kind: "list", itemTitle: "title", fields: [
      T("id", "ID"), T("title", "Trip title"), T("destination", "Destination"), T("dateLabel", "Date (display text)"), T("dateISO", "Date (YYYY-MM-DD)", { date: true }),
      T("duration", "Duration"), T("seatsLeft", "Seats left (only if genuine)"), B("active", "Show on website")] },
    { key: "events", title: "Parties & Events", kind: "list", itemTitle: "title", fields: [
      T("id", "ID"), T("title", "Event name"), T("location", "Location"), T("dateLabel", "Date (display text)"), T("dateISO", "Start date (YYYY-MM-DD)", { date: true }),
      T("endISO", "End (optional ISO, e.g. 2026-12-31T23:59:59+05:30)"), T("time", "Time"), T("poster", "Poster image URL (https)", { url: true }), T("availability", "Availability (genuine only)"),
      { key: "inclusions", label: "Inclusions (one per line)", type: "strings" },
      { key: "passes", label: "Pass categories", type: "objects", itemTitle: "name", fields: [T("name", "Pass name"), T("price", "Price (actual, e.g. ₹1,499)")] },
      B("active", "Show on website")] },
    { key: "pastEvents", title: "Previous Event Highlights", kind: "list", itemTitle: "title", fields: [
      T("id", "ID"), T("title", "Event name"), T("location", "Location"), T("dateLabel", "Date (display text)"), T("note", "Note"), T("link", "Link (page, e.g. wave.html)"), T("linkLabel", "Link label"), T("poster", "Poster URL (https)", { url: true })] },
    { key: "stories", title: "Travel Stories", kind: "list", itemTitle: "title", fields: [
      T("id", "ID"), T("title", "Story title"), T("cover", "Cover image URL (https)", { url: true }), B("active", "Show on website"),
      { key: "items", label: "Story items (real photos / videos only)", type: "objects", itemTitle: "caption", fields: [
        { key: "type", label: "Type", type: "select", options: ["image", "video"] }, T("src", "Media URL (https)", { url: true }), T("poster", "Video poster URL (optional)", { url: true }),
        T("caption", "Caption"), { key: "duration", label: "Seconds (images)", type: "number" }] }] },
    { key: "itineraries", title: "Itinerary Links", kind: "list", itemTitle: "title", fields: [
      T("title", "Title"), T("url", "Link (page or https URL)"), T("note", "Note"), B("active", "Show on website")] },
    { key: "theme", title: "Seasonal Theme", kind: "object", fields: [
      B("christmasEnabled", "Christmas decorations"), B("newYearEnabled", "New Year gold accents"), B("snowEnabled", "Snowfall"),
      T("christmasUntil", "Christmas + New Year end (ISO, India time)"), B("winterCollectionEnabled", "Winter Collection section"),
      T("winterCollectionUntil", "Winter Collection end (optional ISO)"), T("winterTitle", "Winter section title"), T("winterSubtitle", "Winter section subtitle", { area: true })] }
  ];

  var uid = 0;
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") e.textContent = attrs[k]; else if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }

  function fieldEl(f, obj, onChange) {
    var id = "ce" + (++uid), wrap = el("div", { "class": "ce-field" });
    if (f.type === "bool") {
      var cb = el("input", { type: "checkbox", id: id }); cb.checked = obj[f.key] !== false && !!obj[f.key] || (obj[f.key] === undefined && f.key === "active");
      if (obj[f.key] === undefined && f.key === "active") obj[f.key] = true;
      cb.addEventListener("change", function () { obj[f.key] = cb.checked; onChange(); });
      wrap.className = "ce-field ce-bool"; wrap.appendChild(cb); wrap.appendChild(el("label", { "for": id, text: f.label })); return wrap;
    }
    wrap.appendChild(el("label", { "for": id, text: f.label }));
    var inp;
    if (f.type === "select") {
      inp = el("select", { id: id }); f.options.forEach(function (o) { inp.appendChild(el("option", { value: o, text: o })); }); inp.value = obj[f.key] || f.options[0]; if (!obj[f.key]) obj[f.key] = inp.value;
      inp.addEventListener("change", function () { obj[f.key] = inp.value; onChange(); });
    } else if (f.type === "strings") {
      inp = el("textarea", { id: id, rows: "3" }); inp.value = (obj[f.key] || []).join("\n");
      inp.addEventListener("input", function () { obj[f.key] = inp.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean); onChange(); });
    } else if (f.type === "objects") {
      wrap.appendChild(listEl(obj, f, onChange, true)); return wrap;
    } else {
      inp = f.area ? el("textarea", { id: id, rows: "3" }) : el("input", { id: id, type: f.type === "number" ? "number" : (f.url ? "url" : "text") });
      inp.value = obj[f.key] == null ? "" : obj[f.key];
      if (f.url) inp.placeholder = "https://…";
      inp.addEventListener("input", function () {
        var v = inp.value;
        if (f.type === "number") obj[f.key] = v === "" ? "" : Number(v); else obj[f.key] = v;
        if (f.url) inp.classList.toggle("bad", !!v && !/^https:\/\//i.test(v) && !/^[\w./-]+\.(png|jpe?g|webp|svg)$/i.test(v));
        onChange();
      });
    }
    wrap.appendChild(inp); return wrap;
  }

  function itemEl(f, arr, idx, onChange, rerender) {
    var item = arr[idx];
    var d = el("details", { "class": "ce-item", open: "" });
    var s = el("summary", { text: (item[f.itemTitle] || ("Item " + (idx + 1))) });
    d.appendChild(s);
    var body = el("div", { "class": "ce-body" });
    f.fields.forEach(function (sub) {
      body.appendChild(fieldEl(sub, item, function () { s.textContent = item[f.itemTitle] || ("Item " + (idx + 1)); onChange(); }));
    });
    var bar = el("div", { "class": "ce-bar" });
    [["↑ Up", -1], ["↓ Down", 1]].forEach(function (b) {
      var btn = el("button", { type: "button", text: b[0] });
      btn.addEventListener("click", function () { var j = idx + b[1]; if (j < 0 || j >= arr.length) return; var t = arr[idx]; arr[idx] = arr[j]; arr[j] = t; onChange(); rerender(); });
      bar.appendChild(btn);
    });
    var del = el("button", { type: "button", "class": "ce-del", text: "Delete" });
    del.addEventListener("click", function () { if (confirm("Delete this item?")) { arr.splice(idx, 1); onChange(); rerender(); } });
    bar.appendChild(del); body.appendChild(bar); d.appendChild(body); return d;
  }

  function listEl(parent, f, onChange, nested) {
    var box = el("div", { "class": "ce-list" });
    function draw() {
      box.innerHTML = "";
      parent[f.key] = parent[f.key] || [];
      var arr = parent[f.key];
      arr.forEach(function (_, i) { box.appendChild(itemEl(f, arr, i, onChange, draw)); });
      var add = el("button", { type: "button", "class": "ce-add", text: "+ Add " + (nested ? "entry" : "item") });
      add.addEventListener("click", function () { var o = {}; if (f.fields.some(function (x) { return x.key === "active"; })) o.active = true; arr.push(o); onChange(); draw(); });
      box.appendChild(add);
      if (!arr.length) box.insertBefore(el("p", { "class": "ce-empty", text: "Nothing here yet." }), add);
    }
    draw(); return box;
  }

  function mount(container, data, section, onChange) {
    container.innerHTML = "";
    var sec = SECTIONS.filter(function (s) { return s.key === section; })[0];
    if (!sec) return;
    container.appendChild(el("h2", { text: sec.title }));
    if (sec.kind === "object") {
      data[sec.key] = data[sec.key] || {};
      sec.fields.forEach(function (f) { container.appendChild(fieldEl(f, data[sec.key], onChange)); });
    } else {
      container.appendChild(listEl(data, { key: sec.key, itemTitle: sec.itemTitle, fields: sec.fields }, onChange, false));
    }
  }

  window.WVEditor = { SECTIONS: SECTIONS, mount: mount };
})();
