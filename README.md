# SL Sports

내가 응원하는 열 팀을 한 화면에. 첫 화면에서 **Los Angeles**·**London**·**Korea** 중 하나를 고르면 그 도시의
팀 로고가 꽂힌 **서가**가 나오고, 표지를 고르면 그 팀의 다음 경기·일정·로스터·순위표·부상자·
뉴스가 나온다.

골수팬용이다. 입문자에게 종목을 설명하지 않는다 — 다음 홈경기가 언제인지, 누가 다쳤는지,
지금 몇 위인지를 **빨리** 보여 주는 것이 전부다.

**Los Angeles**

| 팀 | 리그 | 출처 |
| --- | --- | --- |
| Los Angeles Rams | NFL | ESPN |
| Los Angeles Chargers | NFL | ESPN |
| Los Angeles Angels | MLB | ESPN |
| Los Angeles Dodgers | MLB | ESPN |
| LA Clippers | NBA | ESPN |
| Anaheim Ducks | NHL | ESPN |
| Los Angeles FC | MLS | ESPN |

**London**·**Korea** 중 하나를 고르면 그 도시의
팀 로고가 꽂힌 **서가**가 나오고, 표지를 고르면 그 팀의 다음 경기·일정·로스터·순위표·부상자·
뉴스가 나온다.

골수팬용이다. 입문자에게 종목을 설명하지 않는다 — 다음 홈경기가 언제인지, 누가 다쳤는지,
지금 몇 위인지를 **빨리** 보여 주는 것이 전부다.

**Los Angeles**

| 팀 | 리그 | 출처 |
| --- | --- | --- |
| Los Angeles Rams | NFL | ESPN |
| Los Angeles Chargers | NFL | ESPN |
| Los Angeles Angels | MLB | ESPN |
| Los Angeles Dodgers | MLB | ESPN |
| LA Clippers | NBA | ESPN |
| Anaheim Ducks | NHL | ESPN |
| Los Angeles FC | MLS | ESPN |

**Colleges**

| 팀 | 리그 | 출처 |
| --- | --- | --- |
| Harvard Crimson | Ivy League 풋볼 (FCS) | ESPN |
| UC San Diego Tritons | Big West 야구 | ESPN |
| UC Irvine Anteaters | Big West 야구 | ESPN |
| Harvard Crimson | Ivy League 야구 | ESPN |
| UC San Diego Tritons | Big West 농구 | ESPN |
| UC Irvine Anteaters | Big West 농구 | ESPN |
| Harvard Crimson | Ivy League 농구 | ESPN |

**London**

| 팀 | 리그 | 출처 |
| --- | --- | --- |
| Tottenham Hotspur | Premier League | ESPN |

**Korea**

| 팀 | 리그 | 출처 |
| --- | --- | --- |
| LG Twins | KBO | 네이버 스포츠 |
| Suwon Samsung Bluewings | K League 2 | 네이버 스포츠 |

**배포:** Vercel — `master` 에 push 하면 production 으로 나간다(2026-10-04 까지는 production
브랜치가 없는 `main` 으로 잡혀 있어서 push 가 Preview 로만 갔다). 태평양 시간으로 그린다(팀도
나도 남부 캘리포니아에 있다).

---

## 어디서 가져오나

**모델을 안 태운다.** 공개 JSON 을 그냥 읽는다 — 비용이 0 이고, 지어낼 자리가 없다.

- **ESPN** `site.api.espn.com` — 키 없음. 일정·로스터·코치·순위표·뉴스·부상자·라이브 스코어.
- **네이버 스포츠** `api-gw.sports.naver.com` — 키 없음. ESPN 에 없는 KBO·K리그. 일정·순위표·
  뉴스·라이브 스코어·KBO 포스트시즌 시리즈 전적. 로스터는 없다(선수 주소가 리그 전체 기록표다).
- **오렌지 루터란 / 학교** `oluathletics.org` — 고등학교는 ESPN 에 아예 없다(검색해도 0건).
  학교가 스스로 내보내는 **캘린더 피드(.ics)** 와 **RSS** 를 읽는다. 상대·홈/원정·결과·구장·
  중계 링크까지 거기 다 있다. 내보내라고 만든 문이라 잘 안 부러진다.
