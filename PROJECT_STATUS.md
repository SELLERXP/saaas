# WASSAL DZ implementation status

| Module | Status | Evidence or remaining scope |
|---|---|---|
| Tenant accounts, driver membership, sessions | Tested locally | API tests cover cross-company isolation and subscription suspension |
| Public website | In progress | French, Arabic RTL and English controls, dark mode, illustrative tour, demo form. Full pricing, integrations and legal pages pending |
| Owner console | In progress | Company creation, plan prices, quotas, trial and expiry settings, manual invoices, payment confirmation and ticket replies. No payment gateway or configurable grace period. |
| Company workflow | Tested locally | Browser registration, driver creation, parcel, assignment, filters and eight-second refresh. Excel and CSV preview, mapping and import tested. Commune and availability dispatch plus distance-based stop ordering implemented. Zone polygons and travel-time estimates pending |
| Recipient | Tested locally | Manual pin and consent, hashed one-use 48-hour token. Photon address search added. Device GPS and media uploads pending |
| Driver web | Tested locally | Login, start, delivery and COD. Failed delivery branch implemented. No proof photos |
| Flutter | In progress | Dart source formatted. Native packaging, runtime tests, offline sync, push and Arabic UI pending |
| API | In progress | Nest middleware, PostgreSQL-compatible schema, PGlite tested. Scoped import keys tested. Webhooks, SSE and OpenAPI pending |
| COD | In progress | Driver collection confirmation. Company settlement confirmation implemented. Accounting reconciliation pending |
| Notifications | Planned | Manual WhatsApp share only. Automated SMS, WhatsApp and Firebase require implementation and provider credentials |
| Advanced modules | Planned | See ROADMAP.md and sections 26–46 of PROPMT.txt |

Local tests cover a single simulated workflow and negative cases. No production or real-customer pilot approval.
