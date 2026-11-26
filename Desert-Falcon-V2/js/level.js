'use strict';
// ---------- level construction ----------
// A stage is built left-to-right with a cursor. Solids are full blocks (ground, plateaus, crates);
// plats are one-way surfaces (bridges, ledges, tower decks).
class Builder {
  constructor() {
    this.x = 0; this.base = 0; this.solids = []; this.plats = []; this.spawns = []; this.props = []; this.zones = [];
    this.checkpoints = [0]; this.triggers = [];
  }
  ground(len, y = GY) { this.base = this.x; this.solids.push({ x: this.x, y, w: len, h: 1400 - y, kind: 'rock' }); this.x += len; return this; }
  pit(len) { this.base = this.x; this.x += len; return this; }
  bridge(len) { this.base = this.x; this.plats.push({ x: this.x - 24, y: GY, w: len + 48, kind: 'bridge' }); this.x += len; return this; }
  ledge(dx, y, w) { this.plats.push({ x: this.base + dx, y, w, kind: 'ledge' }); return this; }
  crate(dx, y = GY, stack = 1) {
    for (let i = 0; i < stack; i++) this.solids.push({ x: this.base + dx, y: y - 48 * (i + 1), w: 100, h: 48, kind: 'crate', hp: 4, crate: true });
    return this;
  }
  e(type, dx, o = {}) { this.spawns.push(Object.assign({ type, x: this.base + dx }, o)); return this; }
  wave(dx, list) { this.triggers.push({ x: this.base + dx, kind: 'wave', list }); return this; }
  prop(type, dx, y = GY, o = {}) { this.props.push(Object.assign({ type, x: this.base + dx, y }, o)); return this; }
  tower(dx, enemy = 'gunner') {
    const x = this.base + dx;
    this.props.push({ type: 'tower', x: x + 75, y: GY, h: 330 });
    this.plats.push({ x: x + 12, y: GY - 182, w: 128, kind: 'deck' });
    if (enemy) this.spawns.push({ type: enemy, x: x + 76, y: GY - 182, perch: true });
    return this;
  }
  zone(kind, len) { this.zones.push({ kind, x0: this.x, x1: this.x + len }); return this; }
  check() { this.checkpoints.push(this.x + 60); return this; }
}

