# Development log

- Local branch wassal-core created from SELLERXP/saaas. The public remote was left unchanged.
- Implemented the core flow described in PROJECT_STATUS.md. Validated API isolation, strict TypeScript production build and a Chromium scenario with simulated customer and driver.
- Reviewed desktop French and mobile Arabic landing screens and the mobile driver web screen. Flutter has only been parsed by the Dart formatter.
- Next release gates are listed in ROADMAP.md.

## Bulk order intake
- Added Excel and CSV mapping, preview, validation, tenant-scoped deduplication, private link export and rotating import-only API credentials.
- Added optional address and external reference fields with automatic schema upgrades at API startup. Older records remain valid.
- Tested the delivery workflow, import preview, invalid data, duplicate IDs, import key revocation and company isolation. External map requests depend on client network access.
