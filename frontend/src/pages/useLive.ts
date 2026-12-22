import { useCallback, useEffect, useRef, useState } from 'react';
import { followTrial } from '../services/liveServer';
import { loadTrial, type LoadedTrial } from '../services/trials';
import { applyEvent } from '../utils/trialState';

/** How long to wait before each new try. After the last one only the visitor can start again. */
const retryDelaysMs = [1_000, 2_000, 4_000, 8_000, 15_000, 30_000];

export interface Live {
  loaded: LoadedTrial;
  /** False from a dropped connection until the server has said how the trial stands. */
  connected: boolean;
  /** True when the whole record is here: the budget, and the reason for a failure. Events do not carry them. */
  settled: boolean;
  tryAgain: () => void;
}

/**
 * Follows a running trial to its end. When the stream breaks, the trial may have ended in any way meanwhile,
 * so the record is asked first and the stream is only opened again if the trial still runs.
 */
export function useLive(first: LoadedTrial): Live {
  const [loaded, setLoaded] = useState(first);
  const [settled, setSettled] = useState(first.trial.status !== 'running');
  const [connected, setConnected] = useState(true);
  const retry = useRef<() => void>(() => undefined);
  const { id, status } = first.trial;

  useEffect(() => {
    if (status !== 'running') return;
    let tries = 0;
    let lastSeq = 0;
    let round = 0; // an answer that belongs to an older round is dropped
    let timer: ReturnType<typeof setTimeout> | undefined;
    let close: () => void = () => undefined;

    const follow = () => {
      close = followTrial(id, {
        onLost: again,
        onEvent: (event) => {
          setConnected(true);
          setLoaded((now) => ({ ...now, trial: applyEvent(now.trial, event) }));
          // Only news counts as progress. A new stream always begins with the past events.
          if (event.seq > lastSeq) {
            lastSeq = event.seq;
            tries = 0;
          }
          if (event.type === 'trial.finished') check(true);
        },
      });
    };
    const check = (ended: boolean) => {
      close();
      clearTimeout(timer);
      round += 1;
      const mine = round;
      loadTrial(id).then((fresh) => {
        if (mine !== round) return;
        if (fresh.trial.status !== 'running') {
          setLoaded(fresh);
          setSettled(true);
          setConnected(true);
        } else if (ended) again();
        else follow();
      }, () => {
        if (mine === round) again();
      });
    };
    const again = () => {
      close();
      setConnected(false);
      const delay = retryDelaysMs[tries];
      tries += 1;
      if (delay !== undefined) timer = setTimeout(() => check(false), delay);
    };

    retry.current = () => {
      tries = 0;
      check(false);
    };
    follow();
    return () => {
      round += 1;
      clearTimeout(timer);
      close();
    };
  }, [id, status]);

  return { loaded, connected, settled, tryAgain: useCallback(() => retry.current(), []) };
}
