import { useEffect, useState } from 'react';
import { todayISO } from '@/lib/date';

/**
 * Today's date (yyyy-MM-dd) that stays correct while the app is left open.
 * An installed app can sit in the background for days; without this, "this
 * month" totals and due repeating transactions would wait for a restart.
 */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);

  useEffect(() => {
    const check = () => setToday(todayISO()); // same string = no re-render
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);

  return today;
}
