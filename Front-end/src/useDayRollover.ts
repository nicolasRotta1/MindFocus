import { useEffect, useEffectEvent } from 'react';

// O prazo vem do relógio do serviço. A aba pode passar vários dias suspensa.
export function useDayRollover(nextDay: number | undefined, onChange: () => void) {
  const refresh = useEffectEvent(onChange);
  useEffect(() => {
    if (!nextDay) return;
    let timer: number;
    let triggered = false;
    const checkDay = () => {
      window.clearTimeout(timer);
      if (document.hidden || triggered) return;
      const remaining = nextDay - Date.now();
      if (remaining > 0) {
        timer = window.setTimeout(checkDay, remaining);
        return;
      }
      triggered = true;
      refresh();
    };
    timer = window.setTimeout(checkDay, Math.max(0, nextDay - Date.now()));
    document.addEventListener('visibilitychange', checkDay);
    window.addEventListener('pageshow', checkDay);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkDay);
      window.removeEventListener('pageshow', checkDay);
    };
  }, [nextDay]);
}
