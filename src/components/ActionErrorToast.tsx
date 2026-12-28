import { useEffect, useState } from 'react';
import { onActionError } from '../useAction';

export default function ActionErrorToast() {
  // Counts up so that a repeated failure restarts the timer; 0 = hidden
  const [failure, setFailure] = useState(0);

  useEffect(() => onActionError(() => setFailure(n => n + 1)), []);
  useEffect(() => {
    if (!failure) return;
    const t = setTimeout(() => setFailure(0), 5000);
    return () => clearTimeout(t);
  }, [failure]);

  if (!failure) return null;
  return (
    <div role="alert" className="action-error">
      Das hat nicht geklappt. Prüfe deine Verbindung und versuch es nochmal.
    </div>
  );
}
