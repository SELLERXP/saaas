# Development log

- Local branch wassal-core created from SELLERXP/saaas. The public remote was left unchanged.
- Implemented the core flow described in PROJECT_STATUS.md. Validated API isolation, strict TypeScript production build and a Chromium scenario with simulated customer and driver.
- Reviewed desktop French and mobile Arabic landing screens and the mobile driver web screen. Flutter has only been parsed by the Dart formatter.
- Next release gates are listed in ROADMAP.md.

## Bulk order intake
- Added Excel and CSV mapping, preview, validation, tenant-scoped deduplication, private link export and rotating import-only API credentials.
- Added optional address and external reference fields with automatic schema upgrades at API startup. Older records remain valid.
- Tested the delivery workflow, import preview, invalid data, duplicate IDs, import key revocation and company isolation. External map requests depend on client network access.

## Role dashboards
- Added a development-only workspace chooser, isolated PGlite instance, separate demo role sessions, sample recipient flow and role routes for authenticated accounts.
- Added 7-day volume charts, reports, notifications, profiles, support replies, driver availability, commune dispatch, collections, returns and an owner billing workflow. Manual settlement and payment actions record actual user confirmation.
- Updated the Windows launcher and update path. Windows execution and the external PostgreSQL path require platform verification.
