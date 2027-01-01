const LABEL = { preview: "PREVIEW", recap: "RECAP", digest: "LEAGUES" } as const;

export function KindTag({ kind }: { kind: "preview" | "recap" | "digest" }) {
  return (
    <span
      className={`rounded-[3px] px-1.5 py-px text-[10.5px] font-semibold tracking-wide ${
        kind === "preview" ? "bg-riser-2 text-dim" : kind === "digest" ? "bg-win text-white" : "bg-ink text-white"
      }`}
    >
      {LABEL[kind]}
    </span>
  );
}
