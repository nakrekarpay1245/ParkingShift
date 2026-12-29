// The three game modes and their course builders.
import { courses } from "./course.js";
import { RACE_TRACKS, buildRaceCourse, getRaceTrack } from "./race_tracks.js";
import { DRAG_RACES, makeDragCourse } from "./drag.js";
import { MEASURED } from "./measured.js";

export { RACE_TRACKS, buildRaceCourse, DRAG_RACES, makeDragCourse };

export const SIM_MODES = [
  { id: "park", title: "PARK", subtitle: `${courses.length} elle tasarlanmış parkur, dört bölüm.`, icon: "park" },
  { id: "race", title: "YARIŞ", subtitle: "Beş pist. Drift ile nitro topla, rakipleri geç.", icon: "trophy" },
  { id: "drag", title: "DRAG", subtitle: "On düello. Kalkışı tuttur, vitesi yeşilde at.", icon: "arrow" },
];

/** Park courses needed before each race / drag opens. Later events also need the previous one. */
export const RACE_GATE = [5, 10, 16, 22, 28];
export const DRAG_GATE = 8;

export const parksDone = (save) => save.records.filter((r) => r.stars > 0).length;
export function raceLock(save, i) {
  if (save.freeplay) return "";
  if (parksDone(save) < RACE_GATE[i]) return `${RACE_GATE[i]} park tamamla`;
  if (i > 0 && !(save.race?.[RACE_TRACKS[i - 1].id]?.stars > 0)) return "Önceki pistte podyuma çık";
  return "";
}
export function dragLock(save, i) {
  if (save.freeplay) return "";
  if (parksDone(save) < DRAG_GATE) return `${DRAG_GATE} park tamamla`;
  if (i > 0 && !(save.drag?.[DRAG_RACES[i - 1].id]?.stars > 0)) return "Önceki yarışı kazan";
  return "";
}

export function makeRaceCourse(trackId = RACE_TRACKS[0].id) {
  const def = getRaceTrack(trackId);
  const course = buildRaceCourse(def.id, def.defaultWeather, def.laps);
  course.par = MEASURED.race[def.id] || 999;
  return course;
}
