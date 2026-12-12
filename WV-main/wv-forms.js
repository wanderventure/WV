/* =============================================================================
   Wander Venture - universal enquiry submission
   Flow:  customer fills form -> submits -> full details e-mailed to
          info.wanderventure@gmail.com -> Thank You screen.

   - Uses the FormSubmit AJAX endpoint (free, no account/database needed).
   - The Thank You screen is shown ONLY after FormSubmit confirms acceptance.
   - On failure the form is left untouched so the customer can retry or use WhatsApp.
   - Works for every <form> on the page (also forms created later by JS).
   - Opt out with data-wv-skip, or take over manually with data-wv-managed and
     call WVForms.send(form, options).
   ========================================================================== */
(function () {
  "use strict";

  var CONFIG = {
    email: "info.wanderventure@gmail.com",
    endpoint: "https://formsubmit.co/ajax/info.wanderventure@gmail.com",
    whatsapp: "917007051245",
    brand: "Wander Venture",
    tagline: "Drop the stress, we plan the rest.",
    minFillMs: 1200,       // anti-bot: nobody completes a form faster than this after page load
    timeoutMs: 25000,
    maxLinks: 2            // anti-spam: free-text with more links than this is rejected
  };

  var loadedAt = Date.now();

  /* Subject line per page (used when a form has no data-wv-subject). */
  var PAGE_SUBJECTS = {
    "hotels": "New Hotel Booking Enquiry",
    "bali": "New Bali Package Enquiry",
    "dubai": "New Dubai Package Enquiry",
    "malaysia": "New Malaysia Package Enquiry",
    "vietnam": "New Vietnam Package Enquiry",
    "singapore": "New Singapore Package Enquiry",
    "saudi": "New Saudi Arabia Package Enquiry",
    "mauritius": "New Mauritius Package Enquiry",
    "europe": "New Europe Package Enquiry",
    "japan": "New Japan Package Enquiry",
    "nepal": "New Nepal Package Enquiry",
    "srilanka": "New Sri Lanka Package Enquiry",
    "switzerland": "New Switzerland Package Enquiry",
    "cruise": "New Cruise Enquiry",
    "forex": "New Forex Enquiry",
    "insurance": "New Travel Insurance Enquiry",
    "student-trips": "New Student Trip Enquiry",
    "fixed-departure": "New Fixed Departure Enquiry",
    "corporate": "New Corporate Travel Registration",
    "partner": "New Partner Enquiry",
    "visa": "New Visa Enquiry",
    "details": "New Package Enquiry",
    "religious": "New Religious Tour Enquiry",
    "rishikesh": "New Rishikesh Trip Enquiry",
    "kedarnath": "New Kedarnath Yatra Enquiry",
    "kerala": "New Kerala Package Enquiry",
    "jimcorbett": "New Jim Corbett Safari Enquiry",
    "mumbai": "New Mumbai Package Enquiry",
    "shimla": "New Shimla Trip Enquiry",
    "varanasi": "New Varanasi Trip Enquiry",
    "wave": "New WAVE Waitlist Enquiry",
    "event-party": "New Christmas & New Year Party Enquiry",
    "index": "New General Enquiry"
  };

  /* ------------------------------------------------------------------ utils */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function cssEsc(s) {
    return (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/([^\w-])/g, "\\$1");
  }
  function clean(t) {
    return String(t || "").replace(/\s+/g, " ").replace(/\s*\*+\s*$/, "").replace(/\s*:\s*$/, "").trim();
  }
  function pageKey() {
    var p = (location.pathname.split("/").pop() || "index.html").replace(/\.html?$/i, "");
    return p || "index";
  }
  function isHidden(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentNode) {
      if (n.hasAttribute("hidden") || n.getAttribute("aria-hidden") === "true" && n.hasAttribute("data-wv-conditional")) return true;
      try {
        var cs = window.getComputedStyle(n);
        if (cs && cs.display === "none") return true;
      } catch (e) { /* ignore */ }
    }
    return false;
  }
  function fmtDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) return v;
    var mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m[2] - 1];
    return (+m[3]) + " " + mon + " " + m[1];
  }
  function istNow() {
    try {
      return new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST";
    } catch (e) { return new Date().toISOString(); }
  }

  /* --------------------------------------------------------- field labelling */
  function labelOf(el, form) {
    if (el.getAttribute("data-label")) return clean(el.getAttribute("data-label"));
    var t = "";
    if (el.id) {
      var l = form.querySelector('label[for="' + cssEsc(el.id) + '"]') || document.querySelector('label[for="' + cssEsc(el.id) + '"]');
      if (l) t = l.textContent;
    }
    if (!t) {
      var wrap = el.closest("label");
      if (wrap) {
        var c = wrap.cloneNode(true);
        $$("input,select,textarea", c).forEach(function (x) { x.parentNode.removeChild(x); });
        t = c.textContent;
      }
    }
    if (!t) {
      var p = el.previousElementSibling, hops = 0;
      while (p && hops < 4) {
        if (p.tagName === "LABEL") { t = p.textContent; break; }
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(p.tagName) && p.type !== "hidden") break;
        p = p.previousElementSibling; hops++;
      }
    }
    if (!t) t = el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.name || el.id || "Field";
    return clean(t).replace(/\s*\(optional\)\s*$/i, "").slice(0, 90);
  }
  function groupLabel(el, form) {
    var fs = el.closest("fieldset");
    if (fs) {
      if (fs.getAttribute("data-label")) return clean(fs.getAttribute("data-label"));
      var lg = $("legend", fs);
      if (lg) return clean(lg.textContent);
    }
    return clean((el.name || "Options").replace(/[_-]+/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); }));
  }

  /* Build ordered [label, value] pairs for every visible, filled/relevant control. */
  function collect(form) {
    var pairs = [], seen = {}, groupDone = {};
    function add(label, value) {
      var k = label, n = 2;
      while (Object.prototype.hasOwnProperty.call(seen, k)) { k = label + " (" + n++ + ")"; }
      seen[k] = 1;
      pairs.push([k, value]);
    }
    $$("input, select, textarea", form).forEach(function (el) {
      var type = (el.type || "").toLowerCase();
      var name = el.name || "";
      if (el.disabled || type === "submit" || type === "button" || type === "reset" || type === "image" || type === "file") return;
      if (name === "_honey" || /^_/.test(name)) return;            // FormSubmit directives are handled separately
      if (el.hasAttribute("data-wv-ignore")) return;
      if (type !== "hidden" && isHidden(el)) return;

      if (type === "radio") {
        var rk = "r:" + (name || el.id);
        if (groupDone[rk]) return;
        groupDone[rk] = 1;
        var rs = name ? $$('input[type="radio"][name="' + cssEsc(name) + '"]', form) : [el];
        var chosen = rs.filter(function (r) { return r.checked; })[0];
        var rl = groupLabel(el, form);
        add(rl, chosen ? clean(labelOf(chosen, form) || chosen.value) && (chosen.value && chosen.value !== "on" ? chosen.value : labelOf(chosen, form)) : "Not selected");
        return;
      }
      if (type === "checkbox") {
        var same = name ? $$('input[type="checkbox"][name="' + cssEsc(name) + '"]', form) : [el];
        if (same.length > 1) {
          var ck = "c:" + name;
          if (groupDone[ck]) return;
          groupDone[ck] = 1;
          var on = same.filter(function (c) { return c.checked && !isHidden(c); }).map(function (c) {
            return (c.value && c.value !== "on") ? c.value : labelOf(c, form);
          });
          add(groupLabel(el, form), on.length ? on.join(", ") : "None selected");
        } else {
          var cl = labelOf(el, form);
          if (/agree|consent|contacted/i.test(cl)) add("Contact Consent", el.checked ? "Agreed — " + cl : "Not agreed");
          else add(cl, el.checked ? "Yes" : "No");
        }
        return;
      }
      var val;
      if (el.tagName === "SELECT") {
        if (el.multiple) {
          val = $$("option", el).filter(function (o) { return o.selected && o.value !== ""; }).map(function (o) { return o.text.trim(); }).join(", ");
        } else {
          var o = el.options[el.selectedIndex];
          val = (o && o.value !== "") ? (o.text.trim() || o.value) : "";
        }
      } else {
        val = (el.value || "").trim();
      }
      if (type === "date" && val) val = fmtDate(val);
      var label = labelOf(el, form);
      if (type === "hidden" && !val) return;
      add(label, val === "" ? "Not provided" : val);
    });
    return pairs;
  }

  function normSubject(s) {
    s = String(s).replace(/\s*[-|]\s*Wander Venture\s*$/i, "").trim();
    if (!/^new\b/i.test(s)) s = "New " + s;
    return s + " | " + CONFIG.brand;
  }
  function subjectFor(form) {
    var s = form.getAttribute("data-wv-subject");
    if (!s) s = PAGE_SUBJECTS[pageKey()];
    if (!s) { var h = $('input[name="_subject"]', form); if (h) s = h.value; }
    if (!s) s = "New " + clean((document.title || "Website").split("|")[0]) + " Enquiry";
    return normSubject(s);
  }

  /* ------------------------------------------------------------- validation */
  function validate(form) {
    var errors = [];
    // phone numbers
    $$('input[type="tel"]', form).forEach(function (el) {
      if (el.disabled || isHidden(el) || !el.value.trim()) return;
      var d = el.value.replace(/\D/g, "");
      if (d.length < 7 || d.length > 15) errors.push({ el: el, msg: "Please enter a valid mobile / WhatsApp number." });
    });
    // e-mail sanity (native check already ran)
    // date pairs
    var dates = $$('input[type="date"]', form).filter(function (d) { return !d.disabled && !isHidden(d) && d.value; });
    var start = null, end = null;
    dates.forEach(function (d) {
      var l = labelOf(d, form).toLowerCase();
      if (!end && /return|check-?out|end date|to date/.test(l)) end = d;
      else if (!start && /check-?in|depart|start|travel date|from date|journey/.test(l)) start = d;
    });
    if (start && end && end.value < start.value) {
      errors.push({ el: end, msg: "The return / check-out date cannot be before the departure / check-in date." });
    }
    // links in free text
    $$("textarea", form).forEach(function (t) {
      var n = (t.value.match(/https?:\/\/|www\./gi) || []).length;
      if (n > CONFIG.maxLinks) errors.push({ el: t, msg: "Please remove web links from your message." });
    });
    // custom hooks (new forms register their own checks)
    if (typeof form.__wvValidate === "function") {
      var extra = form.__wvValidate();
      if (extra && extra.length) errors = errors.concat(extra);
    }
    return errors;
  }

  /* ----------------------------------------------------------------- UI bits */
  function ensureHoneypot(form) {
    if ($('input[name="_honey"]', form)) return;
    var h = document.createElement("input");
    h.type = "text"; h.name = "_honey"; h.tabIndex = -1; h.autocomplete = "off";
    h.setAttribute("aria-hidden", "true");
    h.className = "wv-honey";
    h.style.cssText = "position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0;pointer-events:none";
    form.appendChild(h);
  }
  function waLink(subject, pairs) {
    var lines = ["Hi Wander Venture, I tried to send this enquiry from the website:", subject.replace(/ \| .*/, "")];
    pairs.slice(0, 14).forEach(function (p) { if (p[1] && p[1] !== "Not provided") lines.push(p[0] + ": " + p[1]); });
    var txt = lines.join("\n").slice(0, 900);
    return "https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(txt);
  }
  function alertBox(form) {
    var a = $(".wv-form-alert", form);
    if (!a) {
      a = document.createElement("div");
      a.className = "wv-form-alert";
      a.setAttribute("role", "alert");
      a.tabIndex = -1;
      form.insertBefore(a, form.firstChild);
    }
    return a;
  }
  function clearAlert(form) {
    var a = $(".wv-form-alert", form);
    if (a && a.parentNode) a.parentNode.removeChild(a);
  }
  function showAlert(form, html, focus) {
    var a = alertBox(form);
    a.innerHTML = html;
    if (focus !== false) { try { a.scrollIntoView({ block: "center", behavior: "smooth" }); a.focus({ preventScroll: true }); } catch (e) {} }
  }
  function submitButtons(form) {
    return $$('button[type="submit"], input[type="submit"], button:not([type])', form).filter(function (b) {
      return !b.hasAttribute("data-wv-ignore") && !b.closest(".wv-form-alert");
    });
  }
  function setBusy(form, busy) {
    form.__wvBusy = busy;
    form.setAttribute("aria-busy", busy ? "true" : "false");
    submitButtons(form).forEach(function (b) {
      if (busy) {
        b.__wvLabel = b.tagName === "INPUT" ? b.value : b.innerHTML;
        b.disabled = true;
        b.classList.add("wv-is-sending");
        if (b.tagName === "INPUT") b.value = "Sending…";
        else b.innerHTML = '<span class="wv-spinner" aria-hidden="true"></span><span>Sending…</span>';
      } else {
        b.disabled = false;
        b.classList.remove("wv-is-sending");
        if (b.__wvLabel != null) { if (b.tagName === "INPUT") b.value = b.__wvLabel; else b.innerHTML = b.__wvLabel; }
      }
    });
  }

  function thanksPanel(form) {
    var inModal = !!form.closest(".wv-modal");
    var p = document.createElement("div");
    p.className = "wv-thanks";
    p.setAttribute("role", "status");
    p.setAttribute("aria-live", "polite");
    p.tabIndex = -1;
    p.innerHTML =
      '<div class="wv-thanks-mark" aria-hidden="true"><svg viewBox="0 0 52 52" width="64" height="64"><circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M15 27l8 8 15-17" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
      '<h3>Thank You for Choosing Wander Venture!</h3>' +
      '<p class="wv-thanks-lead">Your enquiry has been successfully submitted.</p>' +
      '<p>Our customer service team will contact you shortly to understand your requirements and assist you with the best available travel options.</p>' +
      '<p>We look forward to making your journey memorable.</p>' +
      '<p class="wv-thanks-sign"><strong>Team Wander Venture</strong><em>Drop the stress, we plan the rest.</em></p>' +
      '<div class="wv-thanks-actions">' +
        '<a class="wv-btn wv-btn-primary" href="index.html#packages"><i class="fas fa-compass" aria-hidden="true"></i> Continue Exploring</a>' +
        '<button type="button" class="wv-btn wv-btn-ghost" data-wv-another><i class="fas fa-plus" aria-hidden="true"></i> Submit Another Enquiry</button>' +
        '<a class="wv-btn wv-btn-wa" href="https://wa.me/' + CONFIG.whatsapp + '?text=' + encodeURIComponent("Hi Wander Venture, I just submitted an enquiry on your website.") + '" target="_blank" rel="noopener"><i class="fab fa-whatsapp" aria-hidden="true"></i> WhatsApp Us</a>' +
        (inModal ? '<button type="button" class="wv-btn wv-btn-link" data-wv-close>Close</button>' : '') +
      '</div>';
    return p;
  }

  function showThanks(form) {
    clearAlert(form);
    var panel = thanksPanel(form);
    form.setAttribute("hidden", "");
    form.__wvThanks = panel;
    form.parentNode.insertBefore(panel, form.nextSibling);
    var another = $("[data-wv-another]", panel);
    if (another) another.addEventListener("click", function () {
      try { form.reset(); } catch (e) {}
      if (typeof form.__wvAfterReset === "function") form.__wvAfterReset();
      if (panel.parentNode) panel.parentNode.removeChild(panel);
      form.__wvThanks = null;
      form.removeAttribute("hidden");
      var f = $("input:not([type=hidden]):not([name=_honey]), select, textarea", form);
      if (f) { try { f.focus(); } catch (e) {} }
      form.scrollIntoView && form.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    try { panel.scrollIntoView({ block: "center", behavior: "smooth" }); panel.focus({ preventScroll: true }); } catch (e) {}
  }

  /* --------------------------------------------------------------- sending */
  function buildPayload(form, opts) {
    var pairs = collect(form);
    var payload = {};
    var subject = (opts && opts.subject) ? normSubject(opts.subject) : subjectFor(form);
    var extra = (opts && opts.extra) || {};
    var order = [];
    pairs.forEach(function (p) { payload[p[0]] = p[1]; order.push(p[0]); });
    Object.keys(extra).forEach(function (k) { if (extra[k] !== "" && extra[k] != null) { payload[k] = extra[k]; pairs.push([k, extra[k]]); } });
    payload["Source Page"] = (document.title || "").split("|")[0].trim() + " — " + location.href.split("#")[0];
    payload["Submitted On"] = istNow();
    payload["_subject"] = subject;
    payload["_template"] = "table";
    payload["_captcha"] = "false";
    var em = pairs.filter(function (p) { return /e-?mail/i.test(p[0]) && /@/.test(p[1]); })[0];
    if (em) payload["_replyto"] = em[1];
    var hp = $('input[name="_honey"]', form);
    payload["_honey"] = hp ? hp.value : "";
    return { payload: payload, pairs: pairs, subject: subject };
  }

  function post(payload) {
    var ctl = ("AbortController" in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, CONFIG.timeoutMs);
    return fetch(CONFIG.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload),
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) {
      clearTimeout(timer);
      return res.json().catch(function () { return {}; }).then(function (data) { return { res: res, data: data }; });
    }, function (err) { clearTimeout(timer); throw err; });
  }

  function failHtml(form, pairs, subject, reason) {
    return '<strong>We could not send your enquiry just now.</strong> ' + esc(reason) +
      ' Your details are still filled in below — please tap <em>Try Again</em>, or send the same enquiry on WhatsApp.' +
      '<div class="wv-alert-actions"><button type="button" class="wv-btn wv-btn-primary" data-wv-retry>Try Again</button>' +
      '<a class="wv-btn wv-btn-wa" href="' + waLink(subject, pairs) + '" target="_blank" rel="noopener"><i class="fab fa-whatsapp" aria-hidden="true"></i> Send on WhatsApp</a></div>';
  }

  /* Main entry point. Returns a Promise<boolean> (true = delivered). */
  function send(form, opts) {
    opts = opts || {};
    if (form.__wvBusy) return Promise.resolve(false);           // double-click guard only

    ensureHoneypot(form);
    clearAlert(form);

    var errs = validate(form);
    if (errs.length) {
      errs[0].el.classList && errs[0].el.classList.add("is-invalid");
      showAlert(form, "<strong>Please check your details.</strong> " + esc(errs[0].msg), false);
      try { errs[0].el.focus(); } catch (e) {}
      return Promise.resolve(false);
    }
    if (Date.now() - loadedAt < CONFIG.minFillMs) {
      showAlert(form, "<strong>Please try again.</strong> That was a little too quick — tap submit once more.", false);
      return Promise.resolve(false);
    }

    var built = buildPayload(form, opts);
    setBusy(form, true);

    return post(built.payload).then(function (r) {
      var ok = r.res && r.res.ok && (r.data.success === true || r.data.success === "true");
      if (!ok) {
        if (window.console) console.warn("[WV forms] submission not accepted:", r.res && r.res.status, r.data);
        throw { reason: "The email service did not accept the submission.", data: r.data };
      }
      setBusy(form, false);
      if (typeof opts.onSuccess === "function") opts.onSuccess(built);
      else showThanks(form);
      form.dispatchEvent(new CustomEvent("wv:submitted", { bubbles: true, detail: { subject: built.subject, payload: built.payload } }));
      return true;
    }).catch(function (err) {
      setBusy(form, false);
      var reason = (err && err.reason) ||
        ((navigator.onLine === false) ? "You appear to be offline." :
         (err && err.name === "AbortError") ? "The request took too long." : "There was a network problem.");
      if (window.console && !(err && err.reason)) console.warn("[WV forms] network error:", err);
      if (typeof opts.onError === "function") opts.onError(err, built);
      else showAlert(form, failHtml(form, built.pairs, built.subject, reason));
      form.dispatchEvent(new CustomEvent("wv:failed", { bubbles: true, detail: { subject: built.subject } }));
      return false;
    });
  }

  function manages(form) {
    return !!form && form.tagName === "FORM" &&
      !form.hasAttribute("data-wv-skip") && !form.hasAttribute("data-wv-managed") &&
      !/^(travelRequestForm|eventRequestForm|ticketForm)$/.test(form.id || "");
  }

  /* Delegated listeners so forms added later (modals, widgets) work too. */
  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (!manages(form)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    send(form);
  }, true);

  document.addEventListener("input", function (e) {
    if (e.target && e.target.classList) e.target.classList.remove("is-invalid");
  });

  document.addEventListener("click", function (e) {
    var wa = e.target.closest && e.target.closest("[data-wv-whatsapp]");
    if (wa) {
      var wf = wa.closest("form");
      if (wf) {
        e.preventDefault();
        var pairs = collect(wf);
        window.open(waLink("Website enquiry", pairs), "_blank", "noopener");
      }
      return;
    }
    var retry = e.target.closest && e.target.closest("[data-wv-retry]");
    if (retry) {
      var f = retry.closest("form");
      if (f) { if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); }
    }
  });

  /* Light date defaults: no past travel dates on legacy forms. */
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function prepareForms() {
    $$("form").forEach(function (f) {
      if (!manages(f) && !f.hasAttribute("data-wv-managed")) return;
      ensureHoneypot(f);
      $$('input[type="date"]', f).forEach(function (d) {
        var l = (d.id + " " + d.name + " " + labelOf(d, f)).toLowerCase();
        if (!d.min && !/dob|birth|bday/.test(l)) d.min = today();
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", prepareForms);
  else prepareForms();

  window.WVForms = {
    config: CONFIG,
    manages: manages,
    send: send,
    collect: collect,
    subjectFor: subjectFor,
    today: today
  };
})();
