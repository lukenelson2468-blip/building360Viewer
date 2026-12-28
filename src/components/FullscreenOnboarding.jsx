export function FullscreenOnboarding({ visible, onDismiss }) {
  if (!visible) return null;

  return (
    <div
      onClick={onDismiss}
      aria-hidden="true"
      className="pointer-events-auto absolute inset-0 z-40 bg-[rgba(12,13,11,0.45)] backdrop-blur-md transition-opacity duration-300"
    />
  );
}
