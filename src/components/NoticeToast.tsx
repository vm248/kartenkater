import { useEffect, useState } from 'react';
import { onNotice } from '../useAction';

export default function NoticeToast() {
  // A new object per notice, so a repeated message restarts the timer
  const [notice, setNotice] = useState<{ message: string } | null>(null);

  useEffect(() => onNotice(message => setNotice({ message })), []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  if (!notice) return null;
  return <div role="alert" className="notice-toast">{notice.message}</div>;
}
