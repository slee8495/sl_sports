/**
 * 브리핑 듣기 — 브라우니·Storyflow 와 같은 목소리(Grok iris)로 맥 루프가 미리 만들어 둔 mp3.
 * 그냥 `<audio>` 다. 잠금 화면에서도 이어지고, 속도·되감기는 폰의 재생 컨트롤이 해 준다.
 */
export function Listen({ ids, label, sub }: { ids: string[]; label: string; sub?: string }) {
  if (!ids.length) return null;
  return (
    <div className="mt-3 rounded-[3px] border border-edge bg-riser px-3.5 py-2.5">
      <p className="flex items-baseline gap-2">
        <span className="text-[14px] font-semibold">🎧 {label}</span>
        {sub ? <span className="text-[12px] text-faint">{sub}</span> : null}
      </p>
      <audio
        controls
        preload="none"
        src={`/briefs/audio?ids=${ids.map(encodeURIComponent).join(",")}`}
        className="mt-2 h-10 w-full"
      />
    </div>
  );
}
