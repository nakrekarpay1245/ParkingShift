import game from "./game.html?raw";

export default function App() {
  return (
    <iframe
      srcDoc={game}
      title="PARKSHIFT"
      allow="fullscreen; autoplay"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0 }}
      onLoad={(e) => e.currentTarget.focus()}
    />
  );
}
