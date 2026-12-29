// "The car available at that point": [car id, upgrade level]. The economy test checks each is affordable in time.
export const RACE_REF = {
  midye: ["volt", 1],
  pazar: ["nova", 1],
  testere: ["drift_s15", 1],
  gece: ["wrc_rally", 1],
  zirve: ["gt", 2],
};
export const DRAG_REF = {
  isinma: { car: ["volt", 0], margin: 1.3 },
  kalkis: { car: ["volt", 0], margin: 0.8 },
  kurye: { car: ["volt", 0], margin: 0.6 },
  uzun: { car: ["volt", 1], margin: 0.35 },
  kralice: { car: ["nova", 1], margin: 0.3 },
  nitro: { car: ["nova", 1], margin: 0.3 },
  islak: { car: ["nova", 1], margin: 0.22 },
  yokus: { car: ["nova", 1], margin: 0.18 },
  goz: { car: ["nova", 1], margin: 0.08 },
  baron: { car: ["drift_s15", 1], margin: 0.2 },
};
