/**
 * Existing PWA tabs keep executing their old JS after an updated service
 * worker takes control. Announce a refresh instead of interrupting an OBS
 * chat connection or discarding an in-progress settings draft.
 */
export function observeServiceWorkerUpdates(onUpdate: () => void): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return () => undefined;
  }

  const serviceWorker = navigator.serviceWorker;
  let previouslyControlled = serviceWorker.controller !== null;

  const handleControllerChange = () => {
    // First installation is not an upgrade: don't ask the user to refresh
    // immediately on their first visit.
    if (previouslyControlled) onUpdate();
    previouslyControlled = true;
  };

  const checkOnVisibility = () => {
    if (document.visibilityState !== 'visible') return;
    void serviceWorker.getRegistration()
      .then((registration) => registration?.update())
      .catch(() => {
        // Offline is valid for a PWA; no refresh notice until a new worker
        // actually claims the page.
      });
  };

  serviceWorker.addEventListener('controllerchange', handleControllerChange);
  document.addEventListener('visibilitychange', checkOnVisibility);

  return () => {
    serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    document.removeEventListener('visibilitychange', checkOnVisibility);
  };
}
