import SwiftUI

/// SL Sports — 아이폰에 사는 껍데기.
///
/// 화면은 웹앱이 전부 갖고 있다. 이 앱이 있는 이유는 화면이 아니라 **자리와 손버릇**이다:
/// 홈 화면에서 다른 앱들과 같은 줄에 서고, 스포트라이트에 뜨고, 사파리 주소창 없이 열린다.
/// 웹클립도 비슷해 보이지만 저장소가 사파리와 분리돼 있고 아이콘이 홈 화면에만 산다.
///
/// 그래서 네이티브 쪽은 **웹뷰 하나와 새로고침**, 그리고 프리뷰·복기 **푸시와 아이콘 숫자**(Push.swift)가 전부다.
@main
struct SLSportsApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}
