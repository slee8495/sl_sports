import UIKit
import UserNotifications

/**
 프리뷰·복기 푸시와 아이콘 숫자.

 앱이 켜질 때마다 APNs 기기 토큰을 웹앱에 올린다(재설치·OS 업데이트로 바뀐다). 맥의 루프가
 그 토큰을 읽어 직접 푸시를 쏜다(loop/apns_push.mjs) — APNs 키는 맥에만 있다.

 아이콘 숫자는 안 읽은 브리핑 수다. 푸시가 숫자를 실어 오고, 앱을 열면 웹앱에 다시 물어 맞춘다
 (`/api/briefs/unread`), 웹 화면의 종이 그려질 때도 `badge` 다리로 맞춘다.
 */
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            guard granted else { return }
            DispatchQueue.main.async { application.registerForRemoteNotifications() }
        }
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        let token = deviceToken.map { String(format: "%02x", $0) }.joined()
        var req = URLRequest(url: siteURL.appendingPathComponent("api/push/register"))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(appKey, forHTTPHeaderField: "x-app-key")
        #if DEBUG
        let env = "sandbox"
        #else
        let env = "prod"
        #endif
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token, "env": env])
        URLSession.shared.dataTask(with: req).resume()
    }

    /// 앱이 열려 있어도 배너를 띄운다.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .sound, .badge])
    }

    /// 푸시를 누르면 그 글(하나면 그 브리핑, 여럿이면 종 목록)로 간다.
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let path = response.notification.request.content.userInfo["path"] as? String ?? "/briefs"
        Task { @MainActor in PushRouter.shared.open(path: path) }
        completionHandler()
    }
}

/// 푸시를 누른 순간 웹뷰가 아직 없을 수 있다(앱이 꺼져 있다가 켜질 때). 그때는 들고 있다가 웹뷰가 생기면 연다.
@MainActor
final class PushRouter {
    static let shared = PushRouter()
    weak var state: WebState?
    private var pending: String?

    func open(path: String) {
        guard path.hasPrefix("/") else { return }
        if let state, state.webView != nil { state.open(path: path) } else { pending = path }
    }

    func attach(_ state: WebState) {
        self.state = state
        if let p = pending { pending = nil; state.open(path: p) }
    }
}

enum Badge {
    static func set(_ n: Int) {
        UNUserNotificationCenter.current().setBadgeCount(max(0, n))
    }

    /// 웹앱에 안 읽은 수를 묻는다. 못 물으면 숫자를 그대로 둔다(0 으로 지우지 않는다).
    static func refresh() {
        var req = URLRequest(url: siteURL.appendingPathComponent("api/briefs/unread"))
        req.setValue(appKey, forHTTPHeaderField: "x-app-key")
        URLSession.shared.dataTask(with: req) { data, resp, _ in
            guard (resp as? HTTPURLResponse)?.statusCode == 200, let data,
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let n = obj["unread"] as? Int else { return }
            set(n)
        }.resume()
    }
}
