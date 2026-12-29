import game from "./game.html?raw";

export default function App() {
  return (
    <iframe
      title="PARKSHIFT"
      srcDoc={game}
      allow="fullscreen; autoplay"
     
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0 }}
    />
  );
}