- **오렌지 루터란 / MaxPreps** — 학교 피드에 없는 것들: 전적(3-1), 트리니티 리그 순위표,
  로스터 78명, 그리고 주·섹션·전국 랭킹. 페이지에 심긴 JSON(`__NEXT_DATA__`)을 읽는다.
  **여기만 공개용 문이 아니라서** 모양이 어긋나면 그냥 없다고 말하게 해 뒀다 — 특히 로스터는
  이름표 없는 배열이라, 줄마다 "전체 이름 == 이름+성" 을 확인하고 하나라도 틀리면 탭을 접는다.

### 예전 구조 (2026-09 에 걷어냄)

매일 크론이 돌면서 Claude 에게 팀마다 웹 검색을 시키고, 그 결과를 Postgres 에 적어 두고,
화면은 그 표를 읽었다. 그게 이 앱의 유일한 고정 비용이었고(8월에 그래서 크론을 껐다),
데이터는 늘 하루쯤 낡아 있었으며, 가끔 모델이 없는 경기를 지어냈다.

지금은 **화면을 열 때 그 자리에서 읽는다.** 크론도 DB 도 없다. 되살릴 것도 없다.

### 프리뷰·복기 (2026-12-21) — 유일하게 모델이 쓰는 글

사용자: "클로드 구독파워만 써서 … 하루에 한번 루프를 도는거지. 경기가 있는걸 파악하고 그 경기에 대한
프리뷰와 복기를 각각." 예전 구조와 다른 점:

- **API 비용이 아니라 맥의 Claude 구독**(`claude -p`)이다. 맥의 launchd `com.slstudio.sports-briefs` 가
  매일 22:00 PT 에 `loop/briefs.sh` 를 돌린다(설치는 `loop/install.sh`, 사본은 `~/.slstudio/sports-briefs/`).
  Vercel 크론이 아니다 — 컨트롤 타워 게이트(`sports-briefs`)를 거친다.
- **경기를 고르는 건 모델이 아니다.** 루프가 앱에 묻는다(`/api/briefs/plan`) — 30시간 안의 경기는 프리뷰,
  48시간 안에 끝난 경기는 복기, 이미 쓴 건 뺀다. 없는 날은 모델을 안 부른다.
- **점수·상대·시각도 모델이 아니다.** 출처 값을 `loop/merge.mjs` 가 붙인다. 모델은 제목 한 줄·불렛·출처 링크만 쓴다.
- 화면의 다른 칸(일정·순위표·로스터…)은 지금도 모델을 안 탄다.
- 글은 **Vercel Blob**(비공개 스토어 `sl-sports-briefs`)의 JSON 파일에 산다 — `briefs/items.json`(30일),
  `briefs/read.json`(읽음), `push/tokens.json`(폰 APNs 토큰). DB 가 아니다.
- **리그 요약**(2026-12-31): 하루 한 편, 시즌 중인 리그마다 불렛 + 끝난 경기 스코어(ESPN). 22시 뒤에 끝난
  경기는 다음 날 요약에 날짜를 붙여 실린다.
- **소리**(2027-01-01): 올린 직후 앱 서버가 글마다 mp3 를 한 번 만든다(`/api/briefs/speak`, AI Gateway
  `spacexai/grok-tts` 의 "iris" — 브라우니·Storyflow·Wordflow 와 같은 목소리). Blob `audio/<id>.mp3`.
  글 화면에 Listen, 종 화면에 "Listen to all"(안 읽은 글을 한 파일로). 이건 API 비용이다(글 하나에 몇 센트).
- 다 올리면 폰 푸시(맥에서 APNs 직접, SL 팀 공용 키) — 아이콘 숫자는 안 읽은 수.
- 첫 화면 맨 아래와 종 화면에 최근 **30일치만** 보인다. 더 지난 글과 그 대화는 다음에 쓸 때 지운다.
- 글 아래 **채팅창**은 SL Claude 와 같은 길이다 — `/api/briefs/chat` → 컨트롤 타워 `/api/remote`(order_add·order_send,
  `TOWER_APP_KEY`) → 맥 `claude_general` 세션(구독) → 답을 Blob `chats/<글 id>.json` 에 옮김. 타워가 지시를 한 번에
  하나씩 돌려서, 다른 지시가 도는 동안에는 답이 그 뒤에 온다.
- 답이 끝나면 타워(`remote.py` 의 `slsports_push`, 12-21 덧붙임)가 `/api/briefs/chat/notify` 로 "새 답" 을 적고
  SL Sports 앱으로 푸시한다(타워 앱으로는 안 감). 아이콘 숫자 = 안 읽은 새 글 + Claude 새 답. 첫 화면 맨 위 한 줄과
  글 줄 오른쪽 빨간 숫자가 그 수가 어디서 왔는지 말해 준다. 글을 열면 지워진다(`briefs/replies.json`).

