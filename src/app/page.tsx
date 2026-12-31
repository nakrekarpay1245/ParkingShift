// Preview shell: shows the built PARKSHIFT game (a copy of the repository's src/game.html) full screen.
export default function HomePage() {
  return (
    <iframe
      title="PARKSHIFT"
      src="/game.html"
      allow="fullscreen; autoplay; clipboard-write; web-share; screen-wake-lock"
      className="fixed inset-0 h-full w-full border-0"
    />
  );
}
