/* Wander Venture – website content (trips, deals, departures, events, stories, itineraries, theme).
   1) DEFAULTS below are always available (works with no backend).
   2) If the admin has published content (Firestore document siteContent/main), it overrides
      the defaults. Public read-only access is needed for that document — see DEPLOYMENT guide.
   Nothing here is invented: prices, dates, seats and discounts stay empty until you add real ones. */
(function () {
  "use strict";

  var DEFAULTS = {
    version: 1,
    theme: {
      christmasEnabled: true,
      newYearEnabled: true,
      snowEnabled: true,
      /* Christmas + New Year decorations switch off automatically after this moment (India Standard Time). */
      christmasUntil: "2027-01-05T23:59:59+05:30",
      winterCollectionEnabled: true,
      /* Optional: set to an ISO date-time to auto-hide the Winter Collection section too. Empty = stays on. */
      winterCollectionUntil: "",
      winterTitle: "Winter Collection 2026–27",
      winterSubtitle: "Snow-side stays, cosy mountain escapes and festive getaways — planned end to end by Wander Venture."
    },
    trips: [
      { id: "jibhi-tirthan", title: "Jibhi & Tirthan Valley", region: "Himachal Pradesh", duration: "2 Nights / 3 Days", stay: "Hotel accommodation in Jibhi",
        tagline: "Forest trails, river valleys and unhurried village stays.", badge: "Trending", art: "forest", image: "", imageCredit: "", active: true },
      { id: "manali", title: "Manali", region: "Himachal Pradesh", duration: "", stay: "",
        tagline: "Snow-ready mountain town with cafés, valleys and adventure add-ons.", badge: "Winter pick", art: "snow", image: "", imageCredit: "", active: true },
      { id: "kashmir", title: "Kashmir", region: "Jammu & Kashmir", duration: "", stay: "",
        tagline: "Dal Lake, meadows and snow-covered Himalayan scenery.", badge: "Popular", art: "lake", image: "", imageCredit: "", active: true },
      { id: "chopta-tungnath", title: "Chopta & Tungnath", region: "Uttarakhand", duration: "", stay: "",
        tagline: "Meadows, alpine forest and the high-altitude Tungnath trek.", badge: "Trek", art: "peak", image: "", imageCredit: "", active: true },
      { id: "rishikesh", title: "Rishikesh", region: "Uttarakhand", duration: "", stay: "",
        tagline: "Rafting, riverside stays, yoga and mountain cafés.", badge: "Weekend getaway", art: "river",
        image: "https://images.unsplash.com/photo-1650341259809-9314b0de9268?q=80&w=900&auto=format&fit=crop", imageCredit: "Photo via Unsplash", active: true }
    ],
    hotDeals: [],
    departures: [],
    events: [],
    pastEvents: [
      { id: "dandiya-night-2026", title: "Dandiya Night — Rishikesh", location: "Rishikesh", dateLabel: "17 October 2026", note: "WAVE by Wander Venture", link: "wave.html", linkLabel: "View event highlights", poster: "" }
    ],
    stories: [],
    itineraries: []
  };

  function isObj(x) { return x && typeof x === "object" && !Array.isArray(x); }
  function merge(base, over) {
    var out = {};
    Object.keys(base).forEach(function (k) { out[k] = base[k]; });
    Object.keys(over || {}).forEach(function (k) {
      if (isObj(base[k]) && isObj(over[k])) out[k] = merge(base[k], over[k]);
      else out[k] = over[k];
    });
    return out;
  }

  var PROJECT = "wander-venture";
  var URL_DOC = "https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents/siteContent/main";

  function fetchRemote() {
    var ctl = ("AbortController" in window) ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 4000);
    return fetch(URL_DOC, { signal: ctl ? ctl.signal : undefined, cache: "no-cache" })
      .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error("status " + r.status); return r.json(); })
      .then(function (doc) {
        var s = doc && doc.fields && doc.fields.json && doc.fields.json.stringValue;
        if (!s) throw new Error("empty");
        return JSON.parse(s);
      });
  }

  var data = DEFAULTS;
  var ready = fetchRemote().then(function (remote) {
    data = merge(DEFAULTS, remote);
    return data;
  }).catch(function () { return data; });   // silently keep defaults (offline, rules not set, etc.)

  window.WVContent = {
    defaults: DEFAULTS,
    get: function () { return data; },
    ready: ready,
    merge: merge,
    docUrl: URL_DOC
  };
})();
