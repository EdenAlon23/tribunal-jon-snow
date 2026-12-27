import { useEffect, useState } from 'react';

const key = 'tribunal.firelight';

function wasStopped(): boolean {
  try {
    return localStorage.getItem(key) === 'stopped';
  } catch {
    return false;
  }
}

/** Whether the light around the page moves. A visitor can stop it, and that is remembered. A tab nobody sees stands still. */
export function useFirelight() {
  const [stopped, setStopped] = useState(wasStopped);
  const [hidden, setHidden] = useState(() => document.hidden);

  useEffect(() => {
    const look = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);

  const toggle = () => {
    setStopped(!stopped);
    try {
      localStorage.setItem(key, stopped ? 'moving' : 'stopped');
    } catch {
      // Storage can be switched off. The choice then holds until the page is loaded again.
    }
  };
  return { stopped, moving: !stopped && !hidden, toggle };
}
