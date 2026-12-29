// Fingerprint of Park-mode handling: a fixed input script for several cars must keep producing these poses.
import { CARS } from "../src/course.js";
import { Drive } from "../src/drive.js";
import { rig } from "./rigs.mjs";

export function parkTrace() {
  return ["volt", "gt", "fantom_apex", "van"].map((id) => {
    const d = new Drive(rig("plaza"), CARS.find((c) => c.id === id));
    const out = [];
    for (let i = 0; i < 90 * 6; i++) {
      const t = i / 90;
      d.step(1 / 90, { up: t < 2.5 || (t > 4 && t < 5), down: t > 3 && t < 3.6, left: t > 0.5 && t < 1.4, right: t > 1.8 && t < 2.6, brake: t > 5.2 });
      if (i % 90 === 89) out.push([d.x, d.z, d.h, d.v, d.steering].map((v) => +v.toFixed(5) + 0));
    }
    return out;
  });
}
