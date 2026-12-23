// Một nhóm nút chỉ tốn một lần Tab; bên trong đi bằng mũi tên, Home, End.
const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Gắn vào @keydown của nhóm. `pick`: tới đâu chọn luôn tới đó, như radio và tab. */
export function arrows(e: KeyboardEvent, selector: string, pick = true) {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(selector)];
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  const to =
    e.key === "Home" ? 0
    : e.key === "End" ? all.length - 1
    : e.key in STEP ? (at + STEP[e.key] + all.length) % all.length
    : -1;
  if (to < 0) return;
  e.preventDefault();
  all[to].focus();
  if (pick) all[to].click();
}
