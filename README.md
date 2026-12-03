# IMAC-Backend

ES6 Module (`"type": "module"`) Node.js + Express 5 + MongoDB (Mongoose) backend serving both:
- **IMAC** (`../IMAC`): Public healthcare & home-nursing website
- **IMAC-CMS** (`../IMAC-CMS`): Admin, Editorial Blog CMS, Leads CRM, Automations & Settings console

## Architecture (Layered ES6)

```
IMAC-Backend/
├── index.js                      # Express app, middleware pipeline, route mounting
├── db/
│   ├── db.js                     # MongoDB Mongoose connection
│   ├── seedData.js               # Reusable IMAC & IMAC-CMS seed dataset
│   └── seed.js                   # CLI seed script (npm run seed / npm run seed:reset)
├── models/                       # Mongoose schemas & data models
│   ├── lead.js                   # Callback/enquiry leads + activity timeline
│   ├── blogPost.js               # Blog posts (CMS markdown + SEO + rich IMAC sections)
│   ├── service.js                # Home healthcare services & packages
│   ├── area.js                   # Mumbai, Thane, Andheri, Navi Mumbai, Panvel coverage
│   ├── page.js                   # Dynamic CMS pages & sections
│   ├── testimonial.js            # Family reviews
│   ├── mediaAsset.js             # Uploaded/managed media library
│   ├── emailTemplate.js          # Reusable CRM email templates
│   ├── automationConfig.js       # Auto email, WhatsApp, team alert & follow-up rules
│   ├── siteSettings.js           # Business details, navigation, plans & FAQs
│   └── activityLog.js            # Global outreach & CMS audit feed
├── services/                     # Business logic & DB orchestration (no req/res)
│   ├── authService.js
│   ├── activityLogService.js
│   ├── automationService.js
│   ├── blogService.js
│   ├── cmsContentService.js
│   ├── dashboardService.js
│   └── leadService.js
├── controller/                   # HTTP request/response handling & validation
│   ├── authController.js
│   ├── automationController.js
│   ├── blogController.js
│   ├── cmsContentController.js
│   ├── dashboardController.js
│   └── leadController.js
├── middlewares/                  # Auth, RBAC, file uploads & global error handling
│   ├── authMiddleware.js
│   ├── globalErrorHandler.js
│   └── uploadMiddleware.js
├── routes/                       # Express routers
│   ├── publicRoutes.js           # /api/public/*
│   ├── authRoutes.js             # /api/auth/*
│   ├── dashboardRoutes.js        # /api/dashboard/*
│   ├── leadRoutes.js             # /api/leads/*
│   ├── blogRoutes.js             # /api/blogs/*
│   ├── cmsRoutes.js              # /api/cms/*
│   └── automationRoutes.js       # /api/automations/*
└── utils/                        # Reusable infrastructure utilities
    ├── apiError.js
    ├── cloudinary.js
    ├── emailSender.js
    ├── logger.js
    ├── templateHelper.js
    └── whatsappSender.js
```

## Setup & Database Seeding

1. Configure `.env` (already scaffolded from `.env.example`) with your MongoDB URI (`MONGODB_URI`), JWT secrets, and optional SMTP / Cloudinary / WhatsApp credentials.
2. Seed the database:
   ```bash
   npm run seed
   # or reset and re-seed:
   npm run seed:reset
   ```
3. Start the server:
   ```bash
   npm run dev
   ```

Single hardcoded admin account configured in `.env` (no sign-up, no user DB model):
- `ADMIN_EMAIL` (default `kshitij@imacathome.co.in`)
- `ADMIN_PASSWORD` (default `imac@2026`, or `ADMIN_PASSWORD_HASH` for bcrypt hash)

## Key API Endpoints

- **Public (`IMAC` website)**:
  - `GET /api/public/site-data` — Full site bootstrap (settings, navigation, published services, areas, pages, testimonials, latest posts)
  - `GET /api/public/services`, `GET /api/public/services/:slug`
  - `GET /api/public/areas`, `GET /api/public/areas/:slug`
  - `GET /api/public/pages?slug=/`
  - `GET /api/public/blogs`, `GET /api/public/blogs/:slug`
  - `POST /api/public/leads` — Callback/booking form capture (triggers enabled email/WhatsApp/team alert automations)
- **Admin Console (`IMAC-CMS`)**:
  - `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`
  - `GET /api/dashboard/summary`
  - `GET/POST /api/leads`, `GET/PATCH/DELETE /api/leads/:id`, `GET /api/leads/export?format=csv|xlsx`, `PATCH /api/leads/bulk/status`, `PATCH /api/leads/bulk/assign`, `POST /api/leads/:id/email`, `POST /api/leads/:id/whatsapp`, `POST /api/leads/bulk/email`
  - `GET/POST /api/blogs`, `GET/PATCH/DELETE /api/blogs/:id`
  - `GET/POST/PATCH/DELETE /api/cms/{services,areas,pages,testimonials,templates}`
  - `GET /api/cms/media`, `POST /api/cms/media/upload`, `PATCH/DELETE /api/cms/media/:id`
  - `GET/PUT /api/cms/settings`, `GET /api/cms/logs`, `POST /api/cms/reset-seed`
  - `GET/PUT /api/automations`, `POST /api/automations/test-lead`, `POST /api/automations/run-followups`