## 구조

```
src/lib/sources/
  teams.ts     열 팀 표(도시 칸 포함). 대학 팀은 2026-12-21 에 뺐다. 팀을 더하고 빼는 일은 여기 한 줄을 고치는 일이다.
  espn.ts      ESPN 어댑터
  naver.ts     네이버 스포츠 어댑터(KBO·K리그)
  sidearm.ts   학교 캘린더(.ics)·RSS 어댑터
  index.ts     화면이 부르는 창구. 어느 출처인지는 여기서 갈리고 여기서 끝난다.
  split.ts     일정을 다음 경기·다음 홈경기·최근 경기로 가르는 셈(바깥을 안 부른다)
src/app/
  page.tsx           도시 고르기 (Los Angeles · London · Korea) + 종 + 맨 아래 프리뷰·복기 30일
  [city]/            도시 서가
  team/[slug]/       팀 화면 (Now · Schedule · Roster · Standings · News)
  briefs/            종을 누르면 오는 프리뷰·복기 목록과 한 편
src/lib/briefs.ts    프리뷰·복기·푸시 토큰 (Vercel Blob 의 JSON 파일)
loop/                맥의 하루 한 번 루프 (아래 "프리뷰·복기")
```

값은 Next 데이터 캐시가 들고 있고 TTL 은 종류마다 다르다 — 점수는 1분, 일정은 15분,
로스터는 6시간. **일정만은 받은 JSON 이 아니라 추려 낸 결과를 캐시한다**: MLB 의 162경기
일정이 3.7MB 라 2MB 한도를 넘어 캐시를 조용히 빠져나갔다(`espn.ts` 의 `readFresh` 참고).

## 규칙

- **못 가져온 것과 없는 것은 다르다.** `null` 이 "못 가져왔다" 이고 `[]` 가 "없다" 다.
  화면도 다르게 적는다 — 하나는 기다리는 것이고 하나는 새로고침이다.
- **없는 칸은 접는다.** 오렌지 루터란에는 로스터도 순위표도 없다. 빈 탭을 남기면 고장처럼 보인다.
- **시각은 늘 태평양 시간.** 브라우저 시간대에 맡기면 서버가 그린 글자와 어긋난다.
- **앱은 자기 색이 없다.** 틀은 무채색이고, 색은 팀이 가진다.

## 셋업

```bash
npm install
npm run dev
```

팀 데이터는 키가 없다. 키는 SLKeyboard 엔드포인트와 프리뷰·복기에만.

| 변수 | 쓰는 곳 |
| --- | --- |
| `KEYBOARD_API_KEY` | `/api/transcribe`, `/api/correct` (SLKeyboard 앱이 부른다) |
| `BLOB_READ_WRITE_TOKEN` | 프리뷰·복기·푸시 토큰 (Blob 스토어 `sl-sports-briefs` 를 이으면 생긴다) |
| `SPORTS_LOOP_KEY` | 맥 루프 → `/api/briefs`, `/api/briefs/plan`, `/api/push/tokens` (`x-loop-key`) |
| `SPORTS_APP_KEY` | 아이폰 앱 → `/api/push/register`, `/api/briefs/unread` (`x-app-key`) |
| `TOWER_APP_KEY`, `TOWER_URL` | 글 아래 채팅 → 컨트롤 타워 원격 손 (SL Claude 와 같은 값) |

두 키의 원본은 맥의 `~/.slstudio/sports-briefs/secrets.json` 이다(레포 밖).

AI Gateway 는 Vercel OIDC 로 붙는다(`/api/transcribe`, `/api/correct`). **팀 데이터는 모델을 안 쓴다.**
챗 어시스턴트(`/api/chat`, `/api/speak`)는 2026-10 에 걷어냈다.

## 아이폰 앱

`ios/` 에 `WKWebView` 껍데기가 있다. 화면은 이 웹앱을 그대로 쓰고, 네이티브는 당겨
새로고침·복귀 시 갱신·바깥 링크·마이크, 그리고 프리뷰·복기 푸시와 아이콘 숫자만 맡는다. 빌드와 테스트플라이트는
[`ios/README.md`](ios/README.md).

## 아이콘

천장에 걸린 우승 배너. `python3 assets/icon/gen_icon.py` 로 다시 만든다. 아이폰 앱
아이콘은 같은 그림의 **모서리 안 깎은 판**을 쓴다 — iOS 가 자기 마스크를 한 번 더 씌운다.
