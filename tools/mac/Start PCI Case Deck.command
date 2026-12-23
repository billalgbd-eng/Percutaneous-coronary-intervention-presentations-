#!/bin/bash
# PCI Case Deck launcher for macOS. Opens the app in its own Chrome (or Edge) window, offline:
#   - a separate browser profile used only by this app (no sign-in, no sync, no extensions)
#   - every internet name lookup is blocked in that window
# The page itself also forbids all network connections (Content-Security-Policy).
DIR="$(cd "$(dirname "$0")" && pwd)"
APP="$DIR/PCI-Case-Deck.html"
if [ ! -f "$APP" ]; then
  echo "PCI-Case-Deck.html must be in the same folder as this launcher."
  read -r -p "Press Return to close." _
  exit 1
fi
# file:// address with every unsafe character percent-encoded (spaces, accents, #, %)
url="file://"
LC_ALL=C
for ((i = 0; i < ${#APP}; i++)); do
  c="${APP:i:1}"
  case "$c" in
    [A-Za-z0-9/._~-]) url+="$c" ;;
    *) url+=$(printf '%%%02X' "'$c") ;;
  esac
done
BROWSER=""
for b in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
         "$HOME/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
         "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \
         "$HOME/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"; do
  if [ -x "$b" ]; then BROWSER="$b"; break; fi
done
if [ -z "$BROWSER" ]; then
  echo "Google Chrome or Microsoft Edge was not found. Install one (both free), then run this again."
  echo "Opening the app in your default browser for now (Safari is not supported)."
  open "$APP"
  exit 0
fi
PROFILE="$HOME/Library/Application Support/PCICaseDeck/Profile"
mkdir -p "$PROFILE"
"$BROWSER" --app="$url" --user-data-dir="$PROFILE" --no-first-run --no-default-browser-check \
  --disable-extensions --disable-sync --disable-background-networking \
  --host-resolver-rules="MAP * ~NOTFOUND" --window-size=1400,950 >/dev/null 2>&1 &
disown
echo "PCI Case Deck is open. You can close this Terminal window."
exit 0
