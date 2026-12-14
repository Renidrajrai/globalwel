import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { errorText } from './displayValues';

export function useApiData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }
    let ignore = false;
    setLoading(true);
    setError(null);
    api<{ data: T }>(path)
      .then((result) => {
        if (!ignore) setData(result.data);
      })
      .catch((err) => {
        if (ignore) return;
        setData(null);
        setError(errorText(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [path, tick]);

  return { data, loading, error, reload };
}
