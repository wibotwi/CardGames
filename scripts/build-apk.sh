#!/usr/bin/env bash
set -euo pipefail

# Build release Android APKs for CardGames apps with ARM-only ABIs by default
# (avoids bundling ~35 MB of x86/x86_64 emulator native libraries).
#
# Usage:
#   ./scripts/build-apk.sh <app|all> [--abis <csv>] [--out <dir>] [--keep-android]
#
# Examples:
#   ./scripts/build-apk.sh durak
#   ./scripts/build-apk.sh kozel --abis arm64-v8a
#   ./scripts/build-apk.sh all

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

ABIS="${ANDROID_ABIS:-armeabi-v7a,arm64-v8a}"
OUT_DIR="$REPO_ROOT/dist"
KEEP_ANDROID=false
TARGET=""

usage() {
  cat <<'EOF'
Usage:
  ./scripts/build-apk.sh <app|all> [options]

Arguments:
  <app|all>          App directory under apps/ (e.g. durak, kozel) or "all"

Options:
  --abis <csv>       Comma-separated Android ABIs (default: armeabi-v7a,arm64-v8a)
                     Can also be set via ANDROID_ABIS env var.
                     Use "arm64-v8a" for modern 64-bit phones only (~24 MB).
  --out <dir>        Output directory for built APKs (default: ./dist)
  --keep-android     Keep generated apps/<app>/android directory after build
  -h, --help         Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --abis)
      [[ $# -ge 2 ]] || { echo "Error: --abis requires a value" >&2; exit 1; }
      ABIS="$2"
      shift 2
      ;;
    --out)
      [[ $# -ge 2 ]] || { echo "Error: --out requires a value" >&2; exit 1; }
      OUT_DIR="$2"
      shift 2
      ;;
    --keep-android)
      KEEP_ANDROID=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    -*)
      echo "Error: Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
    *)
      if [[ -n "$TARGET" ]]; then
        echo "Error: Unexpected extra argument: $1" >&2
        usage >&2
        exit 1
      fi
      TARGET="$1"
      shift
      ;;
  esac
done

if [[ -z "$TARGET" ]]; then
  usage >&2
  exit 1
fi

if [[ -z "$ABIS" ]]; then
  echo "Error: --abis cannot be empty" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

CURRENT_ANDROID_DIR=""
cleanup_android() {
  if [[ "$KEEP_ANDROID" == "false" && -n "$CURRENT_ANDROID_DIR" && -d "$CURRENT_ANDROID_DIR" ]]; then
    rm -rf "$CURRENT_ANDROID_DIR"
  fi
}
trap cleanup_android EXIT

build_app() {
  local app="$1"
  local app_dir="$REPO_ROOT/apps/$app"
  local app_json="$app_dir/app.json"

  if [[ ! -f "$app_json" ]]; then
    echo "Error: App not found: $app_json" >&2
    exit 1
  fi

  local version version_code pkg
  read -r version version_code pkg < <(
    node -e '
      const cfg = require(process.argv[1]).expo;
      console.log(
        cfg.version || "0.0.0",
        (cfg.android && cfg.android.versionCode) || "1",
        (cfg.android && cfg.android.package) || "unknown"
      );
    ' "$app_json"
  )

  echo "============================================================"
  echo "Building $app v$version (versionCode $version_code, $pkg)"
  echo "ABIs: $ABIS"
  echo "============================================================"

  CURRENT_ANDROID_DIR="$app_dir/android"

  (
    cd "$app_dir"
    npx expo prebuild --platform android --clean --no-install
  )

  local gradle_props="$app_dir/android/gradle.properties"
  if [[ ! -f "$gradle_props" ]]; then
    echo "Error: Expected $gradle_props after expo prebuild" >&2
    exit 1
  fi

  # Pin reactNativeArchitectures in generated gradle.properties so Gradle
  # only compiles the requested ABIs.
  node -e '
    const fs = require("fs");
    const file = process.argv[1];
    const abis = process.argv[2];
    let text = fs.readFileSync(file, "utf8");
    const line = `reactNativeArchitectures=${abis}`;
    if (/^reactNativeArchitectures=.*$/m.test(text)) {
      text = text.replace(/^reactNativeArchitectures=.*$/m, line);
    } else {
      text += `\n${line}\n`;
    }
    fs.writeFileSync(file, text, "utf8");
  ' "$gradle_props" "$ABIS"

  (
    cd "$app_dir"
    ./android/gradlew -p android assembleRelease --no-daemon \
      "-PreactNativeArchitectures=$ABIS"
  )

  local built_apk="$app_dir/android/app/build/outputs/apk/release/app-release.apk"
  if [[ ! -f "$built_apk" ]]; then
    echo "Error: Release APK not found at $built_apk" >&2
    exit 1
  fi

  local out_apk="$OUT_DIR/${app}-v${version}.apk"
  cp "$built_apk" "$out_apk"

  local size_hr
  size_hr="$(du -h "$out_apk" | awk '{print $1}')"
  echo "Built: $out_apk ($size_hr)"

  if command -v python3 >/dev/null 2>&1; then
    python3 -c '
import sys, zipfile, collections
by_abi = collections.Counter()
with zipfile.ZipFile(sys.argv[1]) as z:
    for info in z.infolist():
        parts = info.filename.split("/")
        if len(parts) > 1 and parts[0] == "lib":
            by_abi[parts[1]] += info.compress_size
print("Included ABIs:", ", ".join(f"{k} ({v/1e6:.2f} MB)" for k, v in by_abi.most_common()))
' "$out_apk"
  fi

  if [[ "$KEEP_ANDROID" == "false" ]]; then
    rm -rf "$CURRENT_ANDROID_DIR"
  fi
  CURRENT_ANDROID_DIR=""
}

if [[ "$TARGET" == "all" ]]; then
  found=0
  for app_json in "$REPO_ROOT"/apps/*/app.json; do
    [[ -f "$app_json" ]] || continue
    app_name="$(basename "$(dirname "$app_json")")"
    build_app "$app_name"
    found=1
  done
  if [[ "$found" -eq 0 ]]; then
    echo "Error: No apps found under $REPO_ROOT/apps/" >&2
    exit 1
  fi
else
  build_app "$TARGET"
fi
