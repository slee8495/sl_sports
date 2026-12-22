export function KindTag({ kind }: { kind: "preview" | "recap" }) {
  return (
    <span
      className={`rounded-[3px] px-1.5 py-px text-[10.5px] font-semibold tracking-wide ${
        kind === "preview" ? "bg-riser-2 text-dim" : "bg-ink text-white"
      }`}
    >
      {kind === "preview" ? "PREVIEW" : "RECAP"}
    </span>
  );
}
