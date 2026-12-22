// 모델이 쓴 out.json 을 계획표(plan.json)의 값과 합쳐 앱에 올린다.
//   node merge.mjs <runDir> <baseUrl> <loopKey>
// 점수·상대·시각은 계획표(출처 값)에서 붙인다 — 모델이 바꿀 수 있는 것은 headline·bullets·sources 뿐.
// 출력: 올린 브리핑을 JSON 한 줄로(푸시 문구에 쓴다). 올린 게 없으면 "[]".
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, base, key] = process.argv.slice(2)
const plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'))
let out
try {
  out = JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8'))
} catch (e) {
  console.error(`out.json 을 못 읽음: ${e.message}`)
  process.exit(2)
}

const jobs = new Map(plan.jobs.map((j) => [j.id, j]))
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const isUrl = (u) => { try { return /^https?:$/.test(new URL(u).protocol) } catch { return false } }
const now = new Date().toISOString()

const briefs = []
for (const b of out.briefs ?? []) {
  const j = jobs.get(b.id)
  if (!j) { console.error(`계획에 없는 id 버림: ${b.id}`); continue }
  const bullets = (b.bullets ?? []).map((x) => clean(x, 600)).filter(Boolean).slice(0, 14)
  if (!bullets.length || !clean(b.headline, 200)) { console.error(`빈 글 버림: ${b.id}`); continue }
  briefs.push({
    id: j.id,
    kind: j.kind,
    team: j.team,
    gameId: j.gameId,
    opponent: j.opponent,
    isHome: j.isHome,
    startsAt: j.startsAt,
    score: j.score,
    headline: clean(b.headline, 200),
    bullets,
    sources: (b.sources ?? [])
      .filter((s) => s && isUrl(s.url))
      .slice(0, 12)
      .map((s) => ({ title: clean(s.title, 200), url: String(s.url) })),
    createdAt: now,
  })
}

if (!briefs.length) { console.log('[]'); process.exit(0) }
const r = await fetch(`${base}/api/briefs`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-loop-key': key },
  body: JSON.stringify({ briefs }),
})
if (!r.ok) {
  console.error(`올리기 실패 ${r.status}: ${(await r.text()).slice(0, 400)}`)
  process.exit(3)
}
console.log(JSON.stringify(briefs.map((b) => ({ id: b.id, kind: b.kind, team: b.team, headline: b.headline }))))
