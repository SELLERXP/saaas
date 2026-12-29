#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tools=${BUILD_TOOLS:-${ANDROID_HOME:-}/build-tools/35.0.0}
platform=${PLATFORM_JAR:-${ANDROID_HOME:-}/platforms/android-35/android.jar}
out=$(mktemp -d)
mkdir -p "$out/classes" "$out/dex"
origin=${WASSAL_ORIGIN:-}
if [[ -n "$origin" ]]; then
  if [[ ! "$origin" =~ ^https://([a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$ || "$origin" == *.trycloudflare.com ]]; then
    echo "Expected a permanent HTTPS origin without path" >&2
    exit 1
  fi
fi
printf 'package dz.wassal.courier; final class Endpoint { static final String URL = "%s"; }\n' "$origin" > "$out/Endpoint.java"
if [ -n "${ECJ:-}" ]; then
 java -jar "$ECJ" -proc:none -encoding UTF-8 -1.8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$out/classes" src/Main.java "$out/Endpoint.java"
else
 javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$out/classes" src/Main.java "$out/Endpoint.java"
fi
manifest=AndroidManifest.xml
if [[ -n "$origin" ]]; then
  manifest="$out/AndroidManifest.xml"
  sed -e 's/package="dz.wassal.courier"/package="dz.wassal.courier.live"/' -e 's/label="Wassal Driver"/label="Wassal Driver DZ"/' -e '/android.intent.action.VIEW/d' AndroidManifest.xml > "$manifest"
fi
"$tools/aapt" package -f -M "$manifest" -S res -I "$platform" -F "$out/driver.apk"
"$tools/d8" --min-api 26 --lib "$platform" --output "$out/dex" "$out"/classes/dz/wassal/courier/*.class
(cd "$out/dex" && zip -q "$out/driver.apk" classes.dex)
"$tools/zipalign" -f 4 "$out/driver.apk" "$out/aligned.apk"
: "${KEYSTORE:?Set KEYSTORE to a disposable pilot keystore outside the repository}"
: "${KS_PASS:?Set KS_PASS}"
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out "$out/Wassal-Driver.apk" "$out/aligned.apk"
"$tools/apksigner" verify --verbose "$out/Wassal-Driver.apk"
"$tools/aapt" dump badging "$out/Wassal-Driver.apk" | head -8 || true
cp "$out/Wassal-Driver.apk" "${APK_OUT:-$out/result.apk}"
echo "Built $out/Wassal-Driver.apk"
