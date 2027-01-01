# SL Sports — 작업 규칙

읽기: `README.md` (구조와 출처), `src/lib/sources/teams.ts` (팀 표).

## 절대 되돌리지 말 것

- **팀 데이터에 모델을 쓰지 않는다.** 일정·로스터·순위표·뉴스는 전부 공개 JSON 에서 온다.
  Claude 에게 웹 검색을 시켜 채우던 구조는 2026-09 에 걷어냈다 — 비용이 유일한 고정비였고,
  값은 늘 하루 낡았고, 없는 경기를 지어낸 적도 있다. 모델은 SLKeyboard 엔드포인트(`/api/transcribe`, `/api/correct`)와 브리핑 낭독 TTS(`/api/briefs/speak`, 2027-01-01 사용자 요청)에만 쓴다 —
  챗 어시스턴트는 2026-10 에 걷어냈다.
  **예외 하나 — 프리뷰·복기 불렛(2026-12-21 사용자 지시).** 맥의 Claude 구독 루프(`loop/`)가 쓰고,
  경기 고르기·점수·상대·시각은 여전히 출처 값이다. 이 예외를 다른 칸으로 넓히지 말 것.
- **크론과 DB 를 다시 넣지 않는다.** 화면을 열 때 읽는다. `vercel.ts` 에 크론이 없는 것은
  빠뜨린 게 아니다. 프리뷰·복기는 맥 launchd 가 돌리고 Blob JSON 파일에 적는다(README "프리뷰·복기").
- 맥 루프(`loop/briefs.sh`)의 `TOWER_GATE` 줄은 지우지 않는다(컨트롤 타워 규칙). 고치면 `loop/install.sh` 로 다시 깐다.

## 고칠 때

- 팀을 더하거나 빼는 일은 `src/lib/sources/teams.ts` 한 줄이어야 한다. 주소를 다른 곳에
  흩어 놓지 말 것.
- 새 출처를 붙일 때는 어댑터가 `types.ts` 의 모양을 그대로 돌려주게 한다. 화면은 어디서
  왔는지 몰라야 한다.
- 못 가져온 것(`null`)과 없는 것(`[]`)을 섞지 말 것. 화면이 둘을 다르게 적는다.
- 시각은 `src/lib/format.ts` 를 거친다. `toLocaleString` 을 직접 부르지 말 것 —
  브라우저 시간대로 새면 서버가 그린 글자와 어긋난다.

## 확인

```bash
npm run build          # 타입 검사 포함
npx next start -p 3100 # Los Angeles·London·Korea 열 팀 화면과 종(/briefs)을 눌러 볼 것
```
