# Wander Venture website

Static HTML/CSS/JS site (GitHub Pages, custom domain `www.wanderventure.in`). No build step.

- Company: Wander Venture — *Drop the stress, we plan the rest.*
- Official email (all enquiries are delivered here): info.wanderventure@gmail.com
- Phone / WhatsApp: +91 7007051245

## Enquiry flow
Customer fills form -> submits -> full details e-mailed (FormSubmit) -> Thank You screen.
Implemented once in `wv-forms.js` and used by every public form.

## Key files
| File | Purpose |
|---|---|
| `index.html`, `*.html` | Pages (existing structure and URLs unchanged) |
| `wv-forms.js` | Universal enquiry submission, validation, spam protection, Thank You / error UI |
| `wv-modal.js` | Same-page enquiry popup (bottom sheet on phones) |
| `wv-home.js` / `wv-home.css` | Bus-Flight-Train widget, trending trips, deals, departures, events, stories |
| `wv-hotel.js` | Advanced hotel enquiry form behaviour |
| `wv-season.js` / `wv-season.css` | Winter / Christmas / New Year overlay (auto-expires 5 Jan 2027, IST) |
| `wv-content.js` | Content defaults + optional live content from the admin (Firestore) |
| `wv-data.js` | Local city / airport / station autocomplete data |
| `admin-content.html`, `wv-content-editor.js` | Website Content Manager (Firebase sign-in) |
| `firestore.rules.PROPOSED` | Rules to add for the content manager (not applied automatically) |
| `service-worker.js`, `manifest.json`, `offline.html` | PWA |

The corporate portal (`corporate-login.html`) and the legacy admin (`wv-admin-700702001962.html`) are unchanged.
See the delivery guides for setup, deployment and testing details.
