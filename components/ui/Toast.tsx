/**
 * A short message at the bottom of the screen, e.g. "Couldn't save that…".
 * The designs draw no error state, so it uses the primary button colours only.
 * Above the tab bar on the phone, bottom right on desktop.
 */
export function Toast({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-24 z-50 flex items-center gap-3 rounded-16 bg-primary px-4 py-3.5 text-13 text-white lg:right-6 lg:bottom-6 lg:left-auto lg:w-90"
    >
      <span className="flex-1">{message}</span>
      <button type="button" onClick={onDismiss} className="tap shrink-0 font-medium">
        OK
      </button>
    </div>
  );
}
