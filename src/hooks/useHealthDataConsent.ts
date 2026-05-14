import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { checkChildHealthConsent } from "@/lib/dsgvo";

/**
 * Liefert den Consent-Status (Art. 9 DSGVO) für die Verarbeitung der
 * Gesundheitsdaten eines konkreten Kindes.
 *
 * - `hasConsent === null`  → noch nicht entschieden (kein User / kein childId / loading)
 * - `hasConsent === true`  → gültiger, nicht widerrufener Consent vorhanden
 * - `hasConsent === false` → kein oder widerrufener Consent
 *
 * Nach `recordChildHealthConsent` / `revokeChildHealthConsent` muss `refresh()`
 * aufgerufen werden, um den Status neu zu laden.
 */
export function useHealthDataConsent(childId: string | null | undefined) {
  const { user } = useAuth();
  const [hasConsent, setHasConsent] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;

    if (!user?.id || !childId) {
      setHasConsent(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    checkChildHealthConsent(user.id, childId)
      .then((ok) => {
        if (cancelled) return;
        setHasConsent(ok);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setHasConsent(false);
        setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (cancelled) return;
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, childId, reloadKey]);

  return { hasConsent, isLoading, error, refresh };
}
