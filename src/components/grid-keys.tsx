"use client";

/**
 * Arrow-key movement between price grid cells (the cells are links, so Tab and Enter work
 * without this). Home/End jump within a row.
 */
export function GridKeys({ children }: { children: React.ReactNode }) {
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const from = (e.target as HTMLElement).closest<HTMLElement>("[data-r]");
    if (!from) return;
    let r = Number(from.dataset.r);
    let c = Number(from.dataset.c);
    if (e.key === "ArrowRight") c++;
    else if (e.key === "ArrowLeft") c--;
    else if (e.key === "ArrowDown") r++;
    else if (e.key === "ArrowUp") r--;
    else if (e.key === "Home") c = 0;
    else if (e.key === "End") c = 3;
    else return;
    const to = e.currentTarget.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`);
    if (to) {
      e.preventDefault();
      to.focus();
    }
  }
  return <div onKeyDown={onKeyDown}>{children}</div>;
}
