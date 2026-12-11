import { useEffect } from 'react';
import { getSnapshot, onSnapshot } from '../lib/api';
import { useAppStore } from '../state/store';

/** 在 <App> 最上層呼叫一次。沒有回傳值。 */
export function useSnapshotListener(): void {
  const setSnapshot = useAppStore((s) => s.setSnapshot);

  useEffect(() => {
    let cancelled = false;

    getSnapshot()
      .then((s) => {
        if (!cancelled) setSnapshot(s);
      })
      .catch((err: unknown) => console.error('get_snapshot failed', err));

    const unlistenPromise = onSnapshot((s) => {
      if (!cancelled) setSnapshot(s);
    });

    return () => {
      cancelled = true;
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [setSnapshot]);
}
