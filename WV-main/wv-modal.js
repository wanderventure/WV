/* =============================================================================
   Wander Venture – same-page enquiry modal (bottom sheet on phones)
   - Accessible: role=dialog, focus trap, Esc to close, focus returns to trigger
   - Body scroll lock that works on iOS Safari
   - Browser Back button closes the popup instead of leaving the page
   - Submits through WVForms (real e-mail delivery); thank-you shows inside the popup
   ========================================================================== */
(function () {
  "use strict";

  var modal, sheet, content, lastTrigger, scrollY = 0, historyPushed = false, closingFromPop = false;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function today() { return (window.WVForms && WVForms.today) ? WVForms.today() : new Date().toISOString().slice(0, 10); }

  function build() {
    if (modal) return;
    modal = document.createElement("div");
    modal.className = "wv-modal";
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML =
      '<div class="wv-modal-sheet" role="dialog" aria-modal="true" aria-labelledby="wvModalTitle" tabindex="-1">' +
      '<span class="wv-modal-grab" aria-hidden="true"></span>' +
      '<button type="button" class="wv-modal-close" aria-label="Close enquiry form" data-wv-close>&times;</button>' +
      '<div class="wv-modal-body"></div></div>';
    document.body.appendChild(modal);
    sheet = modal.querySelector(".wv-modal-sheet");
    content = modal.querySelector(".wv-modal-body");

    modal.addEventListener("mousedown", function (e) { modal.__downOnBackdrop = (e.target === modal); });
    modal.addEventListener("click", function (e) {
      if (e.target === modal && modal.__downOnBackdrop) close();
      if (e.target.closest && e.target.closest("[data-wv-close]")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("is-open")) return;
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key === "Tab") trap(e);
    });
    window.addEventListener("popstate", function () {
      if (modal.classList.contains("is-open")) { closingFromPop = true; close(); closingFromPop = false; }
    });
  }

  function focusables() {
    return Array.prototype.slice.call(sheet.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]):not(.wv-honey), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(function (el) { return el.offsetWidth || el.offsetHeight || el.getClientRects().length; });
  }
  function trap(e) {
    var f = focusables();
    if (!f.length) { e.preventDefault(); sheet.focus(); return; }
    var first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || a === sheet)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }

  function lock() {
    scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    document.body.style.top = (-scrollY) + "px";
    document.body.classList.add("wv-lock");
  }
  function unlock() {
    document.body.classList.remove("wv-lock");
    document.body.style.top = "";
    window.scrollTo(0, scrollY);
  }

  function open(html, opts) {
    build();
    opts = opts || {};
    lastTrigger = opts.trigger || document.activeElement;
    content.innerHTML = html;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    lock();
    try { history.pushState({ wvModal: 1 }, ""); historyPushed = true; } catch (e) { historyPushed = false; }
    sheet.scrollTop = 0;
    setTimeout(function () {
      var f = content.querySelector("input:not([type=hidden]):not(.wv-honey), select, textarea");
      (f || sheet).focus({ preventScroll: true });
    }, 60);
    var form = content.querySelector("form");
    if (form && typeof opts.onReady === "function") opts.onReady(form);
    return form;
  }

  function close() {
    if (!modal || !modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    unlock();
    content.innerHTML = "";
    if (historyPushed && !closingFromPop) { historyPushed = false; try { history.back(); } catch (e) {} }
    historyPushed = false;
    if (lastTrigger && lastTrigger.focus) { try { lastTrigger.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ---------- field builder ---------- */
  var uid = 0;
  function field(f) {
    var id = "wvf" + (++uid);
    var req = f.required ? " required" : "";
    var star = f.required ? ' <span class="wv-req" aria-hidden="true">*</span>' : "";
    var attrs = "";
    if (f.min != null) attrs += ' min="' + esc(f.min) + '"';
    if (f.max != null) attrs += ' max="' + esc(f.max) + '"';
    if (f.placeholder) attrs += ' placeholder="' + esc(f.placeholder) + '"';
    if (f.autocomplete) attrs += ' autocomplete="' + esc(f.autocomplete) + '"';
    if (f.inputmode) attrs += ' inputmode="' + esc(f.inputmode) + '"';
    if (f.pattern) attrs += ' pattern="' + esc(f.pattern) + '"';
    if (f.value != null) attrs += ' value="' + esc(f.value) + '"';
    var html;
    if (f.type === "select") {
      html = '<select id="' + id + '" name="' + esc(f.name) + '"' + req + '>' +
        (f.required ? '<option value="">Select</option>' : '<option value="">Select (optional)</option>') +
        f.options.map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("") + "</select>";
    } else if (f.type === "textarea") {
      html = '<textarea id="' + id + '" name="' + esc(f.name) + '"' + req + attrs + ' rows="3"></textarea>';
    } else if (f.type === "checkbox") {
      return '<label class="wv-check" for="' + id + '"><input type="checkbox" id="' + id + '" name="' + esc(f.name) + '" data-label="' + esc(f.label) + '"' + req + '><span>' + esc(f.text) + "</span></label>";
    } else {
      html = '<input id="' + id + '" name="' + esc(f.name) + '" type="' + (f.type || "text") + '"' + req + attrs + ">";
    }
    return '<div class="wv-field"><label for="' + id + '">' + esc(f.label) + star + "</label>" + html + (f.hint ? '<span class="wv-hint">' + esc(f.hint) + "</span>" : "") + "</div>";
  }
  function row(fields) {
    return '<div class="wv-row">' + fields.map(field).join("") + "</div>";
  }

  var TRIP_FIELDS = function (o) {
    return [
      row([
        { label: "Full name", name: "name", required: true, autocomplete: "name" },
        { label: "Mobile / WhatsApp number", name: "phone", type: "tel", required: true, autocomplete: "tel", inputmode: "tel", placeholder: "10-digit mobile number" }
      ]),
      row([
        { label: "Departure city", name: "departure_city", required: true, autocomplete: "address-level2" },
        { label: "Travel date", name: "travel_date", type: "date", min: today(), required: !!o.dateRequired }
      ]),
      row([
        { label: "Number of passengers", name: "passengers", type: "number", min: 1, max: 100, value: 2, required: true },
        { label: "Trip preference", name: "trip_preference", type: "select", required: true, options: o.prefOptions || ["Private trip (only my group)", "Group trip (join others)", "Not sure yet"] }
      ]),
      row([
        { label: "Approximate budget per person", name: "budget", placeholder: "Optional", hint: "Optional" },
        { label: "Email (optional)", name: "email", type: "email", autocomplete: "email" }
      ]),
      field({ label: "Special requirements", name: "requirements", type: "textarea", placeholder: "Optional — stay type, pickup, dietary needs, celebrations…" }),
      field({ type: "checkbox", name: "consent", label: "Contact consent", text: "I agree to be contacted by Wander Venture on call or WhatsApp about this enquiry.", required: true })
    ].join("");
  };

  function formShell(o, inner) {
    var tag = o.selected
      ? '<p class="wv-selected-tag"><i class="fas fa-location-dot" aria-hidden="true"></i><span>' + esc(o.selectedLabel || "Selected") + ": " + esc(o.selected) + "</span></p>" : "";
    var hidden = o.selected ? '<input type="hidden" name="selected" data-label="' + esc(o.selectedLabel || "Selected") + '" value="' + esc(o.selected) + '">' : "";
    (o.hidden || []).forEach(function (h) { hidden += '<input type="hidden" data-label="' + esc(h[0]) + '" value="' + esc(h[1]) + '">'; });
    return '<h2 id="wvModalTitle">' + esc(o.title) + "</h2>" +
      (o.subtitle ? '<p class="wv-modal-sub">' + esc(o.subtitle) + "</p>" : "") + tag +
      '<form class="wv-form" data-wv-subject="' + esc(o.subject) + '">' + hidden + inner +
      '<button type="submit" class="wv-btn wv-btn-primary wv-submit">' + esc(o.submitLabel || "Send Enquiry") + "</button>" +
      '<p class="wv-fine">Prefer chat? <a href="https://wa.me/917007051245?text=' + encodeURIComponent(o.waText || ("Hi Wander Venture, I am interested in " + (o.selected || "a trip") + ". Please share details.")) + '" target="_blank" rel="noopener">Message us on WhatsApp</a></p></form>';
  }

  /* ---------- public presets ---------- */
  function openTrip(name, extra) {
    extra = extra || {};
    var o = {
      title: "Plan your " + name + " trip",
      subtitle: "Share a few details — our team will call you with the best available options.",
      selected: name, selectedLabel: "Destination",
      subject: "New " + name + " Trip Enquiry",
      hidden: extra.hidden, trigger: extra.trigger,
      waText: "Hi Wander Venture, I am interested in " + name + ". Please share details."
    };
    return open(formShell(o, TRIP_FIELDS({})), { trigger: extra.trigger });
  }
  function openPackage(name, trigger) {
    var o = {
      title: "Get a quote — " + name, subtitle: "Tell us how you plan to travel and we will share the best available package options.",
      selected: name, selectedLabel: "Package", subject: "New Package Quote Enquiry — " + name,
      waText: "Hi, I am interested in " + name + ". Please share full details."
    };
    return open(formShell(o, TRIP_FIELDS({})), { trigger: trigger });
  }
  function openDeal(deal, trigger) {
    var o = {
      title: "Enquire: " + deal.title, subtitle: "We will confirm current availability and pricing with you directly.",
      selected: deal.title, selectedLabel: "Deal", subject: "New Hot Deal Enquiry — " + deal.title, hidden: [["Destination", deal.destination || ""]].filter(function (h) { return h[1]; })
    };
    return open(formShell(o, TRIP_FIELDS({ dateRequired: false })), { trigger: trigger });
  }
  function openDeparture(dep, trigger) {
    var o = {
      title: "Join: " + dep.title, subtitle: "Share your details and we will confirm seats and the latest itinerary.",
      selected: dep.title, selectedLabel: "Upcoming departure", subject: "New Upcoming Departure Enquiry — " + dep.title,
      hidden: [["Departure date", dep.date || ""], ["Destination", dep.destination || ""]].filter(function (h) { return h[1]; })
    };
    return open(formShell(o, TRIP_FIELDS({})), { trigger: trigger });
  }
  function openEvent(ev, trigger) {
    var passes = (ev.passes || []).map(function (p) { return p.name + (p.price ? " — " + p.price : ""); });
    var inner = [
      row([
        { label: "Full name", name: "name", required: true, autocomplete: "name" },
        { label: "Mobile / WhatsApp number", name: "phone", type: "tel", required: true, autocomplete: "tel", inputmode: "tel", placeholder: "10-digit mobile number" }
      ]),
      row([
        { label: "Email (optional)", name: "email", type: "email", autocomplete: "email" },
        { label: "City", name: "city", required: true, autocomplete: "address-level2" }
      ]),
      row([
        passes.length ? { label: "Pass / package", name: "pass", type: "select", required: true, options: passes } : { label: "Interested in", name: "interest", placeholder: "Entry pass, stay, group booking…" },
        { label: "Number of guests", name: "guests", type: "number", min: 1, max: 100, value: 2, required: true }
      ]),
      field({ label: "Special requirements", name: "requirements", type: "textarea", placeholder: "Optional" }),
      field({ type: "checkbox", name: "consent", label: "Contact consent", text: "I agree to be contacted by Wander Venture about this event.", required: true })
    ].join("");
    var hidden = [["Event date", ev.date || ""], ["Time", ev.time || ""], ["Location", ev.location || ""]].filter(function (h) { return h[1]; });
    var o = {
      title: ev.title, subtitle: [ev.date, ev.location].filter(Boolean).join(" • ") || "Share your details and we will confirm availability.",
      selected: ev.title, selectedLabel: "Event", subject: "New " + ev.title + " Enquiry", hidden: hidden,
      submitLabel: "Send Enquiry"
    };
    return open(formShell(o, inner), { trigger: trigger });
  }
  function openGeneric(title, subject, extra) {
    var o = { title: title, subtitle: "Tell us what you are planning — we will get back with the best available options.", subject: subject, selected: (extra && extra.selected) || "" , selectedLabel: (extra && extra.selectedLabel) || "Interested in" };
    if (!o.selected) delete o.selected;
    return open(formShell(o, TRIP_FIELDS({})), { trigger: extra && extra.trigger });
  }

  window.WVEnquiry = {
    open: open, close: close, lockScroll: lock, unlockScroll: unlock, field: field, row: row, esc: esc,
    openTrip: openTrip, openPackage: openPackage, openDeal: openDeal, openDeparture: openDeparture,
    openEvent: openEvent, openGeneric: openGeneric
  };
})();
