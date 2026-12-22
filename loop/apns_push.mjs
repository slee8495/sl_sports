// 폰의 SL Sports 앱으로 직접 푸시(APNs).
//   node apns_push.mjs <baseUrl> <loopKey> "제목" "본문" [경로]
// 기기 토큰은 웹앱(/api/push/tokens)에서 읽고, APNs 키는 맥에만 둔다(SL 팀 공용 키 — kalshi·career·valoren 과 같은 팀).
// 아이콘 숫자(badge)는 안 읽은 브리핑 수(/api/briefs/unread). 한 대라도 받으면 0, 아무 데도 못 보내면 1.
import crypto from 'node:crypto'
import http2 from 'node:http2'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'

const [base, loopKey, title, body, path = '/briefs'] = process.argv.slice(2)
const TOPIC = 'com.slstudio.slsports'
const TEAM_ID = 'DX4YLNP9RK'
// APNs 를 켠 팀 키. 앞의 것이 실제로 푸시를 쏘고 있는 키(kalshi·career), 뒤는 valoren 폴더의 키.
const KEYS = [
  ['732PA78DR5', `${homedir()}/SLStudio/kalshi/AuthKey_732PA78DR5.p8`],
  ['65224ZNQR7', `${homedir()}/.slstudio/valoren-keys/AuthKey_65224ZNQR7.p8`],
].filter(([, p]) => existsSync(p))
const HOSTS = { prod: 'api.push.apple.com', sandbox: 'api.sandbox.push.apple.com' }

function providerToken([kid, file]) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const input = `${b64({ alg: 'ES256', kid })}.${b64({ iss: TEAM_ID, iat: Math.floor(Date.now() / 1000) })}`
  // APNs 는 DER 이 아니라 R||S 서명을 원한다.
  const sig = crypto.sign('sha256', Buffer.from(input), { key: readFileSync(file, 'utf8'), dsaEncoding: 'ieee-p1363' })
  return `${input}.${sig.toString('base64url')}`
}

function send(host, token, payload, key) {
  return new Promise((resolve) => {
    const client = http2.connect(`https://${host}`)
    const done = (r) => { try { client.close() } catch {} ; resolve(r) }
    client.on('error', (e) => done({ ok: false, error: e.message }))
    const req = client.request({
      ':method': 'POST', ':path': `/3/device/${token}`, authorization: `bearer ${providerToken(key)}`,
      'apns-topic': TOPIC, 'apns-push-type': 'alert', 'apns-priority': '10',
    })
    let status = 0, text = ''
    req.on('response', (h) => { status = h[':status'] })
    req.on('data', (c) => { text += c })
    req.on('end', () => done({ ok: status === 200, status, text }))
    req.on('error', (e) => done({ ok: false, error: e.message }))
    req.setTimeout(15000, () => { try { req.close() } catch {} ; done({ ok: false, error: 'timeout' }) })
    req.end(JSON.stringify(payload))
  })
}

const api = (p, init = {}) => fetch(base + p, { ...init, headers: { 'x-loop-key': loopKey, 'Content-Type': 'application/json' } })
const tr = await api('/api/push/tokens')
if (!tr.ok) { console.log(`토큰 못 읽음 ${tr.status}`); process.exit(1) }
const { tokens = [] } = await tr.json()
const ur = await api('/api/briefs/unread').catch(() => null)
const unread = ur?.ok ? (await ur.json()).unread : undefined

const payload = { aps: { alert: { title, body }, sound: 'default', ...(unread !== undefined ? { badge: unread } : {}) }, path }
let delivered = 0
for (const t of tokens) {
  let r
  for (const key of KEYS) {
    r = await send(HOSTS[t.env] ?? HOSTS.prod, t.token, payload, key)
    // TestFlight 는 prod, Xcode 로 깐 앱은 sandbox. 틀린 쪽이면 다른 쪽으로 한 번 더.
    if (!r.ok && /BadDeviceToken/.test(r.text ?? '')) r = await send(t.env === 'sandbox' ? HOSTS.prod : HOSTS.sandbox, t.token, payload, key)
    // 키가 이 앱/팀에 안 맞으면 다음 키로.
    if (r.ok || !/InvalidProviderToken|TopicDisallowed|ExpiredProviderToken/.test(r.text ?? '')) break
  }
  if (r.ok) delivered++
  else if (r.status === 410) await api('/api/push/tokens', { method: 'DELETE', body: JSON.stringify({ token: t.token }) })
  console.log(`apns ${t.env} …${t.token.slice(-6)} → ${r.ok ? 'ok' : r.status + ' ' + (r.text || r.error)}`)
}
console.log(`apns delivered ${delivered}/${tokens.length} badge=${unread}`)
process.exit(delivered ? 0 : 1)
