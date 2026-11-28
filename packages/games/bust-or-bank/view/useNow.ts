import { useEffect, useState } from "react";

/** Server time, refreshed a few times a second while `on`, for timers and countdowns. */
export function useNow(serverNow: () => number, on: boolean): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!on) return;
    setNow(serverNow());
    const timer = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(timer);
  }, [serverNow, on]);
  return now;
}
