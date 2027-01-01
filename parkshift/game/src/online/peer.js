// The only file that touches the network: PeerJS data channels through its free public broker.
// Nothing here runs until the player opens or joins a room, so the rest of the game stays offline.
import { Peer } from "peerjs";

const PREFIX = "parkshift-relay-";
// Tests point this at a local broker; players always get the public one (PeerJS defaults).
const options = () => ({ debug: 0, ...(globalThis.PARKSHIFT_BROKER || {}) });
const fail = (type) => Object.assign(new Error(type), { type });

function wrap(conn, dispose) {
  const link = {
    onData: () => {},
    onClose: () => {},
    closed: false,
    /** Bytes still waiting to leave; live ghost poses are skipped while this is high. */
    get buffered() {
      return conn.dataChannel?.bufferedAmount || 0;
    },
    send(msg) {
      if (!link.closed && conn.open) conn.send(msg);
    },
    close() {
      if (link.closed) return;
      link.closed = true;
      // A short delay lets a goodbye message leave first.
      setTimeout(() => {
        conn.close();
        dispose?.();
      }, 250);
    },
  };
  const gone = () => {
    if (link.closed) return;
    link.close();
    link.onClose();
  };
  conn.on("data", (d) => !link.closed && d && typeof d === "object" && link.onData(d));
  conn.on("close", gone);
  conn.on("error", gone);
  return link;
}

/** Opens a room under `code`. Resolves once the broker knows it; keeps re-registering afterwards. */
export function listen(code, onLink) {
  return new Promise((resolve, reject) => {
    let peer,
      closed = false,
      registered = false,
      timer = 0;
    const retry = (ms = 2000) => {
      clearTimeout(timer);
      if (!closed)
        timer = setTimeout(() => {
          if (closed) return;
          if (peer.destroyed) open();
          else if (peer.disconnected) peer.reconnect();
        }, ms);
    };
    const room = {
      /** Call after a screen lock: makes sure the broker still knows the room. */
      wake: () => retry(0),
      close() {
        closed = true;
        clearTimeout(timer);
        setTimeout(() => peer.destroy(), 400);
      },
    };
    const open = () => {
      peer = new Peer(PREFIX + code, options());
      peer.on("open", () => {
        if (!registered) {
          registered = true;
          clearTimeout(limit);
          resolve(room);
        }
      });
      peer.on("connection", (conn) => conn.on("open", () => onLink(wrap(conn))));
      peer.on("disconnected", () => registered && retry());
      peer.on("error", (e) => {
        if (registered) return retry(3000); // the open data channels live on without the broker
        closed = true;
        clearTimeout(limit);
        peer.destroy();
        reject(fail(e.type === "unavailable-id" ? "taken" : "network"));
      });
    };
    const limit = setTimeout(() => {
      closed = true;
      peer.destroy();
      reject(fail("network"));
    }, 12000);
    open();
  });
}

/** Connects to the room `code`. Rejects with type "not-found", "network" or "timeout". */
export function connect(code, timeout = 12000) {
  return new Promise((resolve, reject) => {
    const peer = new Peer(options());
    let settled = false;
    const end = (type) => {
      if (settled) return;
      settled = true;
      clearTimeout(limit);
      peer.destroy();
      reject(fail(type));
    };
    const limit = setTimeout(() => end("timeout"), timeout);
    peer.on("error", (e) => end(e.type === "peer-unavailable" ? "not-found" : "network"));
    peer.on("open", () => {
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: "json" });
      conn.on("open", () => {
        if (settled) return;
        settled = true;
        clearTimeout(limit);
        resolve(wrap(conn, () => peer.destroy()));
      });
      conn.on("error", () => end("network"));
    });
  });
}
