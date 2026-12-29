# WASSAL pilot

Use synthetic data until device, provider, privacy and recovery testing are complete.

## HTTPS staging

Point the domain at a Docker host with ports 80 and 443 available. Keep the following in a private .env beside compose.yaml. Replace all placeholders before startup.

```
DOMAIN=your.domain.example
DB_PASSWORD=replace_with_random_hex
OWNER_EMAIL=replace@example.org
OWNER_PASSWORD=replace_with_a_unique_long_password
AUTO_MESSAGES=off
```

Run `docker compose config -q` then `docker compose up -d --build`. Check `docker compose ps` and sign in over HTTPS. Owner credentials initialize the first owner only. Keep PostgreSQL private. Back up the database and secrets separately and test restore before upgrades. Protect logs from disclosure of link tokens and personal data. The local /demo workflow requires npm run dev.

## Optional automatic location requests

Obtain recipient permission and verify pricing and sender registration. Set AUTO_MESSAGES=enabled and MESSAGE_KEY to a stable random 64-character hex secret. Compose sets PUBLIC_ORIGIN from DOMAIN. Configure a provider and recreate the web container.

* SMS requires TWILIO_SID, TWILIO_AUTH and TWILIO_FROM.
* WhatsApp requires WA_PHONE_ID, WA_TOKEN, WA_VERSION (supported Graph version such as v23.0), WA_TEMPLATE and WA_LANGUAGE (default fr). Use an approved template with two body parameters in order, parcel reference and full link.

Select the channel in the company messaging tab. Test with a consenting test number. Provider acceptance does not establish delivery. Check provider records before renewing a link after a failed or interrupted send. There is no automatic retry.

## Driver

The Android 8+ pilot in releases is signed with a test key. Use the offline sample or enter the trusted HTTPS server origin and sign in as a driver. For distribution rebuild android-driver with a persistent private signing key kept outside Git. A signature change requires uninstalling the pilot.

Live GPS requires permission, an active delivery and foreground sharing. Positions expire after 60 seconds. Recipient estimates use approximate distance and stops, without road traffic. Check location revocation and background behavior on physical devices. There is no background tracking, push service or offline synchronization.

## Render trial

[Deploy this branch](https://render.com/deploy?repo=https://github.com/SELLERXP/saaas/tree/wassal-core). Review the free plan for both resources before confirming. Supply OWNER_EMAIL and a unique OWNER_PASSWORD of 10–128 characters in Render only. Never commit them. Open /api/v1/health on the assigned HTTPS host and confirm ready is true, then use /login for the owner. This creates an empty database. Local data does not migrate automatically. Free instances can sleep and free PostgreSQL expires after 30 days. Do not rely on this trial for production data. Deployments are manual. Use a private persistent database with tested backups before a pilot.

## Fixed Android endpoint

After verifying control of the HTTPS host, set WASSAL_ORIGIN to that origin without a trailing slash when running android-driver/build.sh with your private signing settings. This build ignores incoming pairing links, skips sample mode and opens the credentials screen. The existing public APK remains the demo build. Never distribute a build pointing to an expired or relinquished domain.

## Compose recovery check

Run `bash ops/backup.sh /private/encrypted/volume --verify` from the Compose project. It creates a PostgreSQL dump with restricted permissions and restores it into a new temporary database for validation. Keep separate off-host encrypted copies. Schedule regular checks. This script targets Compose only and does not back up Render.
