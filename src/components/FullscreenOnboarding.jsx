export function FullscreenOnboarding({ visible, onDismiss }) {
  if (!visible) return null;

  return (
    <div
      onClick={onDismiss}
      aria-hidden="true"
      className="pointer-events-auto absolute inset-0 z-40 bg-black/35 backdrop-blur-md transition-opacity duration-300"
    />
  );
}
