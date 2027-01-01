"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Check time as the browser's local time; the offset goes with it so the server stores real UTC. */
export function CheckedAtField({ defaultValue }: { defaultValue?: string }) {
  // Minutes east of UTC (getTimezoneOffset is minutes west). Empty on the server render.
  const offset = useSyncExternalStore(subscribe, () => String(-new Date().getTimezoneOffset()), () => "");
  return (
    <label className="afield">
      <span>When you checked the price (your time)</span>
      <input type="datetime-local" name="checked_at" required defaultValue={defaultValue} />
      <input type="hidden" name="tz_offset_min" value={offset} />
    </label>
  );
}
