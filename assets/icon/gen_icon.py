# -*- coding: utf-8 -*-
"""SL Sports 앱 마크 — 입장권 한 장.

빨간 판 위에 흰 티켓. 왼쪽에 SL, 절취선 너머 스텁에 바코드. 팀 수나 도시 이름은 일부러
안 넣었다 — 팀을 자주 넣고 빼는데, 그때마다 로고가 낡으면 안 된다.

(2026-10 까지는 램스 로열 블루 배너에 SL 과 뿔이었다. 2026-12 에 후보 여럿 중 이걸 골랐다.)

만드는 법은 SVG 한 장 → qlmanage 로 1024 래스터 → sips 로 축소. 빌드에 안 끼워 뒀다 —
아이콘은 1년에 한 번 바뀔까 말까 한데, 매 배포마다 렌더하면 그만큼 느려지고 깨질 자리만 는다.

    python3 assets/icon/gen_icon.py

애플 아이콘만 **모서리를 안 깎는다**: iOS 가 자기 마스크를 한 번 더 씌우기 때문에,
둥근 판을 주면 두 번 깎여 타일이 작아 보인다. 아이폰·아이패드는 같은 1024 한 장을 쓴다.
"""
import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

INK = "#14171c"
PAPER = "#FFFFFF"
RED = "#c3352b"    # globals.css --color-loss 와 같은 빨강
FONT = "Helvetica Neue, Helvetica, Arial"

# 양옆에 반원 홈이 파인 티켓. 512 판 가운데(세로 150–362)에 앉는다.
TICKET = "M72 150 H440 V226 A30 30 0 0 0 440 286 V362 H72 V286 A30 30 0 0 0 72 226Z"
# 바코드 줄 길이 — 고르게 보이지 않게 섞었다.
BARS = [30, 18, 30, 10, 30, 22, 14, 30, 18, 26, 10, 30, 20, 14, 30]


def svg(rounded: bool) -> str:
    plate = (f'<rect width="512" height="512" rx="112" fill="{RED}"/>' if rounded
             else f'<rect width="512" height="512" fill="{RED}"/>')
    bars = "".join(f'<rect x="372" y="{186 + i * 9}" width="{w}" height="5" fill="{INK}"/>'
                   for i, w in enumerate(BARS))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  {plate}
  <path d="{TICKET}" fill="{PAPER}"/>
  <line x1="350" y1="164" x2="350" y2="348" stroke="{INK}" stroke-width="6" stroke-dasharray="10 12"/>
  <text x="210" y="300" font-family="{FONT}" font-weight="800" font-style="italic" font-size="128" letter-spacing="-6" fill="{INK}" text-anchor="middle">SL</text>
  {bars}
</svg>'''


def render(name: str, rounded: bool) -> str:
    """SVG 한 장을 1024 PNG 으로. qlmanage 는 결과를 <이름>.png 로 떨군다."""
    src = os.path.join(HERE, f"{name}.svg")
    with open(src, "w", encoding="utf-8") as f:
        f.write(svg(rounded))
    subprocess.run(["qlmanage", "-t", "-s", "1024", "-o", HERE, src],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    out = os.path.join(HERE, f"{name}.svg.png")
    master = os.path.join(HERE, f"{name}_1024.png")
    os.replace(out, master)
    os.remove(src)
    return master


def resize(master: str, size: int, dest: str) -> None:
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    subprocess.run(["sips", "-z", str(size), str(size), master, "--out", dest],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"  {os.path.relpath(dest, ROOT)}  {size}x{size}")


def main() -> None:
    rounded = render("sl_sports", rounded=True)
    square = render("sl_sports_square", rounded=False)
    print("wrote:")
    # 브라우저 탭·PWA
    resize(rounded, 512, os.path.join(ROOT, "src/app/icon.png"))
    resize(rounded, 512, os.path.join(ROOT, "public/icons/icon-512.png"))
    resize(rounded, 192, os.path.join(ROOT, "public/icons/icon-192.png"))
    # iOS 홈 화면 — 모서리는 iOS 가 깎는다
    resize(square, 180, os.path.join(ROOT, "src/app/apple-icon.png"))
    # 아이폰 앱 — 역시 모서리 안 깎은 판. **알파 채널이 있으면 App Store 가 업로드를 거절한다**
    # (qlmanage 는 불투명한 그림에도 알파를 붙여 내보낸다) — JPEG 를 한 번 거쳐 떼어 낸다.
    ios = os.path.join(ROOT, "ios/SLSports/Assets.xcassets/AppIcon.appiconset/icon-1024.png")
    flat = os.path.join(HERE, "_flat.jpg")
    subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "best", square, "--out", flat],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    subprocess.run(["sips", "-s", "format", "png", flat, "--out", ios],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(flat)
    print(f"  {os.path.relpath(ios, ROOT)}  1024x1024 (알파 없음)")


if __name__ == "__main__":
    main()
