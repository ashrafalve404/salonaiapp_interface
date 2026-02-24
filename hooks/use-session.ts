import { useState, useCallback } from 'react';

let globalSessionId: string | undefined = undefined;

export function useSession() {
  const [sessionId, setSessionId] = useState<string | undefined>(globalSessionId);

  const resetSession = useCallback(() => {
    const newId = `session_${Date.now()}`;
    globalSessionId = newId;
    setSessionId(newId);
  }, []);

  const initSession = useCallback(() => {
    if (!globalSessionId) {
      resetSession();
    }
  }, [resetSession]);

  return { sessionId, resetSession, initSession };
}
