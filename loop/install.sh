#!/bin/bash
# 루프를 맥에 깐다(다시 깔아도 된다). 레포의 loop/ 를 ~/.slstudio/sports-briefs/ 로 복사하고
# launchd com.slstudio.sports-briefs 를 매일 22:00 PT 에 건다(2027-01-01 사용자: "22:45 가 아니라 22시에").
#
# 22:45 인 이유(2026-12-21): SL Capital 차례는 평일 05:50~21:00(U7 서당 21:00 이 마지막), 그림(mflux)은
# 새벽 02:00 워드플로우·06:00 스토리플로우, Valoren 개발은 22~04시 정각. 21시 이후·자정 전이 비어 있고,
# 그 시각이면 LA 저녁 경기가 거의 다 끝나 복기도 같은 날 나간다. 겹치면 게이트가 알아서 넘긴다.
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
DST="$HOME/.slstudio/sports-briefs"
mkdir -p "$DST"
cp "$SRC/briefs.sh" "$SRC/prompt.md" "$SRC/merge.mjs" "$SRC/apns_push.mjs" "$DST/"
chmod +x "$DST/briefs.sh"
[ -f "$DST/secrets.json" ] || { echo "~/.slstudio/sports-briefs/secrets.json 이 없다 (APP_KEY, LOOP_KEY)"; exit 1; }

PLIST="$HOME/Library/LaunchAgents/com.slstudio.sports-briefs.plist"
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.slstudio.sports-briefs</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$DST/briefs.sh</string></array>
  <key>StartCalendarInterval</key>
  <dict><key>Hour</key><integer>22</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$DST/launchd.log</string>
  <key>StandardErrorPath</key><string>$DST/launchd.log</string>
</dict>
</plist>
EOF
launchctl bootout "gui/$(id -u)/com.slstudio.sports-briefs" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "installed → $DST, launchd com.slstudio.sports-briefs 22:00"
