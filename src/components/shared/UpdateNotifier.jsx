import { useState, useEffect, useRef } from 'react';
import { registerSW } from 'virtual:pwa-register';
import './UpdateNotifier.css';

const CHECK_INTERVAL_MS = 30 * 60 * 1000; // check for a new version every 30 minutes

export default function UpdateNotifier() {
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const updateFnRef = useRef(null);

  useEffect(() => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedsRefresh(true);
      },
      onOfflineReady() {
        // App is cached and ready to work offline — nothing the user needs to act on
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        // Keep actively polling while the app stays open — an installed PWA someone
        // leaves running for days would otherwise never notice a new version exists.
        setInterval(() => {
          registration.update().catch(() => {});
        }, CHECK_INTERVAL_MS);
      },
    });

    updateFnRef.current = updateSW;
  }, []);

  function handleUpdateClick() {
    updateFnRef.current?.(true); // true = reload immediately after activating
  }

  if (!needsRefresh) return null;

  return (
    <div className="update-banner">
      <span>A new version of the app is available.</span>
      <button className="update-banner-btn" onClick={handleUpdateClick}>Update Now</button>
    </div>
  );
}