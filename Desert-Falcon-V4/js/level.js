'use strict';
// ---------- level construction ----------
// Missions are authored as a sequence of beats: intro -> light skirmish -> a new threat introduced alone ->
// rest stop (supplies + checkpoint) -> mixed fights -> locked ambush arena -> checkpoint -> pre-boss supplies -> boss.
// Solids are full blocks (ground, plateaus, crates); plats are one-way (bridges, ledges, tower decks).
// Every gap is <= 170px and every step <= 110px so all heroes can clear them with a normal jump.
class Builder {
  constructor() {
    this.x = 0; this.base = 0; this.solids = []; this.plats = []; this.spawns = []; this.props = []; this.zones = [];
    this.fights = []; this.flags = []; this.supplies = []; this.pits = [];
  }
  ground(len, y = GY) { this.base = this.x; this.solids.push({ x: this.x, y, w: len, h: 1400 - y, kind: 'rock' }); this.x += len; return this; }
  pit(len) {
    const w = Math.min(len, 170);
    this.base = this.x; this.pits.push({ x: this.x, w }); this.x += w; return this;
  }
  bridge(len) { this.base = this.x; this.plats.push({ x: this.x - 24, y: GY, w: len + 48, kind: 'bridge' }); this.x += len; return this; }
  ledge(dx, y, w) { this.plats.push({ x: this.base + dx, y, w, kind: 'ledge' }); return this; }
  crate(dx, y = GY, stack = 1, loot) {
    for (let i = 0; i < stack; i++) this.solids.push({ x: this.base + dx, y: y - 48 * (i + 1), w: 100, h: 48, kind: 'crate', hp: 4, crate: true, loot: i === stack - 1 ? loot : undefined });
    return this;
  }
  e(type, dx, o = {}) { this.spawns.push(Object.assign({ type, x: this.base + dx }, o)); return this; }
  // locked encounter: camera stops, waves enter from the sides, area clears when all are down
  fight(dx, name, waves) { this.fights.push({ x: this.base + dx, name, waves }); return this; }
  prop(type, dx, y = GY, o = {}) { this.props.push(Object.assign({ type, x: this.base + dx, y }, o)); return this; }
  tower(dx, enemy = 'gunner') {
    const x = this.base + dx;
    this.props.push({ type: 'tower', x: x + 75, y: GY, h: 330 });
    this.plats.push({ x: x + 12, y: GY - 182, w: 128, kind: 'deck' });
    if (enemy) this.spawns.push({ type: enemy, x: x + 76, y: GY - 182, perch: true });
    return this;
  }
  zone(kind, len) { this.zones.push({ kind, x0: this.x, x1: this.x + len }); return this; }
  check(dx = 60) { this.flags.push({ x: this.base + dx, up: false }); return this; }
  supply(dx, type) { this.supplies.push({ x: this.base + dx, type }); return this; }
}
const FROM_R = 1, FROM_L = -1; // fight wave sides: which screen edge the enemy runs in from
const STAGES = [
  {
    name: 'DUNE RUINS', sub: 'Mission 1 — Break through the desert outpost', bg: 'ruins', music: 'stage', boss: 'tank',
    build(b) {
      // 1) arrival — open ground to learn running, jumping and shooting
      b.ground(1100).prop('palm', 300, GY, { s: 1.1 }).prop('banner', 685).e('saber', 1010);
      // 2) light skirmish: one rifleman behind a crate, then a sword pair
      b.ground(900).crate(250, GY, 1, 'G').e('gunner', 520).e('saber', 820);
      // 3) new threat alone: an attack dog across a small gap
      b.ground(500).ledge(180, GY - 150, 220).pit(150).ground(800).e('dog', 450).prop('palm', 120, GY, { fg: true });
      // 4) rest stop: supplies and checkpoint
      b.ground(700).supply(250, 'hp').crate(420, GY, 1, 'H').check(120);
      // 5) grenadier dug in on a plateau, sniper tower
      b.ground(800, GY - 90).e('grenadier', 520, { y: GY - 90 }).e('saber', 300, { y: GY - 90 });
      b.ground(900).tower(320).e('gunner', 700);
      // 6) ambush arena
      b.ground(1300).fight(500, 'AMBUSH!', [[['saber', FROM_R, 0], ['gunner', FROM_R, 200]], [['para', 0, 0.35], ['para', 0, 0.7]], [['dog', FROM_L, 0], ['saber', FROM_R, 60]]]);
      b.ground(600).check(80).prop('mech', 300).supply(480, 'G');
      // 7) harder mixed push with the walker
      b.ground(1000).e('shield', 500).e('gunner', 820).ledge(220, GY - 160, 260);
      b.pit(160).ground(900).e('bazooka', 600).e('dog', 400).crate(250, GY, 2, 'R');
      b.ground(1000).e('jeep', 800).prop('palm', 400, GY, { fg: true });
      // 8) pre-boss supplies + checkpoint, then the boss arena
      b.ground(700).supply(240, 'hp').supply(420, 'G').check(100);
      b.arenaStart = b.x; b.ground(1500); b.arenaEnd = b.x; b.ground(900);
    },
  },
  {
    name: 'CANYON BRIDGES', sub: 'Mission 2 — Cross the gorge and the oasis caves', bg: 'arch', music: 'stage2', boss: 'gunship',
    build(b) {
      b.ground(1000).e('gunner', 750).prop('palm', 250);
      b.bridge(700).prop('falls', 365, GY - 350).e('saber', 300, { y: GY }).e('dog', 560, { y: GY });
      b.ground(700).e('bazooka', 450).crate(150, GY, 1, 'S');
      b.check(60).supply(300, 'G');
      // new threat: jetpack troopers over a long bridge
      b.ground(400).bridge(600).ground(700).fight(150, 'INCOMING FLYERS!', [[['jetpack', FROM_R, 0]], [['jetpack', FROM_R, 0], ['gunner', FROM_R, 120]]]);
      // jungle oasis
      b.zone('jungle', 2100);
      b.ground(700).prop('palm', 100).prop('palm', 330, GY, { fg: true }).prop('palm', 560).prop('falls', 610, GY - 260).e('saber', 420).e('saber', 560);
      b.ground(700, GY - 80).prop('palm', 200, GY - 80).e('grenadier', 380, { y: GY - 80 }).crate(140, GY - 80);
      b.ground(700).prop('palm', 200, GY, { fg: true }).prop('mech', 380).supply(560, 'hp').check(20);
      // caves: heavier robots
      b.zone('cave', 2300);
      b.ground(900).e('robot', 650).ledge(250, GY - 170, 220);
      b.ground(700).e('gunner', 300).e('shield', 560);
      b.pit(160).ground(800).fight(300, 'CAVE AMBUSH!', [[['dog', FROM_R, 0], ['dog', FROM_L, 40]], [['robot', FROM_R, 0]], [['shield', FROM_R, 0], ['gunner', FROM_R, 200]]]);
      b.ground(500).check(80).supply(300, 'G');
      b.bridge(800).prop('falls', 580, GY - 245).e('saber', 300, { y: GY }).e('gunner', 650, { y: GY });
      b.ground(900).e('heli', 700, { y: 220 }).tower(300);
      b.ground(700).supply(250, 'hp').check(400);
      b.arenaStart = b.x; b.ground(1500); b.arenaEnd = b.x; b.ground(900);
    },
  },
  {
    name: 'FORTRESS ROAD', sub: 'Mission 3 — Storm the mountain walls', bg: 'castle', music: 'stage', boss: 'warlord',
    build(b) {
      b.ground(900).prop('banner', 420).e('shield', 650).tower(250, 'gunner');
      b.ground(700, GY - 100).e('gunner', 320, { y: GY - 100 }).e('bazooka', 560, { y: GY - 100 });
      b.ground(700).e('robot', 460).crate(150, GY, 1, 'H');
      b.check(80).supply(300, 'hp');
      b.pit(160).ground(500).pit(160).ground(800).e('dog', 300).e('dog', 380).e('saber', 600).ledge(200, GY - 150, 200);
      b.ground(1300).prop('mech', 200).fight(650, 'WALL GARRISON!', [[['saber', FROM_R, 0], ['shield', FROM_R, 160]], [['para', 0, 0.3], ['para', 0, 0.75], ['jetpack', FROM_R, 0]], [['robot', FROM_R, 0], ['dog', FROM_L, 0]]]);
      b.ground(500).check(60).supply(300, 'G');
      b.ground(900).e('shield', 500).e('shield', 700).e('grenadier', 850);
      b.ground(700, GY - 80).e('robot', 420, { y: GY - 80 });
      b.bridge(600).e('saber', 300, { y: GY });
      b.zone('cave', 1700);
      b.ground(900).e('robot', 420).e('gunner', 760).ledge(300, GY - 160, 240);
      b.ground(800).e('jeep', 650).supply(150, 'hp').check(100);
      b.ground(900).tower(150).prop('banner', 380).tower(520).e('bazooka', 760);
      b.ground(600).supply(200, 'G').check(380);
      b.arenaStart = b.x; b.ground(1500); b.arenaEnd = b.x; b.ground(900);
    },
  },
  {
    name: 'SUNSET CITADEL', sub: 'Final mission — Topple the Warlord General', bg: 'sunset', music: 'stage2', boss: 'general',
    build(b) {
      b.ground(900).e('saber', 520).e('dog', 700).prop('palm', 200).prop('brazier', 380);
      b.ground(800).e('robot', 520).crate(220, GY, 1, 'R');
      b.check(80).supply(400, 'hp');
      b.bridge(600).e('shield', 300, { y: GY });
      b.ground(700, GY - 90).e('bazooka', 320, { y: GY - 90 }).e('grenadier', 520, { y: GY - 90 });
      b.ground(1200).prop('mech', 200).fight(600, 'CITADEL GATE!', [[['saber', FROM_R, 0], ['saber', FROM_L, 0], ['gunner', FROM_R, 200]], [['jetpack', FROM_R, 0], ['jetpack', FROM_L, 0]], [['robot', FROM_R, 0], ['shield', FROM_R, 220]]]);
      b.ground(500).check(60).supply(300, 'G');
      b.zone('jungle', 1500);
      b.ground(900).prop('palm', 150, GY, { fg: true }).prop('palm', 450).e('saber', 420).e('gunner', 700);
      b.ground(700).e('robot', 450);
      b.pit(160).ground(800).e('jeep', 600).ledge(100, GY - 160, 240).check(40);
      b.ground(900).e('heli', 600, { y: 200 }).e('shield', 720).tower(220);
      b.zone('cave', 1600);
      b.ground(900).prop('brazier', 185).prop('brazier', 600).e('robot', 420).e('robot', 760);
      b.ground(800).e('grenadier', 300).e('bazooka', 560).crate(180, GY, 2, 'H');
      b.ground(600).supply(200, 'hp').supply(360, 'G').check(450);
      b.arenaStart = b.x; b.ground(1500); b.arenaEnd = b.x; b.ground(900);
    },
  },
];
function buildStage(i) {
  const st = STAGES[i], b = new Builder();
  st.build(b);
  const rock = b.solids.filter(s => s.kind === 'rock').sort((a, c) => a.x - c.x), merged = [];
  for (const s of rock) {
    const l = merged[merged.length - 1];
    if (l && l.y === s.y && Math.abs(l.x + l.w - s.x) < 1) l.w += s.w; else merged.push(Object.assign({}, s));
  }
  b.solids = merged.concat(b.solids.filter(s => s.kind !== 'rock'));
  return {
    def: st, index: i, length: b.arenaEnd, solids: b.solids, plats: b.plats, spawns: b.spawns.sort((a, c) => a.x - c.x),
    props: b.props, zones: b.zones, pits: b.pits, fights: b.fights.sort((a, c) => a.x - c.x), flags: b.flags, supplies: b.supplies,
    arenaStart: b.arenaStart, arenaEnd: b.arenaEnd,
  };
}
