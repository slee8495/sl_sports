#!/bin/bash
# SL Sports 프리뷰·복기 루프 (2026-12-21 사용자: "클로드 구독파워만 써서 … 하루에 한번 루프를 도는거지").
# launchd com.slstudio.sports-briefs 가 매일 22:00 PT 에 부른다(2027-01-01 까지는 22:45). 설치된 사본은 ~/.slstudio/sports-briefs/ 에 산다
# (레포의 loop/ 가 원본 — 고치면 loop/install.sh 로 다시 깐다).
#
# 한 차례:
#   1. 앱에 묻는다(/api/briefs/plan, 모델 없음) — 30시간 안의 경기(프리뷰)와 48시간 안에 끝난 경기(복기) 중 아직 안 쓴 것.
#   2. 없으면 모델 없이 끝.
#   3. 컨트롤 타워 게이트 → claude -p (Sonnet, prompt.md) 가 웹 검색으로 불렛을 out.json 에 쓴다.
#   4. merge.mjs 가 점수·상대·시각을 출처 값으로 붙여 앱에 올린다(POST /api/briefs).
#   5. 소리(/api/briefs/speak) — 앱 서버가 브라우니 목소리(Grok iris)로 mp3 를 만들어 둔다(2027-01-01).
#   6. 폰 푸시(apns_push.mjs) — 아이콘 숫자 = 안 읽은 수.
#
#   briefs.sh           정상 차례
#   briefs.sh --dry     계획만 보고 끝(모델·올리기·푸시 없음)
HERE="$(cd "$(dirname "$0")" && pwd)"
export PATH="/Users/stanlee/.npm-global/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
export CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0
BASE="${SPORTS_BASE:-https://slsports.vercel.app}"
WORK="$HOME/.slstudio/sports-briefs"
LOG="$WORK/briefs.log"
LOCK="$WORK/.lock"
mkdir -p "$WORK/runs"
log() { echo "$(date '+%m-%d %H:%M') $*" >> "$LOG"; }
KEY=$(python3 -c "import json,os;print(json.load(open(os.path.expanduser('~/.slstudio/sports-briefs/secrets.json')))['LOOP_KEY'])") || { log "secrets.json 없음"; exit 1; }

if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +120 2>/dev/null)" ]; then rmdir "$LOCK"; mkdir "$LOCK" || exit 0
  else log "이미 도는 중"; exit 0; fi
fi
trap 'rmdir "$LOCK" 2>/dev/null' EXIT

RUN="$WORK/runs/$(date +%Y%m%d-%H%M)"; mkdir -p "$RUN"
# 1. 계획 (모델 없음). 앱이 흔들리면 한 번 더.
plan() { curl -sf --max-time 90 -H "x-loop-key: $KEY" "$BASE/api/briefs/plan" -o "$RUN/plan.json"; }
plan || { sleep 30; plan; } || { log "계획 못 받음 ($BASE)"; exit 1; }
N=$(python3 -c "import json,sys;print(len(json.load(open(sys.argv[1]))['jobs']))" "$RUN/plan.json")
FAILED=$(python3 -c "import json,sys;print(','.join(json.load(open(sys.argv[1]))['failed']))" "$RUN/plan.json")
[ -n "$FAILED" ] && log "일정 못 읽은 팀: $FAILED"
# 시험용: 앞의 몇 개만
if [ -n "$MAX_JOBS" ]; then
  python3 - "$RUN/plan.json" "$MAX_JOBS" <<'EOF'
import json, sys
p = json.load(open(sys.argv[1])); p["jobs"] = p["jobs"][: int(sys.argv[2])]; json.dump(p, open(sys.argv[1], "w"))
EOF
  N=$(python3 -c "import json,sys;print(len(json.load(open(sys.argv[1]))['jobs']))" "$RUN/plan.json")
fi
if [ "$N" = 0 ]; then log "쓸 경기 없음 — 모델 안 부름"; rm -rf "$RUN"; exit 0; fi
log "쓸 것 ${N}개: $(python3 -c "import json,sys;print(' '.join(j['id'] for j in json.load(open(sys.argv[1]))['jobs']))" "$RUN/plan.json")"
[ "$1" = "--dry" ] && { cat "$RUN/plan.json"; exit 0; }