const STAGES = [
  {
    name: 'DUNE RUINS', sub: 'Mission 1 — Break through the desert outpost', bg: 'ruins', music: 'stage', boss: 'tank',
    build(b) {
      b.ground(900).prop('palm', 300, GY, { s: 1.1 }).e('saber', 700);
      b.ground(700).e('gunner', 250).e('saber', 450).crate(560).prop('palm', 100, GY, { fg: true });
      b.check();
      b.ground(500).ledge(150, GY - 150, 220).e('dog', 400);
      b.pit(170);
      b.ground(800).e('gunner', 300).e('grenadier', 640).crate(560).tower(60, null);
      b.ground(700, GY - 90).e('saber', 300, { y: GY - 90 }).e('bazooka', 560, { y: GY - 90 });
      b.check();
      b.ground(900).prop('palm', 200).e('dog', 450).e('dog', 520).wave(300, [['para', 300], ['para', 520]]);
      b.ground(600).prop('mech', 260).crate(450, GY, 2);
      b.check();
      b.ground(900).e('shield', 500).e('gunner', 800).ledge(200, GY - 160, 260);
      b.pit(190);
      b.ground(900).tower(200).e('saber', 600).e('bazooka', 820);
      b.ground(1100).e('jeep', 900).prop('palm', 400, GY, { fg: true });
      b.check();
      b.ground(700).e('grenadier', 300).e('grenadier', 600).crate(240).crate(540);
      b.arenaStart = b.x; b.ground(1500); b.arenaEnd = b.x; b.ground(900);
    },
  },
  {
    name: 'CANYON BRIDGES', sub: 'Mission 2 — Cross the gorge and the oasis caves', bg: 'arch', music: 'stage2', boss: 'gunship',
    build(b) {
      b.ground(800).e('gunner', 600).prop('palm', 250);
      b.bridge(700).e('saber', 300, { y: GY }).e('dog', 600, { y: GY });
      b.ground(600).e('bazooka', 350).crate(150);
      b.check();
      b.ground(400).bridge(500).ground(500).wave(0, [['jetpack', 200], ['jetpack', 420]]).e('gunner', 1250);
      b.zone('jungle', 2000);
      b.ground(700).prop('palm', 100).prop('palm', 330, GY, { fg: true }).prop('palm', 560).e('saber', 400).e('saber', 520);
      b.ground(600, GY - 70).prop('palm', 200, GY - 70).e('grenadier', 300, { y: GY - 70 }).crate(120, GY - 70);
      b.ground(700).prop('palm', 200, GY, { fg: true }).prop('mech', 380).e('dog', 600);
      b.check();
      b.zone('cave', 2200);
      b.ground(800).e('robot', 600).ledge(250, GY - 170, 220);
      b.ground(700).e('gunner', 300).e('shield', 560);
      b.pit(200);
      b.ground(700).e('robot', 500).crate(200);
      b.check();
      b.ground(500).bridge(800).e('saber', 300, { y: GY }).e('gunner', 650, { y: GY }).wave(300, [['para', 200], ['jetpack', 400], ['para', 600]]);
      b.ground(900).e('heli', 700, { y: 220 }).tower(300);
      b.ground(600).e('bazooka', 400).e('dog', 500);
      b.arenaStart = b.x; b.ground(1500); b.arenaEnd = b.x; b.ground(900);
    },
  },
  {
    name: 'FORTRESS ROAD', sub: 'Mission 3 — Storm the mountain walls', bg: 'castle', music: 'stage', boss: 'warlord',
    build(b) {
      b.ground(800).e('shield', 600).tower(250, 'gunner');
      b.ground(600, GY - 100).e('gunner', 300, { y: GY - 100 }).e('bazooka', 500, { y: GY - 100 });
      b.ground(500).e('robot', 380);
      b.check();
      b.pit(180).ground(500).pit(180).ground(700).e('dog', 300).e('dog', 380).e('saber', 600).ledge(200, GY - 150, 200);
      b.ground(700).prop('mech', 200).crate(450, GY, 2).wave(400, [['para', 200], ['para', 400], ['jetpack', 600]]);
      b.check();
      b.ground(900).e('shield', 500).e('shield', 700).e('grenadier', 850);
      b.ground(700, GY - 80).e('robot', 400, { y: GY - 80 });
      b.bridge(600).e('saber', 300, { y: GY });
      b.check();
      b.zone('cave', 1600);
      b.ground(900).e('robot', 400).e('gunner', 750).ledge(300, GY - 160, 240);
      b.ground(700).e('jeep', 600);
      b.ground(800).tower(150).tower(500).e('bazooka', 700);
      b.arenaStart = b.x; b.ground(1500); b.arenaEnd = b.x; b.ground(900);
    },
  },
  {
    name: 'SUNSET CITADEL', sub: 'Final mission — Topple the Warlord General', bg: 'sunset', music: 'stage2', boss: 'general',
    build(b) {
      b.ground(800).e('saber', 500).e('dog', 650).prop('palm', 200);
      b.ground(700).e('robot', 450).crate(200).wave(300, [['jetpack', 300], ['jetpack', 500]]);
      b.check();
      b.bridge(600).e('shield', 300, { y: GY });
      b.ground(600, GY - 90).e('bazooka', 300, { y: GY - 90 }).e('grenadier', 480, { y: GY - 90 });
      b.ground(600).prop('mech', 200).e('dog', 450).e('dog', 520);
      b.check();
      b.zone('jungle', 1400);
      b.ground(800).prop('palm', 150, GY, { fg: true }).prop('palm', 450).e('saber', 400).e('gunner', 650).wave(200, [['para', 300], ['para', 500]]);
      b.ground(600).e('robot', 400);
      b.check();
      b.pit(200).ground(700).e('jeep', 550).ledge(100, GY - 160, 240);
      b.ground(900).e('heli', 600, { y: 200 }).e('shield', 700).tower(200);
      b.check();
      b.zone('cave', 1500);
      b.ground(800).e('robot', 400).e('robot', 700);
      b.ground(700).e('grenadier', 300).e('bazooka', 550).crate(180, GY, 2);
      b.arenaStart = b.x; b.ground(1500); b.arenaEnd = b.x; b.ground(900);
    },
  },
];
function buildStage(i) {
  const st = STAGES[i], b = new Builder();
  st.build(b);
  // merge touching rock blocks of equal height so seams don't show
  const rock = b.solids.filter(s => s.kind === 'rock').sort((a, c) => a.x - c.x), merged = [];
  for (const s of rock) {
    const l = merged[merged.length - 1];
    if (l && l.y === s.y && Math.abs(l.x + l.w - s.x) < 1) l.w += s.w; else merged.push(Object.assign({}, s));
  }
  b.solids = merged.concat(b.solids.filter(s => s.kind !== 'rock'));
  return {
    def: st, index: i, length: b.arenaEnd, solids: b.solids, plats: b.plats, spawns: b.spawns.sort((a, c) => a.x - c.x),
    props: b.props, zones: b.zones, checkpoints: b.checkpoints, triggers: b.triggers,
    arenaStart: b.arenaStart, arenaEnd: b.arenaEnd,
  };
}
