"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

/** "Compare" tick box on a plan. Up to 3 plans, kept in the URL (?compare=12,34). */
export function CompareToggle({ planId, label }: { planId: number; label: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const ids = (params.get("compare") ?? "").split(",").map(Number).filter((x) => x > 0);
  const on = ids.includes(planId);
  const full = !on && ids.length >= 3;

  return (
    <label className="check compare-check">
      <input
        type="checkbox"
        checked={on}
        disabled={full || pending}
        aria-label={`Compare ${label}`}
        onChange={() => {
          const next = on ? ids.filter((x) => x !== planId) : [...ids, planId];
          const q = new URLSearchParams(params);
          if (next.length) q.set("compare", next.join(","));
          else q.delete("compare");
          start(() => router.replace(`${pathname}${q.size ? `?${q}` : ""}`, { scroll: false }));
        }}
      />
      {full ? "Compare (3 max)" : "Compare"}
    </label>
  );
}
