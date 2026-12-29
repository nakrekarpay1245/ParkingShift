const R = "..";
const { CARS } = await import(R + "/src/course.js");
const { effectiveCar } = await import(R + "/src/tuning.js");
const { RACE_TRACKS, makeRaceCourse } = await import(R + "/src/modes.js");
const { autoRace } = await import(R + "/src/autodrive.js");
const { RACE_REF } = await import(R + "/tests/refs.mjs");
const up = (id, l) => effectiveCar(CARS.find((c) => c.id === id), { engine: l, brake: l, tire: l, tech: 0 });
for (const t of RACE_TRACKS) {
  const c = makeRaceCourse(t.id);
  const curv = Math.max(...c.race.loop.map((p, i) => c.race.compiled.sampleAtS(p.d).curvature));
  const row = [t.id, "maxCurv=" + curv.toFixed(3)];
  for (const [id, l] of [RACE_REF[t.id], ["gt", 2], ["fantom_apex", 3]]) {
    const run = autoRace(makeRaceCourse(t.id), up(id, l));
    const rivals = run.drive.traffic.map((r) => r.lapDist / run.time);
    row.push(`${id}+${l}: t=${run.result?.time?.toFixed(1)} rank=${run.result?.rank} stars=${run.result?.stars} hits=${run.hits} vmax=${(run.drive.maxSpeedKmh/3.6).toFixed(1)}`);
  }
  console.log(row.join(" | "));
}
