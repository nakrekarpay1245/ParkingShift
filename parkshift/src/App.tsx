// The game is a self-contained offline HTML file, built from game/ (`cd game && npm run build`). This shell only shows it full screen.
import game from "./game.html?raw";

export default function App() {
  return (
    <iframe
      title="PARKSHIFT"
      srcDoc={game}
      allow="fullscreen; autoplay; clipboard-write; web-share; screen-wake-lock"
      className="fixed inset-0 h-full w-full border-0"
      onLoad={(e) => e.currentTarget.contentWindow?.focus()}
    />
  );
}