# Claude 로그인 토큰(2026-11-10) — 키체인 로그인이 끊겨도 루프가 돈다. 파일이 없으면 그대로.
if [ -f "$HOME/.slstudio/claude_env" ]; then . "$HOME/.slstudio/claude_env"; fi
# 컨트롤 타워 예산 게이트 — 넘기라고 하면 이번 차례는 모델을 부르지 않는다. 타워가 없거나 고장이면 그냥 진행.
TOWER_GATE="$HOME/.slstudio/tower/gate"; if [ -x "$TOWER_GATE" ] && ! "$TOWER_GATE" sports-briefs; then log "컨트롤 타워: 이번 차례 넘김"; exit 0; fi

# 3. 모델. 경기 하나에 검색 몇 번 — 길어야 수십 분. 45분 넘으면 끊는다.
log "claude 시작 ($RUN)"
(cd "$RUN" && perl -e 'alarm shift; exec @ARGV' 2700 claude -p "$(cat "$HERE/prompt.md")" \
  --model sonnet --permission-mode acceptEdits \
  --allowedTools "Read Write WebSearch WebFetch" > "$RUN/claude.txt" 2>&1)
RC=$?
log "claude 끝 rc=$RC: $(tail -2 "$RUN/claude.txt" | tr '\n' ' ' | head -c 300)"

# 4. 올리기
POSTED=$(node "$HERE/merge.mjs" "$RUN" "$BASE" "$KEY" 2>>"$LOG"); MRC=$?
if [ $MRC != 0 ]; then log "올리기 실패 rc=$MRC"; exit 1; fi
COUNT=$(printf '%s' "$POSTED" | python3 -c "import json,sys;print(len(json.load(sys.stdin)))")
log "올림 ${COUNT}/${N}"
[ "$COUNT" = 0 ] && exit 0

# 소리 — 푸시보다 먼저 만들어 둬야 알림을 눌렀을 때 바로 들린다. 실패해도 글과 푸시는 나간다.
IDS=$(printf '%s' "$POSTED" | python3 -c "import json,sys;print(json.dumps({'ids':[x['id'] for x in json.load(sys.stdin)]}))")
SPOKE=$(curl -s --max-time 300 -X POST -H "x-loop-key: $KEY" -H 'content-type: application/json' -d "$IDS" "$BASE/api/briefs/speak")
log "소리: $(printf '%s' "$SPOKE" | python3 -c "
import json,sys
try:
  r=json.load(sys.stdin)['results']; print(f\"{sum(x['ok'] for x in r)}/{len(r)}\", ' '.join(x['id']+': '+x.get('error','') for x in r if not x['ok'])[:300])
except Exception as e: print('응답 이상', str(e)[:100])
")"

# 6. 푸시 — 제목은 개수, 본문은 한 줄씩. 하나뿐이면 그 글로 바로 연다.
TITLE="SL Sports — $(printf '%s' "$POSTED" | python3 -c "
import json, sys
b = json.load(sys.stdin); p = sum(x['kind'] == 'preview' for x in b); r = sum(x['kind'] == 'recap' for x in b)
d = any(x['kind'] == 'digest' for x in b)
print(' · '.join(s for s in (f'프리뷰 {p}' if p else '', f'복기 {r}' if r else '', '리그 요약' if d else '') if s))
")"
BODY_PATH=$(printf '%s' "$POSTED" | python3 -c "
import json, sys, urllib.parse
b = json.load(sys.stdin); print('/briefs/' + urllib.parse.quote(b[0]['id']) if len(b) == 1 else '/briefs')
")
BODY=$(printf '%s' "$POSTED" | python3 -c "
import json, sys
b = json.load(sys.stdin)
# 리그 요약은 맨 아래 한 줄로(우리 팀 글이 먼저).
b = [x for x in b if x['kind'] != 'digest'] + [x for x in b if x['kind'] == 'digest']
icon = {'preview': '📋 ', 'recap': '🏁 ', 'digest': '🗞 '}
print('\n'.join(icon.get(x['kind'], '') + x['headline'] for x in b[:6]) + (f'\n외 {len(b) - 6}개' if len(b) > 6 else ''))
")
node "$HERE/apns_push.mjs" "$BASE" "$KEY" "$TITLE" "$BODY" "$BODY_PATH" >> "$LOG" 2>&1 || log "푸시 못 보냄(앱 토큰 없음?)"
# 오래된 차례 폴더는 2주만 둔다.
find "$WORK/runs" -mindepth 1 -maxdepth 1 -type d -mtime +14 -exec rm -rf {} + 2>/dev/null
exit 0
