# Electrical Quotation & Product Catalog System

A production-ready web application for an electrical engineering company, combining:
1. **Public Website** — customers browse products, build a quotation, export PDF, send to WhatsApp.
2. **Admin Dashboard** — the single company administrator manages categories and products.

Built with **HTML5, CSS3, and Vanilla JavaScript (ES6 Modules)** — no frameworks, no build step.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JS (ES6 Modules) |
| Auth & Database | Firebase Authentication, Cloud Firestore |
| Image Storage | Cloudinary |
| Hosting | Firebase Hosting |

---

## Project Status

This project is being built incrementally, phase by phase. Current phase: **Phase 0 — Bootstrap**.

- [x] Phase 0 — Project Bootstrap
- [ ] Phase 1 — Firebase Data Layer
- [ ] Phase 2 — Public Website: Product Browsing
- [ ] Phase 3 — Quotation Flow (PDF + WhatsApp)
- [ ] Phase 4 — Admin Authentication
- [ ] Phase 5 — Admin: Category Management
- [ ] Phase 6 — Admin: Product Management
- [ ] Phase 7 — Polish, Validation & Hardening
- [ ] Phase 8 — Deployment & Documentation

---

## Folder Structure

```
├── index.html / product.html / quotation.html   # Public pages
├── admin/                                        # Admin HTML pages
├── assets/                                       # Static images, icons, fonts
├── css/                                          # base -> layout -> components -> pages -> admin
├── js/
│   ├── config/        # Firebase / Cloudinary / app constants
│   ├── firebase/       # ONLY place Firebase SDK is imported
│   ├── cloudinary/     # ONLY place Cloudinary API is called
│   ├── services/       # PDF, WhatsApp, quotation math (pure business logic)
│   ├── state/          # Tiny pub-sub store (cart, filters)
│   ├── components/     # Reusable public-site UI components
│   ├── pages/           # Page controllers (glue components + services)
│   ├── admin/           # Everything admin-only (components, pages, guards)
│   ├── shared/          # Constants & JSDoc types shared by both sides
│   └── utils/           # DOM, validation, formatting, logging helpers
└── firebase/            # firestore.rules, firestore.indexes.json, firebase.json
```

---

## Local Setup

1. **Clone / open the project folder.**
2. **Firebase project:**
   - Create a project at [console.firebase.google.com](https://console.firebase.google.com).
   - Enable **Authentication** (Email/Password provider).
   - Enable **Cloud Firestore**.
   - Copy your web app config into `js/config/firebase.config.js`.
3. **Cloudinary:**
   - Create an account at [cloudinary.com](https://cloudinary.com).
   - Create an **unsigned upload preset** scoped to a `products/` folder.
   - Copy `cloudName` and `uploadPreset` into `js/config/cloudinary.config.js`.
4. **WhatsApp number:**
   - Set the company number in `js/config/app.config.js` (`whatsapp.companyNumber`), international format, digits only.
5. **Run locally** — since there's no build step, serve the folder with any static server, e.g.:
   ```bash
   npx firebase emulators:start --only hosting
   # or
   npx serve .
   ```
6. **Deploy:**
   ```bash
   firebase deploy --only hosting,firestore:rules
   ```

---

## Architecture Principles

- **Strict separation of concerns:** UI components never import Firebase or Cloudinary directly — they call functions from `js/firebase/` and `js/cloudinary/` service modules.
- **No file exceeds ~250 lines.** Anything approaching that limit is split into smaller modules (Single Responsibility Principle).
- **Security is enforced server-side.** Firestore Security Rules — not client-side checks — decide who can write data.
- **No framework, no bundler required.** Native ES6 `import`/`export` and multi-page HTML entry points keep deployment simple.
