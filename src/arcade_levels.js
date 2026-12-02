// 52 Dr. Driving, Dr. Parking & Multi-Mechanic Arcade courses (Bölüm 69–120)
// Designed with:
// 1) Progressive spatial expansion across 4 scale tiers (36x46m -> 88x102m)
// 2) Interleaved non-repetitive progression (no back-to-back identical mechanics)
// 3) Rich 2-to-5 mechanic combinations (balloon + elevator + gate, cargo + ramp + sweeper, etc.)

export function buildArcadeCourses(push, { laneCourse, plazaCourse }) {
  // Helper for symmetric trailer box with rear Semi-truck clearance (maxZ: 13)
  const trailerBox = (w, d) => ({
    minX: -w / 2,
    maxX: w / 2,
    minZ: -d + 13,
    maxZ: 13,
  });

  // =========================================================================
  // KADEMELİ BÜYÜME I: ORTA-GENİŞ BULVARLAR & İKİLİ KOMBOLAR (Bölüm 69–81)
  // Alanlar: 36x46m -> 46x56m
  // =========================================================================

  // 69. Geniş Bulvar Paralel (Garaj + Trafik + Ada)
  push((i) =>
    plazaCourse(i, {
      name: "Geniş Bulvar Paralel",
      diff: 1,
      mech: "garage",
      w: 36,
      d: 46,
      goal: { x: 10.5, z: -24.5, h: Math.PI, width: 4.0, length: 7.5, y: 0 },
      parkedCars: [
        { x: 10.5, z: -17.0, h: Math.PI, model: "nova", color: "#5e7488" },
        { x: 10.5, z: -32.0, h: Math.PI, model: "volt", color: "#9c524b" },
        { x: -10.5, z: -19.0, h: Math.PI, model: "togg_t10x", color: "#3d6b7c" },
        { x: -10.5, z: -28.5, h: Math.PI, model: "retro", color: "#587860" },
      ],
      traffic: [
        {
          id: "tr1",
          model: "taxi",
          color: "#f2c12e",
          path: [
            { x: -3.8, z: -36 },
            { x: -3.8, z: -8 },
          ],
          speed: 4.3,
          phase: 0.2,
        },
      ],
      obstacles: [
        { x: 0, z: -16, w: 1.8, l: 8.5, h: 0.9, color: "#4e5959" },
        { x: 14.5, z: -24.5, w: 1.4, l: 26, h: 0.9, color: "#4e5959" },
      ],
      hint: "Orta refüj ve akan taksi şeridinin ötesindeki sağ kaldırım cebine paralel park et.",
    }),
  );

  // 70. Avlu Balon & Kapı (Balon + Kapı + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Avlu Balon & Kapı",
      diff: 1,
      mech: "balloon",
      w: 38,
      d: 48,
      goal: { x: 0, z: -35.5, h: Math.PI, width: 4.4, length: 7.6, y: 0 },
      balloons: {
        target: 4,
        maxActive: 2,
        windX: 0,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -14, maxX: 14, minZ: -21, maxZ: -6 },
      },
      coinPickups: [
        { id: "c1", x: -10.5, z: -14 },
        { id: "c2", x: 10.5, z: -14 },
      ],
      gates: [
        { id: "g1", x1: -5.6, z1: -26.5, x2: 5.6, z2: -26.5, color: "#9ee035" },
      ],
      obstacles: [
        { x: -12.2, z: -26.5, w: 12.6, l: 1.2, h: 1.6 },
        { x: 12.2, z: -26.5, w: 12.6, l: 1.2, h: 1.6 },
      ],
      hint: "Ön avluda 4 balonu ve 2 jetonu topla; yeşil bariyer açılınca arka alana park et.",
    }),
  );

  // 71. Eko Bulvar Süzülüş (Yakıt Sınırı + Turbo + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Eko Bulvar Süzülüş",
      diff: 1,
      mech: "constraint",
      fuelLimit: 88,
      fuelDrainRate: 13,
      w: 38,
      d: 48,
      goal: { x: 8.5, z: -35.5, h: Math.PI, width: 4.2, length: 7.6, y: 0 },
      boostPads: [
        { x: 0, z: -11.5, w: 4.0, l: 4.6, dirX: 0, dirZ: -1, power: 11.5 },
      ],
      coinPickups: [
        { id: "c1", x: 0, z: -19.5 },
        { id: "c2", x: 8.5, z: -27.0 },
      ],
      obstacles: [
        { x: -7.5, z: -20, w: 5.2, l: 2.2, h: 1.5 },
        { x: 1.5, z: -30, w: 4.8, l: 2.0, h: 1.5 },
      ],
      hint: "Yeşil hız şeridinden faydalanıp gazı kes; süzülerek 2 jetonu topla ve minimum yakıtla park et.",
    }),
  );

  // 72. Garajlı Teras Asansör (Asansör + Şalter + Komşu Araçlar)
  push((i) =>
    plazaCourse(i, {
      name: "Garajlı Teras Asansör",
      diff: 2,
      mech: "elevator",
      w: 40,
      d: 50,
      goal: { x: 0, z: -38.5, h: Math.PI, width: 4.4, length: 7.6, y: 3.2 },
      buttons: [
        { id: "b1", x: -10.5, z: -9.5, r: 1.65, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -5.2, z1: -14.5, x2: 5.2, z2: -14.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -12.5, z: -14.5, w: 14.0, l: 1.1, h: 1.5 },
        { x: 12.5, z: -14.5, w: 14.0, l: 1.1, h: 1.5 },
      ],
      parkedCars: [
        { x: 10.5, z: -9.5, h: -Math.PI / 2, model: "pickup", color: "#4d6b56" },
        { x: -14.0, z: -9.5, h: Math.PI / 2, model: "van", color: "#bfc5bc" },
      ],
      elevators: [
        { id: "e1", x: 0, z: -21.5, w: 5.2, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -9.5, maxX: 9.5, minZ: -43.5, maxZ: -25.4, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "Soldaki şalterle bariyeri kaldır, asansörle 2. kata yükselip üst terasa park et.",
    }),
  );

  // 73. Karpuz & Kasisli Avlu (Karpuz + Kasis + Balıksırtı)
  push((i) =>
    plazaCourse(i, {
      name: "Karpuz & Kasisli Avlu",
      diff: 1,
      mech: "cargo",
      w: 40,
      d: 50,
      goal: { x: -9.5, z: -36.5, h: Math.PI, width: 4.3, length: 7.6, y: 0 },
      cargo: { count: 15, minKeep: 7 },
      bumps: [
        { x: 0, z: -11.5, w: 16, l: 1.3, h: 0.22 },
        { x: -9.5, z: -24.5, w: 14, l: 1.3, h: 0.22 },
      ],
      parkedCars: [
        { x: -13.5, z: -36.5, h: Math.PI, model: "tractor", color: "#4b8c4f" },
        { x: -5.5, z: -36.5, h: Math.PI, model: "pickup", color: "#526e5c" },
      ],
      obstacles: [
        { x: 6.5, z: -19.5, w: 6.2, l: 3.0, h: 1.6 },
      ],
      hint: "Sarı kasislerden yavaş geçerek çatıdaki karpuzları koru ve traktörlerin yanındaki cebe otur.",
    }),
  );

  // 74. Turbo Rampa & Jeton (Rampa + Turbo + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Turbo Rampa & Jeton",
      diff: 2,
      mech: "arcade",
      w: 42,
      d: 52,
      goal: { x: 0, z: -40.5, h: Math.PI, width: 4.6, length: 8.0, y: 2.0 },
      boostPads: [
        { x: 0, z: -11.0, w: 4.2, l: 4.6, dirX: 0, dirZ: -1, power: 13.0 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -21.5, w: 6.4, l: 6.8, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -11.5, maxX: 11.5, minZ: -45.5, maxZ: -24.9, y: 2.0, rails: true, entranceSide: "south" },
      ],
      coinPickups: [
        { id: "c1", x: 0, z: -16.5 },
        { id: "c2", x: 0, z: -30.5 },
      ],
      hint: "Turbo şeritten aldığın ivmeyle ilk jetonu kap, rampayı çıkıp üst kattaki ikinci jetonla park et.",
    }),
  );

  // 75. 28s Yıkama & Cep Blitz (Süre + Yıkama + Dr. Park)
  push((i) =>
    plazaCourse(i, {
      name: "28s Yıkama & Cep Blitz",
      diff: 2,
      mech: "blitz",
      timeLimit: 28,
      w: 42,
      d: 52,
      goal: { x: 10.5, z: -36.5, h: Math.PI, width: 4.1, length: 7.5, y: 0 },
      washZone: { x: -8.5, z: -14.5, w: 4.8, l: 6.4 },
      obstacles: [
        { x: -12.0, z: -14.5, w: 1.0, l: 6.4, h: 2.4, color: "#4e7a9e" },
        { x: -5.0, z: -14.5, w: 1.0, l: 6.4, h: 2.4, color: "#4e7a9e" },
        { x: 0, z: -26.0, w: 4.4, l: 2.4, h: 1.6 },
      ],
      parkedCars: [
        { x: 6.6, z: -36.5, h: Math.PI, model: "togg_t10f", color: "#3c5f70" },
        { x: 14.4, z: -36.5, h: Math.PI, model: "gt", color: "#b54236" },
      ],
      hint: "28 saniye bitmeden önce soldaki yıkama tünelinden geç, sonra sağdaki iki aracın arasına dal!",
    }),
  );

  // 76. Üç Şerit & Yağ Kavşağı (Trafik + Yağ + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Üç Şerit & Yağ Kavşağı",
      diff: 2,
      mech: "traffic",
      w: 42,
      d: 54,
      goal: { x: 0, z: -42.0, h: Math.PI, width: 4.2, length: 7.5, y: 0 },
      traffic: [
        { id: "t1", model: "taxi", color: "#f2c12e", path: [{ x: -17, z: -12 }, { x: 17, z: -12 }], speed: 4.6, phase: 0.1 },
        { id: "t2", model: "bus", color: "#3c8c78", path: [{ x: 17, z: -21 }, { x: -17, z: -21 }], speed: 3.9, phase: 0.45 },
        { id: "t3", model: "muscle", color: "#4368b8", path: [{ x: -17, z: -30 }, { x: 17, z: -30 }], speed: 5.0, phase: 0.75 },
      ],
      oilPatches: [
        { x: -3.2, z: -16.5, r: 2.6 },
        { x: 3.4, z: -25.5, r: 2.6 },
      ],
      coinPickups: [
        { id: "c1", x: 6.5, z: -16.5 },
        { id: "c2", x: -6.5, z: -25.5 },
      ],
      hint: "Akan üç trafik şeridini ve yağ birikintilerini kollayarak 2 jetonu al ve kuzey cebe yerleş.",
    }),
  );

  // 77. Fren Arızası & Jeton Şikanı (Frensiz + Jeton + Komşu Araçlar)
  push((i) =>
    plazaCourse(i, {
      name: "Frensiz Jeton Şikanı",
      diff: 2,
      mech: "constraint",
      noBrakes: true,
      w: 44,
      d: 52,
      goal: { x: 0, z: -39.5, h: Math.PI, width: 4.3, length: 7.8, y: 0 },
      coinPickups: [
        { id: "c1", x: -7.0, z: -14.5 },
        { id: "c2", x: 7.0, z: -24.5 },
      ],
      parkedCars: [
        { x: -4.1, z: -39.5, h: Math.PI, model: "nova", color: "#687a82" },
        { x: 4.1, z: -39.5, h: Math.PI, model: "volt", color: "#9c524b" },
      ],
      cones: [
        { x: 0, z: -14.5 },
        { x: 0, z: -24.5 },
        { x: -4.8, z: -31.5 },
        { x: 4.8, z: -31.5 },
      ],
      hint: "Fren çalışmıyor! S-çizgisindeki jetonları topladıktan sonra gazı bırakıp süzülerek cebe gir.",
    }),
  );

  // 78. Gece AVM Kanadı (Gece + Şalter + Geri Park)
  push((i) =>
    plazaCourse(i, {
      name: "Gece AVM Kanadı",
      diff: 2,
      mech: "garage",
      weather: "night",
      reverse: true,
      w: 44,
      d: 54,
      goal: { x: 11.5, z: -34.0, h: Math.PI / 2, width: 4.1, length: 7.5, y: 0 },
      buttons: [
        { id: "b1", x: -11.5, z: -12.5, r: 1.65, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -5.4, z1: -20.5, x2: 5.4, z2: -20.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -13.6, z: -20.5, w: 15.8, l: 1.1, h: 1.5 },
        { x: 13.6, z: -20.5, w: 15.8, l: 1.1, h: 1.5 },
        { x: -2.0, z: -34.0, w: 1.4, l: 1.4, h: 2.4, round: true },
      ],
      parkedCars: [
        { x: 11.5, z: -28.6, h: Math.PI / 2, model: "suv_lux", color: "#3e4852" },
        { x: 11.5, z: -39.4, h: Math.PI / 2, model: "gt", color: "#b54236" },
        { x: -11.5, z: -34.0, h: -Math.PI / 2, model: "taxi", color: "#d4a638" },
      ],
      hint: "Farlarını yak (L), soldaki düğmeyle AVM kapısını aç ve sağdaki cebe geri viteste otur.",
    }),
  );

  // 79. Bant & Balon Meydanı (Yürüyen Bant + Balon + Koni)
  push((i) =>
    plazaCourse(i, {
      name: "Bant & Balon Meydanı",
      diff: 2,
      mech: "special",
      w: 44,
      d: 56,
      goal: { x: 0, z: -43.0, h: Math.PI, width: 4.4, length: 7.6, y: 0 },
      conveyors: [
        { x: 0, z: -15.5, w: 16, l: 5.2, fx: 2.5, fz: 0 },
        { x: 0, z: -28.5, w: 16, l: 5.2, fx: -2.5, fz: 0 },
      ],
      balloons: {
        target: 4,
        maxActive: 3,
        windX: 0.35,
        windZ: 0,
        area: { minX: -16, maxX: 16, minZ: -35, maxZ: -8 },
      },
      obstacles: [
        { x: -13.0, z: -22.0, w: 4.4, l: 2.6, h: 1.6 },
        { x: 13.0, z: -22.0, w: 4.4, l: 2.6, h: 1.6 },
      ],
      hint: "Yatay yürüyen bantların itişini dengeleyerek 4 balonu yakala ve kuzey çıkışına park et.",
    }),
  );

  // 80. Döner Asansör & Karpuz (Asansör + Karpuz + Kasis)
  push((i) =>
    plazaCourse(i, {
      name: "Döner Asansör & Karpuz",
      diff: 2,
      mech: "elevator",
      w: 46,
      d: 56,
      goal: { x: 14.5, z: -26.0, h: Math.PI / 2, width: 4.4, length: 7.6, y: 3.2 },
      cargo: { count: 15, minKeep: 8 },
      bumps: [
        { x: 0, z: -10.5, w: 14, l: 1.3, h: 0.18 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -26.0, w: 5.2, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: -90 },
      ],
      decks: [
        { minX: 3.9, maxX: 20.5, minZ: -33.0, maxZ: -19.0, y: 3.2, rails: true, entranceSide: "west" },
      ],
      parkedCars: [
        { x: -12.0, z: -18.5, h: Math.PI, model: "van", color: "#bfc5bc" },
        { x: -12.0, z: -29.0, h: Math.PI, model: "pickup", color: "#4d6759" },
      ],
      hint: "Kasisten sarsmadan geç, döner asansörle sağa dönüp üst kattaki cebe en az 8 karpuzla yerleş.",
    }),
  );

  // 81. Balon + Asansör + Kapı (İlk Büyük Üçlü Karma!)
  push((i) =>
    plazaCourse(i, {
      name: "Balon, Kapı & Asansör",
      diff: 2,
      mech: "combo",
      w: 46,
      d: 56,
      goal: { x: 0, z: -44.0, h: Math.PI, width: 4.4, length: 7.6, y: 3.2 },
      balloons: {
        target: 4,
        maxActive: 2,
        windX: 0,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -16, maxX: 16, minZ: -18, maxZ: -5 },
      },
      gates: [
        { id: "g1", x1: -5.4, z1: -21.5, x2: 5.4, z2: -21.5, color: "#9ee035" },
      ],
      obstacles: [
        { x: -13.8, z: -21.5, w: 16.2, l: 1.2, h: 1.6 },
        { x: 13.8, z: -21.5, w: 16.2, l: 1.2, h: 1.6 },
      ],
      coinPickups: [
        { id: "c1", x: -11.0, z: -13.0 },
        { id: "c2", x: 11.0, z: -13.0 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -28.0, w: 5.2, l: 7.8, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -9.5, maxX: 9.5, minZ: -48.5, maxZ: -31.9, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "Önce avluda 4 balon ve 2 jetonu topla; açılan kapıdan asansöre binip üst terasa park et!",
    }),
  );

  // =========================================================================
  // KADEMELİ BÜYÜME II: GENİŞ TİCARİ KAMPÜSLER & 3'LÜ KOMBOLAR (Bölüm 82–94)
  // Alanlar: 48x58m -> 60x70m
  // =========================================================================

  // 82. Süpürge & Yağlı Paralel (Süpürge + Yağ + Jeton + Komşu Cep)
  push((i) =>
    plazaCourse(i, {
      name: "Süpürge & Yağlı Cep",
      diff: 2,
      mech: "arcade",
      w: 48,
      d: 58,
      goal: { x: 14.5, z: -38.5, h: Math.PI, width: 4.1, length: 7.5, y: 0 },
      sweepers: [
        { x: -4.0, z: -15.5, len: 7.2, speed: 1.4, phase: 0 },
        { x: 4.0, z: -27.5, len: 7.2, speed: -1.5, phase: 1.1 },
      ],
      oilPatches: [
        { x: 5.5, z: -15.5, r: 2.8 },
        { x: 8.5, z: -35.5, r: 2.7 },
      ],
      coinPickups: [
        { id: "c1", x: -12.5, z: -15.5 },
        { id: "c2", x: 0, z: -21.5 },
        { id: "c3", x: -12.5, z: -34.5 },
      ],
      parkedCars: [
        { x: 14.5, z: -31.2, h: Math.PI, model: "togg_t10x", color: "#3d6a7c" },
        { x: 14.5, z: -45.8, h: Math.PI, model: "suv_lux", color: "#414a54" },
      ],
      hint: "Dönen süpürgelerden ve yağ birikintilerinden kaçarak 3 jetonu topla ve paralel cebe yerleş.",
    }),
  );

  // 83. VIP Kahve & Oto Yıkama (VIP + Yıkama + Kasis + Dr. Park)
  push((i) =>
    plazaCourse(i, {
      name: "VIP Yıkama & Kasis",
      diff: 2,
      mech: "constraint",
      vipSmooth: true,
      w: 50,
      d: 60,
      goal: { x: -13.0, z: -45.0, h: Math.PI, width: 4.3, length: 7.6, y: 0 },
      washZone: { x: 10.5, z: -21.5, w: 5.0, l: 6.8 },
      bumps: [
        { x: 0, z: -11.0, w: 20, l: 1.3, h: 0.15 },
        { x: -6.5, z: -32.0, w: 18, l: 1.3, h: 0.15 },
      ],
      obstacles: [
        { x: 6.8, z: -21.5, w: 1.0, l: 6.8, h: 2.4, color: "#4e7a9e" },
        { x: 14.2, z: -21.5, w: 1.0, l: 6.8, h: 2.4, color: "#4e7a9e" },
      ],
      parkedCars: [
        { x: -17.0, z: -45.0, h: Math.PI, model: "limo", color: "#2d3438" },
        { x: -9.0, z: -45.0, h: Math.PI, model: "suv_lux", color: "#48515c" },
      ],
      hint: "Kahveyi dökmeden kasislerden süzül, sağdaki yıkama tünelinden geçip limuzin yanına park et.",
    }),
  );

  // 84. Büyük Kavşak & Çift Şalter (Trafik + 2x Şalter/Kapı + Adalar)
  push((i) =>
    plazaCourse(i, {
      name: "Kavşak & Çift Şalter",
      diff: 2,
      mech: "traffic",
      w: 50,
      d: 62,
      goal: { x: 0, z: -48.5, h: Math.PI, width: 4.3, length: 7.6, y: 0 },
      buttons: [
        { id: "b1", x: -15.5, z: -14.0, r: 1.75, target: "g1", color: "#f5c542" },
        { id: "b2", x: 15.5, z: -31.5, r: 1.75, target: "g2", color: "#58d4ff" },
      ],
      gates: [
        { id: "g1", x1: -6.0, z1: -21.5, x2: 6.0, z2: -21.5, color: "#f5a623" },
        { id: "g2", x1: -6.0, z1: -39.5, x2: 6.0, z2: -39.5, color: "#58d4ff" },
      ],
      obstacles: [
        { x: -15.2, z: -21.5, w: 17.6, l: 1.2, h: 1.6 },
        { x: 15.2, z: -21.5, w: 17.6, l: 1.2, h: 1.6 },
        { x: -15.2, z: -39.5, w: 17.6, l: 1.2, h: 1.6 },
        { x: 15.2, z: -39.5, w: 17.6, l: 1.2, h: 1.6 },
      ],
      traffic: [
        { id: "t1", model: "taxi", color: "#f2c12e", path: [{ x: -20, z: -10.5 }, { x: 20, z: -10.5 }], speed: 4.7, phase: 0.15 },
        { id: "t2", model: "van", color: "#dfe6e2", path: [{ x: 20, z: -28.0 }, { x: -20, z: -28.0 }], speed: 4.4, phase: 0.5 },
        { id: "t3", model: "police", color: "#f0f3f0", path: [{ x: -20, z: -44.0 }, { x: 20, z: -44.0 }], speed: 4.8, phase: 0.8 },
      ],
      hint: "Akan trafik şeritlerini kollayarak önce sol sarı, sonra sağ mavi şaltere bas ve kuzey cebe ulaş.",
    }),
  );

  // 85. Rüzgârlı Liman Balonları (Balon + Rüzgar + Konteynerler + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Rüzgârlı Liman Balonları",
      diff: 2,
      mech: "balloon",
      w: 52,
      d: 62,
      goal: { x: 14.5, z: -46.5, h: Math.PI, width: 4.5, length: 7.7, y: 0 },
      balloons: {
        target: 5,
        maxActive: 3,
        windX: 0.8,
        windZ: 0.2,
        area: { minX: -20, maxX: 20, minZ: -40, maxZ: -8 },
      },
      coinPickups: [
        { id: "c1", x: -15.0, z: -19.0 },
        { id: "c2", x: 15.0, z: -24.0 },
        { id: "c3", x: -4.0, z: -36.0 },
      ],
      obstacles: [
        { x: -9.5, z: -18.0, w: 3.0, l: 7.6, h: 2.5, color: "#4c656b" },
        { x: 9.5, z: -24.0, w: 3.0, l: 7.6, h: 2.5, color: "#92745c" },
        { x: -11.0, z: -35.0, w: 7.5, l: 2.8, h: 2.5, color: "#4c656b" },
      ],
      parkedCars: [
        { x: 18.5, z: -46.5, h: Math.PI, model: "pickup", color: "#526e5c" },
        { x: 10.5, z: -46.5, h: Math.PI, model: "forklift", color: "#f5a623" },
      ],
      hint: "Rüzgârın savurduğu 5 balonu ve 3 jetonu konteynerler arasından topla, sağdaki rıhtım cebine gir.",
    }),
  );

  // 86. Tek Hata: AVM Çıkışı (Tek Hata + Süpürge + Jeton + Komşular)
  push((i) =>
    plazaCourse(i, {
      name: "Tek Hata: AVM Çıkışı",
      diff: 2,
      mech: "blitz",
      oneHit: true,
      w: 52,
      d: 64,
      goal: { x: -14.5, z: -48.5, h: Math.PI, width: 4.1, length: 7.5, y: 0 },
      sweepers: [
        { x: 0, z: -26.5, len: 7.4, speed: 1.45, minAng: -0.8, maxAng: 0.8 },
      ],
      coinPickups: [
        { id: "c1", x: -11.0, z: -15.5 },
        { id: "c2", x: 11.0, z: -22.5 },
        { id: "c3", x: 0, z: -37.5 },
      ],
      parkedCars: [
        { x: -5.0, z: -11.5, h: Math.PI / 2, model: "nova", color: "#687a82" },
        { x: 6.5, z: -18.5, h: -Math.PI / 2, model: "van", color: "#bfc5bc" },
        { x: -18.2, z: -48.5, h: Math.PI, model: "gt", color: "#b54236" },
        { x: -10.8, z: -48.5, h: Math.PI, model: "volt", color: "#657d5c" },
      ],
      obstacles: [
        { x: -14.5, z: -26.5, w: 14.0, l: 1.4, h: 1.6 },
        { x: 14.5, z: -26.5, w: 14.0, l: 1.4, h: 1.6 },
      ],
      hint: "Tek can hakkıyla AVM araçlarını sıyırma! 3 jetonu al, kapanı bekle ve sol cebe sıfır hatayla gir.",
    }),
  );

  // 87. Köprü Boşluğu & Süpürge (Rampa + Köprü + Turbo + Süpürge + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Köprü Atlayışı & Kapan",
      diff: 2,
      mech: "ramp",
      w: 54,
      d: 64,
      goal: { x: 0, z: -51.5, h: Math.PI, width: 4.8, length: 8.2, y: 2.0 },
      boostPads: [
        { x: 0, z: -17.5, w: 4.2, l: 4.6, dirX: 0, dirZ: -1, power: 13.5 },
      ],
      sweepers: [
        { x: 0, z: -10.5, len: 6.2, speed: 1.5, minAng: -0.75, maxAng: 0.75 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -25.0, w: 6.2, l: 6.4, fromY: 0, toY: 2.4, dir: -1 },
      ],
      decks: [
        { minX: -12.0, maxX: 12.0, minZ: -56.5, maxZ: -31.4, y: 2.0, rails: true, entranceSide: "south" },
      ],
      coinPickups: [
        { id: "c1", x: 0, z: -38.0 },
      ],
      obstacles: [
        { x: -13.0, z: -10.5, w: 13.0, l: 1.4, h: 1.6 },
        { x: 13.0, z: -10.5, w: 13.0, l: 1.4, h: 1.6 },
      ],
      hint: "Süpürge bariyeri açılınca turbo şeride gir, rampadan 3 metrelik boşluğu atlayıp köprüye in!",
    }),
  );

  // 88. Römork Şehir Avlusu (Römork + Şalter + Kapı + Komşular)
  push((i) =>
    plazaCourse(i, {
      name: "Römork Şehir Avlusu",
      diff: 2,
      mech: "trailer",
      w: 54,
      d: 66,
      box: trailerBox(54, 66),
      goal: { x: 11.5, z: -43.5, h: Math.PI, width: 5.2, length: 14.8, y: 0 },
      trailer: { length: 4.5, width: 2.0, wheelbase: 3.2, color: "#4e6d82" },
      buttons: [
        { id: "b1", x: -14.5, z: -14.0, r: 1.8, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -6.2, z1: -24.5, x2: 6.2, z2: -24.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -16.5, z: -24.5, w: 19.0, l: 1.2, h: 1.6 },
        { x: 16.5, z: -24.5, w: 19.0, l: 1.2, h: 1.6 },
      ],
      parkedCars: [
        { x: 6.2, z: -43.5, h: Math.PI, model: "truck", color: "#526e5c" },
        { x: 16.8, z: -43.5, h: Math.PI, model: "van", color: "#bfc5bc" },
      ],
      hint: "Uzun römorkla sol şaltere geniş dönüp dokun, kapıdan geçip kamyonların arasına yerleş.",
    }),
  );

  // 89. Çift Rampa Karpuz Seferi (Karpuz Yükleme + Çift Rampa + Kasis)
  push((i) =>
    plazaCourse(i, {
      name: "Çift Rampa Karpuz",
      diff: 2,
      mech: "cargo",
      w: 56,
      d: 66,
      goal: { x: 0, z: -53.5, h: Math.PI, width: 4.8, length: 8.2, y: 3.2 },
      cargo: {
        count: 15,
        minKeep: 7,
        startsEmpty: true,
        pickup: { x: -14.5, z: -10.5, r: 2.6 },
      },
      bumps: [
        { x: -7.5, z: -16.5, w: 10, l: 1.2, h: 0.18 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -24.5, w: 6.4, l: 6.0, fromY: 0, toY: 1.6, dir: -1 },
        { id: "r2", x: 0, z: -38.5, w: 6.4, l: 6.0, fromY: 1.6, toY: 3.2, dir: -1 },
      ],
      decks: [
        { minX: -9.5, maxX: 9.5, minZ: -35.5, maxZ: -27.5, y: 1.6, rails: true, entranceSide: "bothZ" },
        { minX: -11.0, maxX: 11.0, minZ: -58.5, maxZ: -41.5, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "Önce sol yükleme noktasından karpuzları al, iki kademeli rampayı dengeli çıkıp çatıya park et.",
    }),
  );

  // 90. Feribot + Balon + Kapı (Feribot + Balon + Bariyer)
  push((i) =>
    plazaCourse(i, {
      name: "Feribot, Balon & Kapı",
      diff: 2,
      mech: "special",
      w: 56,
      d: 68,
      water: { minZ: -38.0, maxZ: -22.0 },
      goal: { x: 0, z: -55.0, h: Math.PI, width: 4.5, length: 7.8, y: 0 },
      balloons: {
        target: 4,
        maxActive: 2,
        windX: 0,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -20, maxX: 20, minZ: -18.5, maxZ: -6 },
      },
      ferries: [
        { id: "f1", x1: 0, z1: -26.5, x2: 0, z2: -33.5, w: 6.6, l: 8.6, speed: 2.5 },
      ],
      gates: [
        { id: "g1", x1: -6.0, z1: -44.5, x2: 6.0, z2: -44.5, color: "#9ee035" },
      ],
      obstacles: [
        { x: -16.5, z: -44.5, w: 20.0, l: 1.2, h: 1.6 },
        { x: 16.5, z: -44.5, w: 20.0, l: 1.2, h: 1.6 },
      ],
      hint: "Güney iskelede 4 balonu yakalayarak karşı kıyı kapısını aç, sonra feribotla karşıya geç!",
    }),
  );

  // 91. Eko Yakıt + Frensiz Süzülüş (Frensiz + Yakıt + Turbo + Süpürge + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Eko & Frensiz Dev Pist",
      diff: 2,
      mech: "constraint",
      noBrakes: true,
      fuelLimit: 105,
      fuelDrainRate: 13,
      w: 58,
      d: 68,
      goal: { x: 0, z: -54.5, h: Math.PI, width: 4.6, length: 8.2, y: 0 },
      boostPads: [
        { x: 0, z: -12.0, w: 4.2, l: 4.6, dirX: 0, dirZ: -1, power: 11.0 },
      ],
      sweepers: [
        { x: 0, z: -28.0, len: 7.4, speed: 1.35, minAng: -0.75, maxAng: 0.75 },
      ],
      coinPickups: [
        { id: "c1", x: 0, z: -20.0 },
        { id: "c2", x: -6.5, z: -37.5 },
        { id: "c3", x: 6.5, z: -37.5 },
      ],
      cones: [
        { x: -6.0, z: -47.0 },
        { x: 6.0, z: -47.0 },
      ],
      hint: "Hem yakıt kısıtlı hem fren arızalı! Turbo pad ile hızlan, boşta süzülüp 3 jetonla cebe gir.",
    }),
  );

  // 92. Dev Katlı Çapraz Park (Dr. Park Kalabalık + Süpürge + Şalter + Geri)
  push((i) =>
    plazaCourse(i, {
      name: "Kalabalık Çapraz Garaj",
      diff: 2,
      mech: "garage",
      reverse: true,
      w: 58,
      d: 70,
      goal: { x: 14.5, z: -42.5, h: -Math.PI * 0.75, width: 4.2, length: 7.6, y: 0 },
      buttons: [
        { id: "b1", x: -16.5, z: -14.0, r: 1.75, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -6.0, z1: -23.5, x2: 6.0, z2: -23.5, color: "#f5a623" },
      ],
      sweepers: [
        { x: 0, z: -33.5, len: 7.2, speed: 1.45, slideX: 9.0, ang: Math.PI / 2, phase: 0 },
      ],
      obstacles: [
        { x: -17.0, z: -23.5, w: 21.0, l: 1.2, h: 1.6 },
        { x: 17.0, z: -23.5, w: 21.0, l: 1.2, h: 1.6 },
      ],
      parkedCars: [
        { x: 14.5, z: -35.5, h: -Math.PI * 0.75, model: "volt", color: "#657d5c" },
        { x: 14.5, z: -49.5, h: -Math.PI * 0.75, model: "gt", color: "#b54236" },
        { x: -14.5, z: -35.5, h: Math.PI * 0.75, model: "nova", color: "#687a82" },
        { x: -14.5, z: -42.5, h: Math.PI * 0.75, model: "togg_t10x", color: "#3d6a7c" },
        { x: -14.5, z: -49.5, h: Math.PI * 0.75, model: "retro", color: "#a16448" },
        { x: 10.5, z: -12.0, h: Math.PI, model: "van", color: "#bfc5bc" },
      ],
      hint: "Düğmeyle kapıyı aç, kayar süpürgeyi atlat ve 45° balıksırtı sıradaki boş cebe geri yerleş.",
    }),
  );

  // 93. Çift Asansör + Süpürge (2x Asansör + 2x Teras + Süpürge + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Kule Çift Asansör",
      diff: 2,
      mech: "elevator",
      w: 60,
      d: 70,
      goal: { x: 0, z: -56.5, h: Math.PI, width: 4.5, length: 7.8, y: 5.8 },
      sweepers: [
        { x: 0, z: -10.5, len: 6.8, speed: 1.4, minAng: -0.75, maxAng: 0.75 },
      ],
      coinPickups: [
        { id: "c1", x: -11.5, z: -16.0 },
        { id: "c2", x: 11.5, z: -16.0 },
        { id: "c3", x: 0, z: -33.5 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -24.5, w: 5.2, l: 7.8, fromY: 0, toY: 2.9, rotateDeg: 0 },
        { id: "e2", x: 0, z: -41.5, w: 5.2, l: 7.8, fromY: 2.9, toY: 5.8, rotateDeg: 0 },
      ],
      decks: [
        { minX: -9.5, maxX: 9.5, minZ: -37.6, maxZ: -28.4, y: 2.9, rails: true, entranceSide: "bothZ" },
        { minX: -11.0, maxX: 11.0, minZ: -61.5, maxZ: -45.4, y: 5.8, rails: true, entranceSide: "south" },
      ],
      obstacles: [
        { x: -15.5, z: -10.5, w: 17.0, l: 1.2, h: 1.6 },
        { x: 15.5, z: -10.5, w: 17.0, l: 1.2, h: 1.6 },
      ],
      hint: "Süpürge geçidinden geçip alt jetonları al; iki asansörle 5.8 m çatı katına tırman!",
    }),
  );

  // 94. Balon + Karpuz + Trafik (Trafik + Karpuz + Balon + Kasis)
  push((i) =>
    plazaCourse(i, {
      name: "Balon, Karpuz & Trafik",
      diff: 2,
      mech: "combo",
      w: 60,
      d: 70,
      goal: { x: 0, z: -56.0, h: Math.PI, width: 4.5, length: 7.8, y: 0 },
      cargo: { count: 15, minKeep: 7 },
      balloons: {
        target: 4,
        maxActive: 3,
        windX: 0,
        windZ: 0,
        area: { minX: -22, maxX: 22, minZ: -42, maxZ: -12 },
      },
      bumps: [
        { x: 0, z: -10.0, w: 22, l: 1.3, h: 0.16 },
        { x: 0, z: -46.0, w: 22, l: 1.3, h: 0.16 },
      ],
      traffic: [
        { id: "t1", model: "tractor", color: "#4ca64c", path: [{ x: -24, z: -22 }, { x: 24, z: -22 }], speed: 3.6, phase: 0.15 },
        { id: "t2", model: "pickup", color: "#4f7058", path: [{ x: 24, z: -34 }, { x: -24, z: -34 }], speed: 4.3, phase: 0.65 },
      ],
      hint: "Akan traktör ve pikaba çarpmadan kasislerden yumuşak geç, 4 balon toplayıp karpuzlarla park et!",
    }),
  );

  // =========================================================================
  // KADEMELİ BÜYÜME III: DEV ENDÜSTRİYEL SAHALAR & 3-4'LÜ KOMBOLAR (Bölüm 95–107)
  // Alanlar: 62x72m -> 72x84m
  // =========================================================================

  // 95. Turbo Rampa 38s Blitz (Süre + Turbo + Süpürge + Rampa + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Turbo Rampa 38s Blitz",
      diff: 2,
      mech: "blitz",
      timeLimit: 38,
      w: 62,
      d: 72,
      goal: { x: 0, z: -57.5, h: Math.PI, width: 4.8, length: 8.2, y: 2.0 },
      boostPads: [
        { x: -10.5, z: -14.0, w: 4.0, l: 4.8, dirX: 0, dirZ: -1, power: 13.5 },
        { x: 10.5, z: -14.0, w: 4.0, l: 4.8, dirX: 0, dirZ: -1, power: 13.5 },
      ],
      sweepers: [
        { x: 0, z: -24.5, len: 7.4, speed: 1.6, minAng: -0.8, maxAng: 0.8 },
      ],
      coinPickups: [
        { id: "c1", x: -10.5, z: -22.5 },
        { id: "c2", x: 10.5, z: -22.5 },
        { id: "c3", x: 0, z: -45.5 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -34.0, w: 6.4, l: 6.8, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -12.0, maxX: 12.0, minZ: -62.5, maxZ: -37.4, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "38 saniyede turbo şeritlerden fırlayıp 3 jetonu kap, süpürgeyi atlat ve rampadan podyuma park et!",
    }),
  );

  // 96. Sisli Liman & Devriye (Sis + Trafik + Şalter + Jeton + Komşu Cep)
  push((i) =>
    plazaCourse(i, {
      name: "Sisli Liman Devriyesi",
      diff: 3,
      mech: "weather",
      weather: "fog",
      w: 62,
      d: 74,
      goal: { x: 14.5, z: -56.5, h: Math.PI, width: 4.2, length: 7.6, y: 0 },
      buttons: [
        { id: "b1", x: -18.5, z: -18.5, r: 1.8, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -6.2, z1: -32.0, x2: 6.2, z2: -32.0, color: "#e6a23c" },
      ],
      obstacles: [
        { x: -18.0, z: -32.0, w: 22.0, l: 1.2, h: 1.6 },
        { x: 18.0, z: -32.0, w: 22.0, l: 1.2, h: 1.6 },
        { x: 10.5, z: -16.5, w: 5.5, l: 2.8, h: 2.0, color: "#4c656b" },
      ],
      traffic: [
        { id: "t1", model: "police", color: "#f0f3f0", path: [{ x: -24, z: -24.5 }, { x: 24, z: -24.5 }], speed: 4.8, phase: 0.2 },
        { id: "t2", model: "forklift", color: "#f5a623", path: [{ x: 24, z: -42.5 }, { x: -24, z: -42.5 }], speed: 3.8, phase: 0.7 },
      ],
      coinPickups: [
        { id: "c1", x: 14.5, z: -24.5 },
        { id: "c2", x: -14.5, z: -42.5 },
        { id: "c3", x: 0, z: -50.5 },
      ],
      parkedCars: [
        { x: 10.4, z: -56.5, h: Math.PI, model: "pickup", color: "#4e6d5b" },
        { x: 18.6, z: -56.5, h: Math.PI, model: "van", color: "#bfc5bc" },
      ],
      hint: "Yoğun liman sisinde devriye ve forklifti bekle, sol şalteri açıp 3 jetonla rıhtıma park et.",
    }),
  );

  // 97. Balon + Asansör + Çift Bariyer (Balon -> Kapı 1 + Şalter -> Kapı 2 + Dönerli Asansör + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Balon, Şalter & Asansör",
      diff: 3,
      mech: "combo",
      w: 64,
      d: 74,
      goal: { x: 18.5, z: -47.5, h: Math.PI / 2, width: 4.5, length: 7.8, y: 3.2 },
      balloons: {
        target: 5,
        maxActive: 3,
        windX: 0.35,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -22, maxX: 22, minZ: -20, maxZ: -6 },
      },
      buttons: [
        { id: "b2", x: -18.0, z: -31.0, r: 1.8, target: "g2", color: "#58d4ff" },
      ],
      gates: [
        { id: "g1", x1: -6.0, z1: -24.0, x2: 6.0, z2: -24.0, color: "#9ee035" },
        { id: "g2", x1: -6.0, z1: -37.5, x2: 6.0, z2: -37.5, color: "#58d4ff" },
      ],
      obstacles: [
        { x: -18.5, z: -24.0, w: 23.0, l: 1.2, h: 1.6 },
        { x: 18.5, z: -24.0, w: 23.0, l: 1.2, h: 1.6 },
        { x: -18.5, z: -37.5, w: 23.0, l: 1.2, h: 1.6 },
        { x: 18.5, z: -37.5, w: 23.0, l: 1.2, h: 1.6 },
      ],
      coinPickups: [
        { id: "c1", x: 14.5, z: -31.0 },
        { id: "c2", x: 9.5, z: -47.5 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -47.5, w: 5.4, l: 8.0, fromY: 0, toY: 3.2, rotateDeg: -90 },
      ],
      decks: [
        { minX: 4.0, maxX: 24.5, minZ: -55.0, maxZ: -40.0, y: 3.2, rails: true, entranceSide: "west" },
      ],
      hint: "Ön avluda 5 balonla 1. kapıyı, sol şalterle 2. kapıyı aç; döner asansörle 2. kat jetonunu alıp park et!",
    }),
  );

  // 98. Döner Zemin, Yağ & Süpürge (2x Döner + 3x Yağ + 2x Süpürge + 4x Jeton + Komşu Cep)
  push((i) =>
    plazaCourse(i, {
      name: "Döner Pist & Yağ Tuzağı",
      diff: 3,
      mech: "arcade",
      w: 64,
      d: 76,
      goal: { x: 0, z: -61.5, h: Math.PI, width: 4.3, length: 7.7, y: 0 },
      turntables: [
        { x: -12.0, z: -22.5, r: 7.2, omega: 0.42 },
        { x: 12.0, z: -40.5, r: 7.2, omega: -0.46 },
      ],
      oilPatches: [
        { x: 11.0, z: -18.5, r: 3.0 },
        { x: 0, z: -31.5, r: 3.2 },
        { x: -11.0, z: -45.5, r: 3.0 },
      ],
      sweepers: [
        { x: 0, z: -20.5, len: 6.4, speed: 1.5, minAng: -0.8, maxAng: 0.8 },
        { x: 0, z: -49.5, len: 6.8, speed: -1.55, minAng: -0.8, maxAng: 0.8 },
      ],
      coinPickups: [
        { id: "c1", x: -12.0, z: -22.5 },
        { id: "c2", x: 12.0, z: -40.5 },
        { id: "c3", x: -16.5, z: -53.5 },
        { id: "c4", x: 16.5, z: -53.5 },
      ],
      parkedCars: [
        { x: -4.2, z: -61.5, h: Math.PI, model: "drift_s15", color: "#d95b43" },
        { x: 4.2, z: -61.5, h: Math.PI, model: "gt", color: "#3d6b7c" },
      ],
      hint: "Dönen platformlar üzerindeki jetonları al, yağ ve süpürge tuzaklarından sıyrılıp ikilinin arasına gir.",
    }),
  );

  // 99. Gece VIP Asansörlü Vale (Gece + VIP Konfor + 2x Vale + Kasis + Asansör)
  push((i) =>
    plazaCourse(i, {
      name: "Gece VIP Asansör Vale",
      diff: 3,
      mech: "constraint",
      weather: "night",
      vipSmooth: true,
      w: 66,
      d: 76,
      goal: { x: 0, z: -61.5, h: Math.PI, width: 4.5, length: 7.8, y: 3.2 },
      valetPoints: [
        { id: "v1", label: "1. VIP Karşılama", x: -18.0, z: -16.0, r: 2.5 },
        { id: "v2", label: "2. Resepsiyon", x: 18.0, z: -29.0, r: 2.5 },
      ],
      bumps: [
        { x: -10.5, z: -22.0, w: 12, l: 1.3, h: 0.14 },
        { x: 8.5, z: -36.5, w: 12, l: 1.3, h: 0.14 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -43.5, w: 5.4, l: 8.0, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -11.0, maxX: 11.0, minZ: -66.5, maxZ: -47.5, y: 3.2, rails: true, entranceSide: "south" },
      ],
      parkedCars: [
        { x: -24.0, z: -26.0, h: Math.PI, model: "limo", color: "#2d3438" },
        { x: 24.0, z: -38.0, h: Math.PI, model: "suv_lux", color: "#414a54" },
      ],
      hint: "Gece karanlığında farlarla ilerle, 2 VIP durağında durup kasisleri sarsmadan asansör terasına çık.",
    }),
  );

  // 100. Yağlı Karpuz & Süpürge Köprüsü (Karpuz + Yağ + Süpürge + Rampa + Teras)
  push((i) =>
    plazaCourse(i, {
      name: "Yağlı Karpuz & Rampa",
      diff: 3,
      mech: "cargo",
      w: 66,
      d: 78,
      goal: { x: 0, z: -63.5, h: Math.PI, width: 4.8, length: 8.2, y: 2.0 },
      cargo: { count: 15, minKeep: 8 },
      oilPatches: [
        { x: -6.5, z: -15.5, r: 3.0 },
        { x: 6.5, z: -25.5, r: 3.0 },
      ],
      sweepers: [
        { x: 0, z: -20.5, len: 7.4, speed: 1.4, slideX: 12.0, ang: Math.PI / 2, phase: 0 },
      ],
      bumps: [
        { x: 0, z: -33.0, w: 18, l: 1.3, h: 0.16 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -42.5, w: 6.4, l: 7.0, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -12.0, maxX: 12.0, minZ: -68.5, maxZ: -46.0, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "Karpuzları dökmemek için yağda kayma ve kayar süpürgeden kaç; rampadan yumuşakça podyuma çık.",
    }),
  );

  // 101. Tek Hata: Dev Labirent Garaj (Tek Hata + 10 Araçlık Labirent + Şalter + Geri)
  push((i) =>
    plazaCourse(i, {
      name: "Tek Hata: Dev Labirent",
      diff: 3,
      mech: "garage",
      oneHit: true,
      reverse: true,
      w: 68,
      d: 78,
      goal: { x: -16.5, z: -55.5, h: -Math.PI / 2, width: 4.2, length: 7.6, y: 0 },
      buttons: [
        { id: "b1", x: 18.5, z: -22.5, r: 1.8, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -6.2, z1: -34.5, x2: 6.2, z2: -34.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -19.5, z: -34.5, w: 25.0, l: 1.2, h: 1.6 },
        { x: 19.5, z: -34.5, w: 25.0, l: 1.2, h: 1.6 },
        { x: 0, z: -19.0, w: 2.0, l: 2.0, h: 2.5, round: true },
        { x: 0, z: -48.0, w: 2.0, l: 2.0, h: 2.5, round: true },
      ],
      parkedCars: [
        { x: -16.5, z: -49.6, h: -Math.PI / 2, model: "togg_t10x", color: "#3d6a7c" },
        { x: -16.5, z: -61.4, h: -Math.PI / 2, model: "suv_lux", color: "#414a54" },
        { x: 16.5, z: -49.6, h: Math.PI / 2, model: "gt", color: "#b54236" },
        { x: 16.5, z: -55.5, h: Math.PI / 2, model: "nova", color: "#687a82" },
        { x: 16.5, z: -61.4, h: Math.PI / 2, model: "van", color: "#bfc5bc" },
        { x: -14.5, z: -14.5, h: Math.PI / 2, model: "pickup", color: "#4e6d5b" },
        { x: 10.0, z: -13.5, h: Math.PI, model: "muscle", color: "#8c4238" },
        { x: -14.5, z: -26.5, h: Math.PI, model: "taxi", color: "#d4a638" },
      ],
      hint: "1 can hakkı! Sağdaki düğmeyle garaj kapısını aç, tek çizik atmadan sol sıradaki boş cebe geri gir.",
    }),
  );

  // 102. Buz + Döner + Balon Arenası (Buz + 2x Döner Zemin + 5 Balon + Süpürge)
  push((i) =>
    plazaCourse(i, {
      name: "Buzlu Balon & Döner Pist",
      diff: 3,
      mech: "special",
      ice: true,
      w: 68,
      d: 80,
      goal: { x: 0, z: -65.0, h: Math.PI, width: 4.8, length: 8.2, y: 0 },
      turntables: [
        { x: -14.5, z: -26.5, r: 7.4, omega: 0.36 },
        { x: 14.5, z: -43.5, r: 7.4, omega: -0.36 },
      ],
      balloons: {
        target: 5,
        maxActive: 3,
        windX: 0.45,
        windZ: 0,
        area: { minX: -24, maxX: 24, minZ: -52, maxZ: -10 },
      },
      sweepers: [
        { x: 0, z: -35.5, len: 7.6, speed: 1.35, minAng: -0.75, maxAng: 0.75 },
      ],
      obstacles: [
        { x: -21.0, z: -35.5, w: 12.0, l: 1.6, h: 1.5 },
        { x: 21.0, z: -35.5, w: 12.0, l: 1.6, h: 1.5 },
      ],
      hint: "Buzlu zeminde erken fren yap, döner platformlar arasında 5 balonu yakala ve kuzey cebe süzül.",
    }),
  );

  // 103. Döner Kavşak + Yakıt + Jeton (Yakıt Sınırı + Döner Kavşak Trafiği + 4x Jeton + Komşu)
  push((i) => {
    const r = 13.5,
      cz = -35.0,
      ring = Array.from({ length: 20 }, (_, k) => {
        const a = (k / 20) * Math.PI * 2;
        return { x: Math.cos(a) * r, z: cz + Math.sin(a) * r };
      });
    return plazaCourse(i, {
      name: "Eko Döner Kavşak",
      diff: 3,
      mech: "traffic",
      fuelLimit: 118,
      fuelDrainRate: 12,
      w: 70,
      d: 80,
      goal: { x: 0, z: -64.5, h: Math.PI, width: 4.4, length: 7.8, y: 0 },
      traffic: [
        { id: "t1", model: "togg_t10x", color: "#3c7391", path: ring, speed: 4.8, phase: 0.0, loop: true },
        { id: "t2", model: "bus", color: "#3c8c78", path: ring, speed: 4.8, phase: 0.33, loop: true },
        { id: "t3", model: "police", color: "#f0f3f0", path: ring, speed: 4.8, phase: 0.66, loop: true },
      ],
      obstacles: [
        { x: 0, z: cz, w: 8.5, l: 8.5, h: 1.2, round: true },
      ],
      coinPickups: [
        { id: "c1", x: -19.5, z: -35.0 },
        { id: "c2", x: 19.5, z: -35.0 },
        { id: "c3", x: 0, z: -15.5 },
        { id: "c4", x: 0, z: -53.5 },
      ],
      parkedCars: [
        { x: -4.4, z: -64.5, h: Math.PI, model: "volt", color: "#657d5c" },
        { x: 4.4, z: -64.5, h: Math.PI, model: "nova", color: "#687a82" },
      ],
      hint: "Yakıtı tüketmeden dev döner kavşak trafiğine katıl, 4 jetonu topla ve kuzey cebine yerleş.",
    });
  });

  // 104. Çift Katlı Bant & Rampa (Yürüyen Bant + Turbo + 2x Kademeli Rampa + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Bantlı Çift Rampa Kalesi",
      diff: 3,
      mech: "ramp",
      w: 70,
      d: 82,
      goal: { x: 0, z: -67.5, h: Math.PI, width: 4.8, length: 8.2, y: 3.6 },
      conveyors: [
        { x: 0, z: -12.5, w: 20, l: 5.6, fx: 2.8, fz: 0 },
        { x: 0, z: -22.5, w: 20, l: 5.6, fx: -2.8, fz: 0 },
      ],
      boostPads: [
        { x: 0, z: -29.5, w: 4.2, l: 4.4, dirX: 0, dirZ: -1, power: 13.0 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -36.5, w: 6.4, l: 6.2, fromY: 0, toY: 1.8, dir: -1 },
        { id: "r2", x: 0, z: -52.5, w: 6.4, l: 6.2, fromY: 1.8, toY: 3.6, dir: -1 },
      ],
      decks: [
        { minX: -11.0, maxX: 11.0, minZ: -49.4, maxZ: -39.6, y: 1.8, rails: true, entranceSide: "bothZ" },
        { minX: -13.0, maxX: 13.0, minZ: -72.5, maxZ: -55.6, y: 3.6, rails: true, entranceSide: "south" },
      ],
      coinPickups: [
        { id: "c1", x: -6.5, z: -12.5 },
        { id: "c2", x: 6.5, z: -22.5 },
        { id: "c3", x: 0, z: -44.5 },
      ],
      hint: "Zıt yönlü yürüyen bantlardan jetonları kap, turboyla iki katlı rampalardan kalenin çatısına tırman.",
    }),
  );

  // 105. Yağmurlu Römork & Komşu Cep (Yağmur + Römork + Şalter + Trafik + Komşular)
  push((i) =>
    plazaCourse(i, {
      name: "Yağmurlu Römork & Cep",
      diff: 3,
      mech: "trailer",
      weather: "rain",
      w: 70,
      d: 82,
      box: trailerBox(70, 82),
      goal: { x: 14.5, z: -56.5, h: Math.PI, width: 5.2, length: 14.8, y: 0 },
      trailer: { length: 4.5, width: 2.0, wheelbase: 3.2, color: "#4e6d82" },
      buttons: [
        { id: "b1", x: -18.5, z: -18.5, r: 1.85, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -6.5, z1: -32.5, x2: 6.5, z2: -32.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -20.5, z: -32.5, w: 26.0, l: 1.2, h: 1.6 },
        { x: 20.5, z: -32.5, w: 26.0, l: 1.2, h: 1.6 },
      ],
      traffic: [
        { id: "t1", model: "tractor", color: "#4ca64c", path: [{ x: -28, z: -25.0 }, { x: 28, z: -25.0 }], speed: 3.5, phase: 0.25 },
      ],
      parkedCars: [
        { x: 9.0, z: -56.5, h: Math.PI, model: "pickup", color: "#526e5c" },
        { x: 20.0, z: -56.5, h: Math.PI, model: "van", color: "#bfc5bc" },
      ],
      hint: "Yağmurlu avluda römorkla traktöre yol ver, soldaki düğmeye basıp kapıdan iki aracın arasına gir.",
    }),
  );

  // 106. Tek Hata + 46s Şalter & Cep (Tek Hata + Süre + 2x Şalter/Kapı + Süpürge + Komşular)
  push((i) =>
    plazaCourse(i, {
      name: "Tek Hata 46s Çift Kapı",
      diff: 3,
      mech: "blitz",
      oneHit: true,
      timeLimit: 46,
      w: 72,
      d: 84,
      goal: { x: -15.5, z: -64.5, h: Math.PI, width: 4.2, length: 7.6, y: 0 },
      buttons: [
        { id: "b1", x: -18.5, z: -15.5, r: 1.8, target: "g1", color: "#f5c542" },
        { id: "b2", x: 18.5, z: -35.5, r: 1.8, target: "g2", color: "#58d4ff" },
      ],
      gates: [
        { id: "g1", x1: -6.0, z1: -23.5, x2: 6.0, z2: -23.5, color: "#f5c542" },
        { id: "g2", x1: -6.0, z1: -44.5, x2: 6.0, z2: -44.5, color: "#58d4ff" },
      ],
      obstacles: [
        { x: -20.5, z: -23.5, w: 28.0, l: 1.2, h: 1.6 },
        { x: 20.5, z: -23.5, w: 28.0, l: 1.2, h: 1.6 },
        { x: -20.5, z: -44.5, w: 28.0, l: 1.2, h: 1.6 },
        { x: 20.5, z: -44.5, w: 28.0, l: 1.2, h: 1.6 },
      ],
      sweepers: [
        { x: 0, z: -34.0, len: 7.4, speed: 1.5, minAng: -0.75, maxAng: 0.75 },
      ],
      parkedCars: [
        { x: -19.6, z: -64.5, h: Math.PI, model: "gt", color: "#b54236" },
        { x: -11.4, z: -64.5, h: Math.PI, model: "togg_t10x", color: "#3d6a7c" },
      ],
      hint: "Tek hata ve 46s süre! İki şalteri de sırayla aç, süpürgeden kaç ve son cebe tek çizik olmadan yerleş.",
    }),
  );

  // 107. Şenlik Trio: Yıkama + Balon + Rampa (Yıkama + 5 Balon->Kapı + Turbo + Rampa + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Şenlik Yıkama, Balon & Rampa",
      diff: 3,
      mech: "combo",
      w: 72,
      d: 84,
      goal: { x: 0, z: -68.5, h: Math.PI, width: 4.8, length: 8.2, y: 2.0 },
      washZone: { x: -18.5, z: -15.5, w: 5.0, l: 6.6 },
      obstacles: [
        { x: -22.2, z: -15.5, w: 1.0, l: 6.6, h: 2.4, color: "#4e7a9e" },
        { x: -14.8, z: -15.5, w: 1.0, l: 6.6, h: 2.4, color: "#4e7a9e" },
        { x: -21.0, z: -31.5, w: 29.0, l: 1.2, h: 1.6 },
        { x: 21.0, z: -31.5, w: 29.0, l: 1.2, h: 1.6 },
      ],
      balloons: {
        target: 5,
        maxActive: 3,
        windX: 0.3,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -24, maxX: 24, minZ: -26, maxZ: -6 },
      },
      gates: [
        { id: "g1", x1: -6.2, z1: -31.5, x2: 6.2, z2: -31.5, color: "#9ee035" },
      ],
      boostPads: [
        { x: 0, z: -39.5, w: 4.4, l: 4.8, dirX: 0, dirZ: -1, power: 13.0 },
      ],
      coinPickups: [
        { id: "c1", x: 18.5, z: -15.5 },
        { id: "c2", x: 0, z: -56.5 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -47.5, w: 6.6, l: 7.0, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -12.0, maxX: 12.0, minZ: -74.0, maxZ: -51.0, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "Önce yıkanıp 5 balon ve jetonu topla; açılan kapıdan turbo rampaya çıkıp şenlik podyumuna park et!",
    }),
  );

  // =========================================================================
  // KADEMELİ BÜYÜME IV: MEGA ÇOK KANATLI KAMPÜSLER & FİNALLER (Bölüm 108–120)
  // Alanlar: 74x84m -> 88x102m
  // =========================================================================

  // 108. Metropol Balon & Çift Asansör (5 Balon->Kapı + 2x Asansör + 2x Teras + 3x Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Metropol Balon & Çift Asansör",
      diff: 3,
      mech: "elevator",
      w: 74,
      d: 84,
      goal: { x: 0, z: -69.5, h: Math.PI, width: 4.6, length: 8.0, y: 5.8 },
      balloons: {
        target: 5,
        maxActive: 3,
        windX: 0.4,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -25, maxX: 25, minZ: -25, maxZ: -6 },
      },
      gates: [
        { id: "g1", x1: -6.4, z1: -30.5, x2: 6.4, z2: -30.5, color: "#9ee035" },
      ],
      obstacles: [
        { x: -21.5, z: -30.5, w: 29.0, l: 1.2, h: 1.6 },
        { x: 21.5, z: -30.5, w: 29.0, l: 1.2, h: 1.6 },
      ],
      coinPickups: [
        { id: "c1", x: -19.5, z: -16.5 },
        { id: "c2", x: 19.5, z: -16.5 },
        { id: "c3", x: 0, z: -46.5 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -37.5, w: 5.4, l: 8.0, fromY: 0, toY: 2.9, rotateDeg: 0 },
        { id: "e2", x: 0, z: -55.5, w: 5.4, l: 8.0, fromY: 2.9, toY: 5.8, rotateDeg: 0 },
      ],
      decks: [
        { minX: -10.0, maxX: 10.0, minZ: -51.5, maxZ: -41.5, y: 2.9, rails: true, entranceSide: "bothZ" },
        { minX: -12.0, maxX: 12.0, minZ: -74.5, maxZ: -59.5, y: 5.8, rails: true, entranceSide: "south" },
      ],
      hint: "Dev avluda 5 balon ve 2 jetonla kapıyı aç; iki asansörle 5.8 m gökdelen terasına çıkıp park et!",
    }),
  );

  // 109. Büyük Pazar Konvoyu & Rampa (Karpuz Yükleme + 3x Trafik + Kasis + Rampa + Teras)
  push((i) =>
    plazaCourse(i, {
      name: "Büyük Pazar Konvoyu",
      diff: 3,
      mech: "cargo",
      w: 74,
      d: 86,
      goal: { x: 0, z: -70.5, h: Math.PI, width: 4.8, length: 8.2, y: 2.0 },
      cargo: {
        count: 15,
        minKeep: 8,
        startsEmpty: true,
        pickup: { x: -20.5, z: -12.5, r: 2.7 },
      },
      traffic: [
        { id: "t1", model: "tractor", color: "#4ca64c", path: [{ x: -30, z: -21.5 }, { x: 30, z: -21.5 }], speed: 3.7, phase: 0.1 },
        { id: "t2", model: "van", color: "#dfe6e2", path: [{ x: 30, z: -31.5 }, { x: -30, z: -31.5 }], speed: 4.5, phase: 0.45 },
        { id: "t3", model: "taxi", color: "#f2c12e", path: [{ x: -30, z: -41.5 }, { x: 30, z: -41.5 }], speed: 5.0, phase: 0.8 },
      ],
      bumps: [
        { x: 0, z: -26.5, w: 28, l: 1.3, h: 0.16 },
        { x: 0, z: -36.5, w: 28, l: 1.3, h: 0.16 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -50.5, w: 6.6, l: 7.0, fromY: 0, toY: 2.0, dir: -1 },
      ],
      decks: [
        { minX: -12.5, maxX: 12.5, minZ: -75.5, maxZ: -54.0, y: 2.0, rails: true, entranceSide: "south" },
      ],
      hint: "Soldan karpuzları yükle, 3 şeritli pazar trafiğini ve kasisleri yumuşak geçip rampadan podyuma park et.",
    }),
  );

  // 110. Sisli Feribot, Şalter & Süpürge (Sis + Su/Feribot + Şalter/Kapı + Süpürge + 4 Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Sisli Feribot & Şalter",
      diff: 3,
      mech: "weather",
      weather: "fog",
      w: 76,
      d: 88,
      water: { minZ: -44.0, maxZ: -26.0 },
      goal: { x: 0, z: -72.5, h: Math.PI, width: 4.6, length: 8.0, y: 0 },
      buttons: [
        { id: "b1", x: -22.5, z: -52.5, r: 1.85, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -6.4, z1: -59.5, x2: 6.4, z2: -59.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -22.0, z: -59.5, w: 30.0, l: 1.2, h: 1.6 },
        { x: 22.0, z: -59.5, w: 30.0, l: 1.2, h: 1.6 },
      ],
      ferries: [
        { id: "f1", x1: 0, z1: -30.5, x2: 0, z2: -39.5, w: 6.8, l: 9.0, speed: 2.6 },
      ],
      sweepers: [
        { x: 0, z: -14.5, len: 7.4, speed: 1.45, minAng: -0.75, maxAng: 0.75 },
      ],
      coinPickups: [
        { id: "c1", x: -16.5, z: -19.5 },
        { id: "c2", x: 16.5, z: -19.5 },
        { id: "c3", x: 22.5, z: -52.5 },
        { id: "c4", x: 0, z: -65.5 },
      ],
      hint: "Siste ilk jetonları al, feribotla boğazı geç; karşı kıyıda şaltere basıp diğer jetonlarla parka gir.",
    }),
  );

  // 111. Fren Arızası Dev Kampüs (Frensiz + 2x Turbo + 3x Yağ + 4x Jeton + Komşular)
  push((i) =>
    plazaCourse(i, {
      name: "Fren Arızası Dev Kampüs",
      diff: 3,
      mech: "constraint",
      noBrakes: true,
      w: 76,
      d: 88,
      goal: { x: 0, z: -72.0, h: Math.PI, width: 4.8, length: 8.6, y: 0 },
      boostPads: [
        { x: 0, z: -12.5, w: 4.4, l: 5.0, dirX: 0, dirZ: -1, power: 13.0 },
        { x: 0, z: -42.5, w: 4.4, l: 4.8, dirX: 0, dirZ: -1, power: 9.5 },
      ],
      oilPatches: [
        { x: -10.5, z: -26.5, r: 3.2 },
        { x: 10.5, z: -26.5, r: 3.2 },
        { x: 0, z: -53.5, r: 2.8 },
      ],
      coinPickups: [
        { id: "c1", x: -14.5, z: -20.5 },
        { id: "c2", x: 14.5, z: -20.5 },
        { id: "c3", x: -14.5, z: -48.5 },
        { id: "c4", x: 14.5, z: -48.5 },
      ],
      parkedCars: [
        { x: -4.8, z: -72.0, h: Math.PI, model: "gt", color: "#b54236" },
        { x: 4.8, z: -72.0, h: Math.PI, model: "togg_t10x", color: "#3d6a7c" },
      ],
      cones: [
        { x: -6.5, z: -61.5 },
        { x: 6.5, z: -61.5 },
      ],
      hint: "Dev pistte frenler yok! Turbo ve gaz kesme zamanlamasıyla 4 jetonu toplayıp süzülerek cebe otur.",
    }),
  );

  // 112. VIP Vale, Şarj & Yıkama Merkezi (VIP Konfor + 2x Vale + Şarj + Yıkama + Kasis + Komşu)
  push((i) =>
    plazaCourse(i, {
      name: "VIP Vale, Şarj & Yıkama",
      diff: 3,
      mech: "special",
      vipSmooth: true,
      w: 78,
      d: 90,
      goal: { x: 18.5, z: -72.5, h: Math.PI, width: 4.4, length: 7.8, y: 0 },
      valetPoints: [
        { id: "v1", label: "1. Lobby Vale", x: -22.5, z: -18.5, r: 2.6 },
        { id: "v2", label: "2. Lounge VIP", x: 22.5, z: -36.5, r: 2.6 },
      ],
      chargeZone: { x: -22.5, z: -54.5, r: 2.6, hold: 1.6 },
      washZone: { x: 0, z: -62.5, w: 5.2, l: 7.0 },
      bumps: [
        { x: 0, z: -27.5, w: 30, l: 1.3, h: 0.14 },
        { x: 0, z: -46.5, w: 30, l: 1.3, h: 0.14 },
      ],
      obstacles: [
        { x: -3.8, z: -62.5, w: 1.0, l: 7.0, h: 2.4, color: "#4e7a9e" },
        { x: 3.8, z: -62.5, w: 1.0, l: 7.0, h: 2.4, color: "#4e7a9e" },
      ],
      parkedCars: [
        { x: 14.2, z: -72.5, h: Math.PI, model: "limo", color: "#2d3438" },
        { x: 22.8, z: -72.5, h: Math.PI, model: "suv_lux", color: "#414a54" },
      ],
      hint: "VIP sarsıntısız sürüşle 2 vale durağı, şarj istasyonu ve yıkama tünelini tamamlayıp park et!",
    }),
  );

  // 113. Buzul Lojistik Römorku (Buz + Römork + Trafik + Süpürge + Jeton + Komşu)
  push((i) =>
    plazaCourse(i, {
      name: "Buzul Lojistik Römorku",
      diff: 3,
      mech: "trailer",
      ice: true,
      w: 78,
      d: 92,
      box: trailerBox(78, 92),
      goal: { x: -16.5, z: -63.5, h: Math.PI, width: 5.4, length: 15.0, y: 0 },
      trailer: { length: 4.5, width: 2.0, wheelbase: 3.2, color: "#c98532" },
      traffic: [
        { id: "t1", model: "tractor", color: "#4ca64c", path: [{ x: -30, z: -23.5 }, { x: 30, z: -23.5 }], speed: 3.6, phase: 0.2 },
        { id: "t2", model: "truck", color: "#526e5c", path: [{ x: 30, z: -43.5 }, { x: -30, z: -43.5 }], speed: 4.0, phase: 0.65 },
      ],
      sweepers: [
        { x: 0, z: -33.5, len: 7.4, speed: 1.35, minAng: -0.75, maxAng: 0.75 },
      ],
      coinPickups: [
        { id: "c1", x: 18.5, z: -17.5 },
        { id: "c2", x: -18.5, z: -33.5 },
        { id: "c3", x: 14.5, z: -53.5 },
      ],
      parkedCars: [
        { x: -22.0, z: -63.5, h: Math.PI, model: "truck", color: "#4f7058" },
        { x: -11.0, z: -63.5, h: Math.PI, model: "bus", color: "#3c8c78" },
      ],
      hint: "Buzlu dev sahada ağır römorku kaydırmadan traktör ve kamyondan kaç, 3 jetonu alıp cebe yanaş.",
    }),
  );

  // 114. Gece Hız & Kapan Arenası (Gece + Süre 68s + 2x Turbo + 3x Süpürge + 4x Jeton + Şalter)
  push((i) =>
    plazaCourse(i, {
      name: "Gece Hız & Kapan Arenası",
      diff: 3,
      mech: "blitz",
      weather: "night",
      timeLimit: 68,
      w: 80,
      d: 90,
      goal: { x: 0, z: -74.5, h: Math.PI, width: 4.5, length: 7.8, y: 0 },
      boostPads: [
        { x: -14.5, z: -15.5, w: 4.2, l: 4.8, dirX: 0, dirZ: -1, power: 13.5 },
        { x: 14.5, z: -15.5, w: 4.2, l: 4.8, dirX: 0, dirZ: -1, power: 13.5 },
      ],
      sweepers: [
        { x: -14.5, z: -31.5, len: 6.8, speed: 1.6, phase: 0 },
        { x: 14.5, z: -31.5, len: 6.8, speed: -1.6, phase: 1.2 },
        { x: 0, z: -48.5, len: 7.6, speed: 1.55, slideX: 12.0, ang: Math.PI / 2, phase: 0 },
      ],
      buttons: [
        { id: "b1", x: 0, z: -26.5, r: 1.9, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -6.4, z1: -58.5, x2: 6.4, z2: -58.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -23.0, z: -58.5, w: 32.0, l: 1.2, h: 1.6 },
        { x: 23.0, z: -58.5, w: 32.0, l: 1.2, h: 1.6 },
      ],
      coinPickups: [
        { id: "c1", x: -14.5, z: -23.5 },
        { id: "c2", x: 14.5, z: -23.5 },
        { id: "c3", x: -18.5, z: -42.5 },
        { id: "c4", x: 18.5, z: -42.5 },
      ],
      hint: "Gece karanlığında 68 saniye içinde 4 jeton ve orta şalteri al; 3 süpürge kapanından sıyrıl!",
    }),
  );

  // 115. Üç Katmanlı Kale: Balon + Asansör + Rampa (Balon + Yürüyen Bant + Asansör + Rampa + 2x Teras)
  push((i) =>
    plazaCourse(i, {
      name: "Üç Katmanlı Kale",
      diff: 3,
      mech: "ramp",
      w: 80,
      d: 94,
      goal: { x: 0, z: -78.5, h: Math.PI, width: 4.8, length: 8.2, y: 4.4 },
      balloons: {
        target: 4,
        maxActive: 3,
        windX: 0.35,
        windZ: 0,
        area: { minX: -28, maxX: 28, minZ: -32, maxZ: -7 },
      },
      conveyors: [
        { x: 0, z: -24.5, w: 22, l: 5.8, fx: 2.6, fz: 0 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -36.5, w: 5.4, l: 8.0, fromY: 0, toY: 2.4, rotateDeg: 0 },
      ],
      ramps: [
        { id: "r1", x: 0, z: -57.5, w: 6.6, l: 7.0, fromY: 2.4, toY: 4.4, dir: -1 },
      ],
      decks: [
        { minX: -11.5, maxX: 11.5, minZ: -54.0, maxZ: -40.5, y: 2.4, rails: true, entranceSide: "bothZ" },
        { minX: -13.5, maxX: 13.5, minZ: -83.5, maxZ: -61.0, y: 4.4, rails: true, entranceSide: "south" },
      ],
      coinPickups: [
        { id: "c1", x: -16.5, z: -15.5 },
        { id: "c2", x: 16.5, z: -15.5 },
        { id: "c3", x: 0, z: -47.5 },
      ],
      hint: "Ön kalede 4 balon ve bant jetonlarını topla; asansörle 2. kata çıkıp rampadan çatı podyumuna ulaş!",
    }),
  );

  // 116. Eko Ağır Römork & Trafik (Römork + Yakıt + 2x Trafik + Şalter + Komşular)
  push((i) =>
    plazaCourse(i, {
      name: "Eko Ağır Nakliye",
      diff: 3,
      mech: "constraint",
      fuelLimit: 135,
      fuelDrainRate: 12,
      w: 82,
      d: 96,
      box: trailerBox(82, 96),
      goal: { x: 18.5, z: -66.5, h: Math.PI, width: 5.4, length: 15.0, y: 0 },
      trailer: { length: 4.6, width: 2.05, wheelbase: 3.3, color: "#4e6d82" },
      buttons: [
        { id: "b1", x: -22.5, z: -22.5, r: 1.9, target: "g1", color: "#f5c542" },
      ],
      gates: [
        { id: "g1", x1: -6.8, z1: -36.5, x2: 6.8, z2: -36.5, color: "#f5a623" },
      ],
      obstacles: [
        { x: -24.0, z: -36.5, w: 33.0, l: 1.2, h: 1.6 },
        { x: 24.0, z: -36.5, w: 33.0, l: 1.2, h: 1.6 },
      ],
      traffic: [
        { id: "t1", model: "van", color: "#dfe6e2", path: [{ x: -32, z: -15.5 }, { x: 32, z: -15.5 }], speed: 4.4, phase: 0.15 },
        { id: "t2", model: "bus", color: "#3c8c78", path: [{ x: 32, z: -48.5 }, { x: -32, z: -48.5 }], speed: 4.1, phase: 0.6 },
      ],
      parkedCars: [
        { x: 13.0, z: -66.5, h: Math.PI, model: "pickup", color: "#526e5c" },
        { x: 24.0, z: -66.5, h: Math.PI, model: "semi", color: "#3b4752" },
      ],
      hint: "Yakıtını süzülerek koru! Ağır römorkla şalteri aç, trafiği kollayıp iki komşu aracın arasına paralel otur.",
    }),
  );

  // 117. Tek Hata Fırtına & Döner Zemin (Tek Hata + Yağmur + Geri + 2x Döner + Süpürge + Jeton)
  push((i) =>
    plazaCourse(i, {
      name: "Tek Hata Fırtına Pisti",
      diff: 3,
      mech: "arcade",
      oneHit: true,
      reverse: true,
      weather: "rain",
      w: 82,
      d: 94,
      goal: { x: -19.5, z: -66.5, h: -Math.PI / 2, width: 4.4, length: 7.8, y: 0 },
      turntables: [
        { x: 0, z: -24.5, r: 8.0, omega: 0.38 },
        { x: 12.5, z: -44.5, r: 7.4, omega: -0.4 },
      ],
      sweepers: [
        { x: -12.5, z: -44.5, len: 6.8, speed: 1.45, minAng: -0.75, maxAng: 0.75 },
      ],
      coinPickups: [
        { id: "c1", x: 0, z: -24.5 },
        { id: "c2", x: 12.5, z: -44.5 },
        { id: "c3", x: 0, z: -62.5 },
      ],
      parkedCars: [
        { x: -19.5, z: -60.5, h: -Math.PI / 2, model: "togg_t10f", color: "#3d6b7c" },
        { x: -19.5, z: -72.5, h: -Math.PI / 2, model: "gt", color: "#b54236" },
        { x: 14.5, z: -66.5, h: Math.PI / 2, model: "suv_lux", color: "#414a54" },
      ],
      hint: "Yağmurda 1 can hakkıyla döner zeminlerden jetonları topla ve soldaki dar cebe geri vitesle yerleş!",
    }),
  );

  // 118. Mega Karpuz + Balon + Asansör (Karpuz + 5 Balon->Kapı + Kasis + Asansör + Teras)
  push((i) =>
    plazaCourse(i, {
      name: "Karpuz, Balon & Asansör",
      diff: 3,
      mech: "balloon",
      w: 84,
      d: 98,
      goal: { x: 0, z: -80.5, h: Math.PI, width: 4.8, length: 8.2, y: 3.2 },
      cargo: { count: 15, minKeep: 7 },
      balloons: {
        target: 5,
        maxActive: 3,
        windX: 0.4,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -28, maxX: 28, minZ: -36, maxZ: -8 },
      },
      gates: [
        { id: "g1", x1: -6.4, z1: -44.5, x2: 6.4, z2: -44.5, color: "#9ee035" },
      ],
      obstacles: [
        { x: -24.5, z: -44.5, w: 35.0, l: 1.2, h: 1.6 },
        { x: 24.5, z: -44.5, w: 35.0, l: 1.2, h: 1.6 },
      ],
      bumps: [
        { x: 0, z: -17.5, w: 26, l: 1.3, h: 0.16 },
        { x: 0, z: -31.5, w: 26, l: 1.3, h: 0.16 },
      ],
      elevators: [
        { id: "e1", x: 0, z: -53.5, w: 5.4, l: 8.2, fromY: 0, toY: 3.2, rotateDeg: 0 },
      ],
      decks: [
        { minX: -12.0, maxX: 12.0, minZ: -86.5, maxZ: -57.6, y: 3.2, rails: true, entranceSide: "south" },
      ],
      hint: "Çatındaki karpuzları dökmeden 5 balon toplayıp kapıyı aç; asansörle üst kata yükselip parkı tamamla!",
    }),
  );

  // 119. Dr. Park Şehir Kampüsü (Tek Hata + 75s + Geri + 3x Trafik + 2x Vale + 2x Süpürge + 10 Araç)
  push((i) =>
    plazaCourse(i, {
      name: "Dr. Park Dev Şehir Kampüsü",
      diff: 3,
      mech: "garage",
      oneHit: true,
      reverse: true,
      timeLimit: 75,
      w: 86,
      d: 100,
      goal: { x: 20.5, z: -72.5, h: Math.PI / 2, width: 4.3, length: 7.8, y: 0 },
      valetPoints: [
        { id: "v1", label: "1. Doğu Kapı", x: 24.5, z: -24.5, r: 2.5 },
        { id: "v2", label: "2. Batı Kulübe", x: -24.5, z: -52.5, r: 2.5 },
      ],
      traffic: [
        { id: "t1", model: "taxi", color: "#f2c12e", path: [{ x: -34, z: -15.5 }, { x: 34, z: -15.5 }], speed: 4.8, phase: 0.1 },
        { id: "t2", model: "police", color: "#f0f3f0", path: [{ x: 34, z: -36.5 }, { x: -34, z: -36.5 }], speed: 5.0, phase: 0.5 },
        { id: "t3", model: "bus", color: "#3c8c78", path: [{ x: -34, z: -58.5 }, { x: 34, z: -58.5 }], speed: 4.0, phase: 0.8 },
      ],
      sweepers: [
        { x: 0, z: -26.5, len: 7.4, speed: 1.5, minAng: -0.75, maxAng: 0.75 },
        { x: 0, z: -47.5, len: 7.4, speed: -1.55, minAng: -0.75, maxAng: 0.75 },
      ],
      parkedCars: [
        { x: 20.5, z: -66.5, h: Math.PI / 2, model: "togg_t10x", color: "#3d6a7c" },
        { x: 20.5, z: -78.5, h: Math.PI / 2, model: "gt", color: "#b54236" },
        { x: -20.5, z: -66.5, h: -Math.PI / 2, model: "suv_lux", color: "#414a54" },
        { x: -20.5, z: -72.5, h: -Math.PI / 2, model: "nova", color: "#687a82" },
        { x: -20.5, z: -78.5, h: -Math.PI / 2, model: "van", color: "#bfc5bc" },
        { x: -12.5, z: -24.5, h: Math.PI, model: "pickup", color: "#526e5c" },
        { x: 12.5, z: -47.5, h: Math.PI, model: "muscle", color: "#8c4238" },
      ],
      hint: "75s süre ve 1 can hakkı! Trafik ve süpürgeler arasından 2 vale durağına uğra, sağdaki cebe geri yerleş.",
    }),
  );

  // 120. Büyük Simülasyon Finali (120. Bölüm: Gece Fırtına + 85s + Balon + Şalter/Kapı + Yıkama + Turbo + 2x Süpürge + 3x Jeton + Rampa + Komşular)
  push((i) =>
    plazaCourse(i, {
      name: "Büyük Simülasyon Finali",
      diff: 3,
      mech: "combo",
      weather: "night_rain",
      timeLimit: 85,
      w: 88,
      d: 102,
      goal: { x: 0, z: -83.5, h: Math.PI, width: 5.0, length: 8.4, y: 2.2 },
      washZone: { x: -22.5, z: -15.5, w: 5.2, l: 7.0 },
      balloons: {
        target: 4,
        maxActive: 3,
        windX: 0.45,
        windZ: 0,
        opensGate: "g1",
        area: { minX: -30, maxX: 30, minZ: -32, maxZ: -6 },
      },
      buttons: [
        { id: "b2", x: 24.5, z: -42.5, r: 1.9, target: "g2", color: "#58d4ff" },
      ],
      gates: [
        { id: "g1", x1: -6.4, z1: -36.0, x2: 6.4, z2: -36.0, color: "#9ee035" },
        { id: "g2", x1: -6.4, z1: -49.5, x2: 6.4, z2: -49.5, color: "#58d4ff" },
      ],
      obstacles: [
        { x: -26.2, z: -15.5, w: 1.0, l: 7.0, h: 2.4, color: "#4e7a9e" },
        { x: -18.8, z: -15.5, w: 1.0, l: 7.0, h: 2.4, color: "#4e7a9e" },
        { x: -26.0, z: -36.0, w: 38.0, l: 1.2, h: 1.6 },
        { x: 26.0, z: -36.0, w: 38.0, l: 1.2, h: 1.6 },
        { x: -26.0, z: -49.5, w: 38.0, l: 1.2, h: 1.6 },
        { x: 26.0, z: -49.5, w: 38.0, l: 1.2, h: 1.6 },
      ],
      boostPads: [
        { x: 0, z: -55.5, w: 4.4, l: 4.8, dirX: 0, dirZ: -1, power: 13.5 },
      ],
      sweepers: [
        { x: -12.5, z: -22.5, len: 6.8, speed: 1.45, phase: 0 },
        { x: 0, z: -42.5, len: 7.4, speed: -1.5, minAng: -0.8, maxAng: 0.8 },
      ],
      coinPickups: [
        { id: "c1", x: 22.5, z: -15.5 },
        { id: "c2", x: -22.5, z: -42.5 },
        { id: "c3", x: 0, z: -70.5 },
      ],
      parkedCars: [
        { x: -16.5, z: -24.5, h: Math.PI, model: "police", color: "#2d3b4e" },
        { x: 16.5, z: -24.5, h: Math.PI, model: "taxi", color: "#d4a638" },
      ],
      ramps: [
        { id: "r1", x: 0, z: -62.5, w: 6.8, l: 7.0, fromY: 0, toY: 2.2, dir: -1 },
      ],
      decks: [
        { minX: -14.0, maxX: 14.0, minZ: -89.5, maxZ: -66.0, y: 2.2, rails: true, entranceSide: "south" },
      ],
      hint: "Büyük Final (85s): Yıkamadan geçip 4 balonu topla, mavi şalterle 2. kapıyı aç ve turbo rampayla zirve podyumuna park et!",
    }),
  );
}
