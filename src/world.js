// The forest, the clearing, the pond and the fire.
//
// Everything here is geometry: there is nothing to load and nothing to fail.
// Every tree, stone and branch shares one geometry and one material at module
// level, so a hundred objects are a hundred draw calls of the cheapest kind.

import * as THREE from 'three';
import { WORLD } from './config.js';

const TREE_COUNT = 62;
const BRANCH_START = 26;
const BRANCH_RESPAWN = 6;

const SKY_DAY = new THREE.Color(0x86b0cf);
const SKY_DUSK = new THREE.Color(0x2e4459);
const SKY_NIGHT = new THREE.Color(0x070c14);

const SUN_DAY = new THREE.Color(0xfff0cf);
const SUN_DUSK = new THREE.Color(0xffb066);
const SUN_NIGHT = new THREE.Color(0xb9cbff);

const AMBIENT_DAY = new THREE.Color(0xd6e6f5);
const AMBIENT_NIGHT = new THREE.Color(0x93b4d8);

const TRUNK_GEO = new THREE.CylinderGeometry(0.26, 0.44, 1, 7);
const CONE_GEO = new THREE.ConeGeometry(1, 1, 8);
const STONE_GEO = new THREE.DodecahedronGeometry(0.19, 0);
const LOG_GEO = new THREE.CylinderGeometry(0.1, 0.1, 1.2, 6);
const BENCH_GEO = new THREE.CylinderGeometry(0.16, 0.18, 1.9, 7);
const BRANCH_GEO = new THREE.CylinderGeometry(0.075, 0.09, 0.85, 5);
const TWIG_GEO = new THREE.CylinderGeometry(0.04, 0.05, 0.34, 4);
const FLAME_GEO = new THREE.ConeGeometry(0.26, 0.9, 7);
const RING_GEO = new THREE.RingGeometry(0.975, 1.02, 72);
const DISC_GEO = new THREE.CircleGeometry(1, 48);

const TRUNK_MAT = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 });
const LEAF_DARK = new THREE.MeshStandardMaterial({ color: 0x1d4432, roughness: 1 });
const LEAF_LIGHT = new THREE.MeshStandardMaterial({ color: 0x2a5c3c, roughness: 1 });
const STONE_MAT = new THREE.MeshStandardMaterial({ color: 0x707078, roughness: 1 });
const WOOD_MAT = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 1 });
const ASH_MAT = new THREE.MeshStandardMaterial({ color: 0x241d18, roughness: 1 });

const CHEST_COUNT = 10;

// The cabin behind the fire: its footprint, and the boxes that make it solid.
const HOUSE_SPOT = { x: 0, z: -8.4 };
const HOUSE_SIZE = { w: 5.2, d: 4.4, h: 2.6, door: 1.4 };

const HOUSE_WALL_MAT = new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 1 });
const HOUSE_DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x4b3622, roughness: 1 });
const HOUSE_ROOF_MAT = new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: 1 });
const HOUSE_FLOOR_MAT = new THREE.MeshStandardMaterial({ color: 0x5c4126, roughness: 1 });
const HOUSE_LAMP_MAT = new THREE.MeshBasicMaterial({ color: 0xffc46a });

const CHEST_BODY_GEO = new THREE.BoxGeometry(0.7, 0.42, 0.5);const CHEST_LID_GEO = new THREE.BoxGeometry(0.74, 0.16, 0.54);
const CHEST_STRAP_GEO = new THREE.BoxGeometry(0.07, 0.46, 0.52);
const CHEST_GLOW_GEO = new THREE.SphereGeometry(0.11, 8, 6);
const CHEST_DISC_GEO = new THREE.CircleGeometry(0.85, 20);

const CHEST_WOOD_MAT = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 1 });
const CHEST_DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x452d1c, roughness: 1 });
const CHEST_GLOW_MAT = new THREE.MeshBasicMaterial({ color: 0xffc66d });
const CHEST_DISC_MAT = new THREE.MeshBasicMaterial({
  color: 0xffb45a,
  transparent: true,
  opacity: 0.12,
  depthWrite: false,
  side: THREE.DoubleSide,
});

// Ruined cabins out in the woods: shells of walls with a chest inside.
const RUIN_SPOTS = [
  { x: -19, z: 15 },
  { x: 24, z: 19 },
  { x: -25, z: -19 },
  { x: 15, z: -30 },
];
const RUIN_SIZE = { w: 4.6, d: 4.2, h: 2.2 };

const RUIN_WALL_MAT = new THREE.MeshStandardMaterial({ color: 0x5c4530, roughness: 1 });
const RUIN_FLOOR_MAT = new THREE.MeshStandardMaterial({ color: 0x483524, roughness: 1 });
const RUIN_BEAM_MAT = new THREE.MeshStandardMaterial({ color: 0x30241a, roughness: 1 });
const RUIN_GLOW_MAT = new THREE.MeshBasicMaterial({ color: 0xff9a5a });

const BEAM_GEO = new THREE.CylinderGeometry(0.11, 0.13, 3.2, 6);
const GRASS_GEO = new THREE.ConeGeometry(0.16, 0.66, 4);
const GRASS_MAT = new THREE.MeshStandardMaterial({ color: 0x2f5c33, roughness: 1 });
const GRASS_DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x274d2b, roughness: 1 });
const BOULDER_GEO = new THREE.DodecahedronGeometry(0.55, 0);

// The workbench at the camp, and what is made with it: fences and spike traps.
const WORKBENCH_SPOT = { x: 3.9, z: -2.0 };
const STONE_START = 14;
// How many blows a fence takes before it falls.
const WALL_HITS = 4;

const WORKBENCH_TOP_MAT = new THREE.MeshStandardMaterial({ color: 0x7b5632, roughness: 1 });
const POST_GEO = new THREE.CylinderGeometry(0.07, 0.085, 1.2, 6);
const PLANK_GEO = new THREE.BoxGeometry(2.5, 0.16, 0.09);
const TRAP_BASE_GEO = new THREE.BoxGeometry(0.9, 0.1, 0.9);
const TRAP_SPIKE_GEO = new THREE.ConeGeometry(0.07, 0.3, 5);

// What a chest can hold: food is a little more likely than a tool.
const CHEST_LOOT_TABLE = [
  'lamp',
  'lamp',
  'axe',
  'axe',
  'spear',
  'spear',
  'pick',
  'pick',
  'jerky',
  'jerky',
  'jerky',
  'berries',
  'berries',
  'berries',
];

// The flames climb from warm orange to a white-hot yellow as the fire grows.
const FLAME_TINTS = [
  [0xffb03a, 0xff7a26, 0xffe08a],
  [0xffbd45, 0xff8a2e, 0xffe89a],
  [0xffcc55, 0xff9a3a, 0xfff0aa],
  [0xffd966, 0xffad4d, 0xfff6c0],
  [0xffe680, 0xffc266, 0xfffbe0],
];

const rand = (min, max) => min + Math.random() * (max - min);

function makeTree(height) {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(TRUNK_GEO, TRUNK_MAT);
  trunk.scale.set(1, height * 0.62, 1);
  trunk.position.y = height * 0.31;
  group.add(trunk);

  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(CONE_GEO, i % 2 === 0 ? LEAF_DARK : LEAF_LIGHT);
    const width = height * (0.3 - i * 0.065);
    cone.scale.set(width, height * 0.34, width);
    cone.position.y = height * (0.52 + i * 0.17);
    group.add(cone);
  }

  return group;
}

function groundTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#294a2c';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#33603a' : '#1f3a22';
    const r = rand(0.5, 2.1);
    ctx.fillRect(rand(0, size), rand(0, size), r, r);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(14, 14);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.trees = [];
    this.branches = [];
    this.chests = [];
    // The walls of the ruins, as boxes the player cannot walk through.
    this.walls = [];
    // Stones to pick up, and what the workbench has built.
    this.stones = [];
    this.placed = [];
    this.traps = [];
    this.boulders = [];
    // The fences the player has put up, which the monster can break down.
    this.builtWalls = [];
    this.stoneTimer = 0;
    this.workbench = null;
    this.time = 0;
    this.branchTimer = 0;
    this.sky = new THREE.Color();

    this.build();
  }

  build() {
    const scene = this.scene;
    scene.background = new THREE.Color(0x2e4459);
    scene.fog = new THREE.FogExp2(0x2e4459, 0.026);

    this.ambient = new THREE.AmbientLight(0x93b4d8, 0.95);
    scene.add(this.ambient);

    this.moon = new THREE.DirectionalLight(0xb9cbff, 0.55);
    this.moon.position.set(-16, 28, 12);
    scene.add(this.moon);

    this.buildGround();
    this.buildPond();
    this.buildTrees();
    this.buildDistantForest();
    this.buildGrass();
    this.buildRocks();
    this.buildHouse();
    this.buildChests();
    this.buildRuins();
    this.buildBoulders();
    this.buildStones();
    this.buildWorkbench();
    this.buildCamp();
    this.spawnBranches(BRANCH_START);
  }

  buildGround() {
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(WORLD.radius + 8, 56),
      new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);
  }

  buildPond() {
    const { x, z, rx, rz } = WORLD.pond;

    const bank = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshStandardMaterial({ color: 0x3a311f, roughness: 1 })
    );
    bank.rotation.x = -Math.PI / 2;
    bank.scale.set(rx + 1.4, rz + 1.4, 1);
    bank.position.set(x, 0.02, z);
    this.scene.add(bank);

    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x1d4f6b,
      roughness: 0.15,
      metalness: 0.35,
      transparent: true,
      opacity: 0.92,
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.scale.set(rx, rz, 1);
    water.position.set(x, 0.06, z);
    this.scene.add(water);
  }

  buildTrees() {
    for (let i = 0; i < TREE_COUNT; i++) {
      const spot = this.randomSpot(10, WORLD.radius - 4, 3.2);
      const height = rand(6.5, 10.5);
      const group = makeTree(height);
      group.position.set(spot.x, 0, spot.z);
      group.rotation.y = rand(0, Math.PI * 2);
      this.scene.add(group);

      this.trees.push({
        x: spot.x,
        z: spot.z,
        radius: 0.62,
        maxGiven: 3,
        given: 0,
        hits: 0,
        shake: 0,
        depleted: false,
        group,
      });
    }
  }

  buildCamp() {
    const fireRing = new THREE.Group();
    this.scene.add(fireRing);

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const stone = new THREE.Mesh(STONE_GEO, STONE_MAT);
      stone.position.set(Math.cos(angle) * 0.8, 0.07, Math.sin(angle) * 0.8);
      stone.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      stone.scale.setScalar(rand(0.8, 1.25));
      fireRing.add(stone);
    }

    const ash = new THREE.Mesh(new THREE.CircleGeometry(0.72, 20), ASH_MAT);
    ash.rotation.x = -Math.PI / 2;
    ash.position.y = 0.03;
    fireRing.add(ash);

    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(LOG_GEO, WOOD_MAT);
      const angle = (i / 4) * Math.PI;
      log.rotation.z = Math.PI / 2;
      log.rotation.y = angle;
      log.position.y = 0.14 + i * 0.05;
      fireRing.add(log);
    }

    // Benches, so the clearing reads as somebody's camp.
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + 0.6;
      const bench = new THREE.Mesh(BENCH_GEO, WOOD_MAT);
      bench.rotation.z = Math.PI / 2;
      bench.rotation.y = angle + Math.PI / 2;
      bench.position.set(Math.cos(angle) * 3.1, 0.17, Math.sin(angle) * 3.1);
      this.scene.add(bench);
    }

    // Flames: cheap emissive cones, no light per flame. Their tint and their
    // size both follow the fire's level.
    this.flames = new THREE.Group();
    const flameMats = [
      new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, opacity: 0.9 }),
      new THREE.MeshBasicMaterial({ color: 0xff7a26, transparent: true, opacity: 0.75 }),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95 }),
    ];
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const flame = new THREE.Mesh(FLAME_GEO, flameMats[i % flameMats.length]);
      flame.position.set(Math.cos(angle) * 0.24, 0.55, Math.sin(angle) * 0.24);
      flame.userData.phase = rand(0, Math.PI * 2);
      flame.userData.baseY = 0.5 + rand(-0.04, 0.06);
      flame.userData.base = i % 3 === 2 ? 0.55 : 0.95;
      this.flames.add(flame);
    }
    this.flames.visible = false;
    this.scene.add(this.flames);

    this.flameMaterials = flameMats;
    this.fireLevel = 1;
    this.flameScale = 1;
    this.flameScaleTarget = 1;

    this.fireLight = new THREE.PointLight(0xff9a4a, 0, 30, 1.7);
    this.fireLight.position.set(0, 1.1, 0);
    this.scene.add(this.fireLight);

    // The safety circle: a ring scaled to the radius, plus a faint disc.
    this.ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xffa559,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.discMaterial = new THREE.MeshBasicMaterial({
      color: 0xffa559,
      transparent: true,
      opacity: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.safety = new THREE.Group();
    const ring = new THREE.Mesh(RING_GEO, this.ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    this.safety.add(ring);
    const disc = new THREE.Mesh(DISC_GEO, this.discMaterial);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.01;
    this.safety.add(disc);
    this.safety.position.y = 0.05;
    this.safety.scale.setScalar(WORLD.safeRadii[1]);
    this.safety.visible = false;
    this.scene.add(this.safety);
  }

  /// The cabin at the camp: walls, a doorway, a roof, a bench to keep things on
  /// and a lamp over the door. Its walls become boxes the player cannot walk
  /// through.
  buildHouse() {
    const { w, d, h, door } = HOUSE_SIZE;
    const group = new THREE.Group();
    group.position.set(HOUSE_SPOT.x, 0, HOUSE_SPOT.z);
    this.scene.add(group);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), HOUSE_FLOOR_MAT);
    floor.position.y = 0.08;
    group.add(floor);

    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), HOUSE_WALL_MAT);
    back.position.set(0, h / 2, -d / 2 + 0.1);
    group.add(back);

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, d), HOUSE_WALL_MAT);
      wall.position.set(side * (w / 2 - 0.1), h / 2, 0);
      group.add(wall);
    }

    const sideWidth = (w - door) / 2;
    for (const side of [-1, 1]) {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(sideWidth, h, 0.2), HOUSE_WALL_MAT);
      piece.position.set(side * (door / 2 + sideWidth / 2), h / 2, d / 2 - 0.1);
      group.add(piece);
    }

    const lintelHeight = h - 2.1;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(door, lintelHeight, 0.2), HOUSE_WALL_MAT);
    lintel.position.set(0, 2.1 + lintelHeight / 2, d / 2 - 0.1);
    group.add(lintel);

    // A gable roof of two sloping slabs meeting at the ridge.
    const roofDepth = d / 2 + 0.5;
    const roofAngle = 0.34;
    for (const side of [-1, 1]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.16, roofDepth), HOUSE_ROOF_MAT);
      slab.position.set(0, h + 0.34, side * (roofDepth / 2 - 0.15));
      slab.rotation.x = side * roofAngle;
      group.add(slab);
    }

    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.7), HOUSE_DARK_MAT);
    bench.position.set(0, 0.25, -d / 2 + 0.8);
    group.add(bench);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), HOUSE_LAMP_MAT);
    lamp.position.set(0, 2.25, d / 2 + 0.2);
    group.add(lamp);

    // The same walls, as world-space boxes for the walk collision.
    const cx = HOUSE_SPOT.x;
    const cz = HOUSE_SPOT.z;
    const boxes = [
      { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz - d / 2 + 0.2 },
      { minX: cx - w / 2, maxX: cx - w / 2 + 0.2, minZ: cz - d / 2, maxZ: cz + d / 2 },
      { minX: cx + w / 2 - 0.2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 },
      { minX: cx - w / 2, maxX: cx - door / 2, minZ: cz + d / 2 - 0.2, maxZ: cz + d / 2 },
      { minX: cx + door / 2, maxX: cx + w / 2, minZ: cz + d / 2 - 0.2, maxZ: cz + d / 2 },
      {
        minX: cx - 1.2,
        maxX: cx + 1.2,
        minZ: cz - d / 2 + 0.45,
        maxZ: cz - d / 2 + 1.15,
      },
    ];

    this.house = {
      doorX: cx,
      doorZ: cz + d / 2 + 0.5,
      boxes,
    };
  }

  /// A clear spot between two radii, never in the pond and never in the cabin.
  randomSpot(minRadius, maxRadius, pondPad = 2) {
    for (let i = 0; i < 40; i++) {
      const angle = rand(0, Math.PI * 2);
      const distance = rand(minRadius, maxRadius);
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      if (this.inPond(x, z, pondPad)) continue;
      if (this.insideHouse(x, z, 2)) continue;
      if (this.insideRuin(x, z, 2.2)) continue;
      return { x, z };
    }
    return { x: 0, z: minRadius };
  }

  insideHouse(x, z, pad = 0) {
    return (
      Math.abs(x - HOUSE_SPOT.x) < HOUSE_SIZE.w / 2 + pad &&
      Math.abs(z - HOUSE_SPOT.z) < HOUSE_SIZE.d / 2 + pad
    );
  }

  inPond(x, z, pad = 0) {
    const pond = WORLD.pond;
    const nx = (x - pond.x) / (pond.rx + pad);
    const nz = (z - pond.z) / (pond.rz + pad);
    return nx * nx + nz * nz < 1;
  }

  insideRuin(x, z, pad = 0) {
    for (const spot of RUIN_SPOTS) {
      if (Math.abs(x - spot.x) < RUIN_SIZE.w / 2 + pad && Math.abs(z - spot.z) < RUIN_SIZE.d / 2 + pad) {
        return true;
      }
    }
    return false;
  }

  /// The trees that close the forest in: far past where anyone walks, drawn in
  /// three instanced calls so a lost, crowded forest costs almost nothing.
  buildDistantForest() {
    const count = 210;
    const trunks = new THREE.InstancedMesh(TRUNK_GEO, TRUNK_MAT, count);
    const dark = new THREE.InstancedMesh(CONE_GEO, LEAF_DARK, count);
    const light = new THREE.InstancedMesh(CONE_GEO, LEAF_LIGHT, count);

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const distance = rand(WORLD.radius + 2, WORLD.radius + 24);
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      const height = rand(7, 12.5);

      position.set(x, height * 0.31, z);
      scale.set(1, height * 0.62, 1);
      matrix.compose(position, quaternion, scale);
      trunks.setMatrixAt(i, matrix);

      const width = height * 0.32;
      position.set(x, height * 0.55, z);
      scale.set(width, height * 0.36, width);
      matrix.compose(position, quaternion, scale);
      dark.setMatrixAt(i, matrix);

      position.set(x, height * 0.78, z);
      scale.set(width * 0.68, height * 0.3, width * 0.68);
      matrix.compose(position, quaternion, scale);
      light.setMatrixAt(i, matrix);
    }

    trunks.instanceMatrix.needsUpdate = true;
    dark.instanceMatrix.needsUpdate = true;
    light.instanceMatrix.needsUpdate = true;

    this.scene.add(trunks);
    this.scene.add(dark);
    this.scene.add(light);
  }

  /// Tufts of grass over the whole clearing: one instanced call.
  buildGrass() {
    const count = 1200;
    const grass = new THREE.InstancedMesh(GRASS_GEO, GRASS_MAT, count);
    const shade = new THREE.InstancedMesh(GRASS_GEO, GRASS_DARK_MAT, Math.floor(count / 3));

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();

    let darkIndex = 0;
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const distance = rand(2.2, WORLD.radius - 1);
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      if (this.inPond(x, z, 0.4) || this.insideHouse(x, z, 0.2) || this.insideRuin(x, z, -1.4)) {
        // A scale of zero keeps the instance out of sight without a reindex.
        matrix.makeScale(0, 0, 0);
        grass.setMatrixAt(i, matrix);
        continue;
      }

      const height = rand(0.6, 1.5);
      euler.set(rand(-0.16, 0.16), rand(0, Math.PI * 2), rand(-0.16, 0.16));
      quaternion.setFromEuler(euler);
      position.set(x, height * 0.3, z);
      scale.set(rand(0.7, 1.3), height, rand(0.7, 1.3));
      matrix.compose(position, quaternion, scale);
      grass.setMatrixAt(i, matrix);

      if (i % 3 === 0 && darkIndex < shade.count) {
        shade.setMatrixAt(darkIndex, matrix);
        darkIndex += 1;
      }
    }

    for (let i = darkIndex; i < shade.count; i++) {
      matrix.makeScale(0, 0, 0);
      shade.setMatrixAt(i, matrix);
    }

    grass.instanceMatrix.needsUpdate = true;
    shade.instanceMatrix.needsUpdate = true;
    this.scene.add(grass);
    this.scene.add(shade);
  }

  /// Boulders and stones scattered through the trees.
  buildRocks() {
    const count = 140;
    const rocks = new THREE.InstancedMesh(BOULDER_GEO, STONE_MAT, count);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const distance = rand(5, WORLD.radius + 8);
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;

      if (this.inPond(x, z, 1) || this.insideHouse(x, z, 2) || this.insideRuin(x, z, 1.6)) {
        matrix.makeScale(0, 0, 0);
        rocks.setMatrixAt(i, matrix);
        continue;
      }

      const size = rand(0.35, 1.35);
      euler.set(rand(0, 3), rand(0, 3), rand(0, 3));
      quaternion.setFromEuler(euler);
      position.set(x, size * 0.34, z);
      scale.set(size, size * rand(0.6, 0.9), size);
      matrix.compose(position, quaternion, scale);
      rocks.setMatrixAt(i, matrix);
    }

    rocks.instanceMatrix.needsUpdate = true;
    this.scene.add(rocks);
  }

  /// Four broken cabins far out in the woods, each with a chest inside and a
  /// lamp that still burns at the door.
  buildRuins() {
    const { w, d, h } = RUIN_SIZE;

    for (const spot of RUIN_SPOTS) {
      const group = new THREE.Group();
      group.position.set(spot.x, 0, spot.z);
      this.scene.add(group);

      const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), RUIN_FLOOR_MAT);
      floor.position.y = 0.07;
      group.add(floor);

      const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), RUIN_WALL_MAT);
      back.position.set(0, h / 2, -d / 2 + 0.09);
      group.add(back);

      const left = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, d), RUIN_WALL_MAT);
      left.position.set(-w / 2 + 0.09, h / 2, 0);
      group.add(left);

      // The right wall has fallen in on itself.
      const broken = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 0.55, d * 0.6), RUIN_WALL_MAT);
      broken.position.set(w / 2 - 0.09, h * 0.275, -d * 0.2);
      group.add(broken);

      // The front, with a wide gap to walk through.
      for (const side of [-1, 1]) {
        const piece = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.3, h * 0.85, 0.18),
          RUIN_WALL_MAT
        );
        piece.position.set(side * w * 0.34, h * 0.42, d / 2 - 0.09);
        piece.rotation.z = side * 0.05;
        group.add(piece);
      }

      // Beams through what is left of the roof.
      for (let i = 0; i < 3; i++) {
        const beam = new THREE.Mesh(BEAM_GEO, RUIN_BEAM_MAT);
        beam.position.set(rand(-1.1, 1.1), h + rand(-0.1, 0.25), rand(-1.1, 1.1));
        beam.rotation.set(rand(-0.3, 0.3), rand(0, Math.PI), Math.PI / 2 + rand(-0.35, 0.35));
        group.add(beam);
      }

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), RUIN_GLOW_MAT);
      lamp.position.set(0, h * 0.78, d / 2 + 0.12);
      group.add(lamp);

      // What the player came for.
      this.addChest(spot.x, spot.z - d / 2 + 1.1);

      const cx = spot.x;
      const cz = spot.z;
      this.walls.push(
        { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz - d / 2 + 0.18 },
        { minX: cx - w / 2, maxX: cx - w / 2 + 0.18, minZ: cz - d / 2, maxZ: cz + d / 2 },
        { minX: cx + w / 2 - 0.18, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz - d * 0.1 },
        { minX: cx - w * 0.5, maxX: cx - w * 0.19, minZ: cz + d / 2 - 0.18, maxZ: cz + d / 2 },
        { minX: cx + w * 0.19, maxX: cx + w * 0.5, minZ: cz + d / 2 - 0.18, maxZ: cz + d / 2 }
      );
    }
  }

  spawnBranches(count) {
    for (let i = 0; i < count; i++) {
      const spot = this.randomSpot(3.4, 26, 2);
      this.addBranch(spot.x, spot.z);
    }
  }

  addBranch(x, z) {
    const group = new THREE.Group();
    const log = new THREE.Mesh(BRANCH_GEO, WOOD_MAT);
    log.rotation.z = Math.PI / 2;
    group.add(log);

    const twig = new THREE.Mesh(TWIG_GEO, WOOD_MAT);
    twig.rotation.z = Math.PI / 2.6;
    twig.position.set(0.12, 0.12, 0.1);
    group.add(twig);

    group.position.set(x, 0.1, z);
    group.rotation.y = rand(0, Math.PI * 2);
    group.rotation.z = rand(-0.12, 0.12);
    this.scene.add(group);

    this.branches.push({ x, z, group, taken: false });
  }

  takeBranch(branch) {
    if (branch.taken) return;
    branch.taken = true;
    this.scene.remove(branch.group);
    this.branches = this.branches.filter((item) => item !== branch);
  }

  // --- stones ------------------------------------------------------------

  /// Boulders big enough to break: the pickaxe takes stones off them.
  buildBoulders() {
    const spots = [];
    let attempts = 0;

    while (spots.length < 8 && attempts < 160) {
      attempts += 1;
      const spot = this.randomSpot(9, WORLD.radius - 8, 2);
      if (spots.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < 9)) continue;
      if (this.trees.some((tree) => Math.hypot(tree.x - spot.x, tree.z - spot.z) < 2.2)) continue;
      spots.push(spot);
    }

    for (const spot of spots) {
      const group = new THREE.Group();
      group.position.set(spot.x, 0, spot.z);

      for (let i = 0; i < 3; i++) {
        const rock = new THREE.Mesh(BOULDER_GEO, STONE_MAT);
        rock.position.set(rand(-0.3, 0.3), 0.34 + i * 0.05, rand(-0.3, 0.3));
        rock.scale.setScalar(rand(0.95, 1.45));
        rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        group.add(rock);
      }

      this.scene.add(group);
      this.boulders.push({
        x: spot.x,
        z: spot.z,
        group,
        hits: 0,
        shake: 0,
        depleted: false,
        radius: 0.78,
      });
    }
  }

  /// Swings at a boulder: two hits take a stone off it, and it may break up.
  hitRock(rock, power = 1) {
    if (!rock || rock.depleted) return { stones: 0, depleted: true };

    rock.shake = 0.35;
    rock.hits += power;

    let stones = 0;
    if (rock.hits >= 2) {
      rock.hits = 0;
      stones = 1;
      if (Math.random() < 0.5) {
        rock.depleted = true;
        rock.group.scale.set(0.72, 0.36, 0.72);
      }
    }

    return { stones, depleted: rock.depleted };
  }

  buildStones() {
    this.spawnStones(STONE_START);
  }

  spawnStones(count) {
    for (let i = 0; i < count; i++) {
      const spot = this.randomSpot(4, WORLD.radius - 8, 2);
      this.addStone(spot.x, spot.z);
    }
  }

  addStone(x, z) {
    const group = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const rock = new THREE.Mesh(STONE_GEO, STONE_MAT);
      rock.position.set(rand(-0.13, 0.13), 0.09 + i * 0.015, rand(-0.13, 0.13));
      rock.scale.setScalar(rand(0.85, 1.25));
      rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      group.add(rock);
    }

    group.position.set(x, 0, z);
    this.scene.add(group);
    this.stones.push({ x, z, group });
  }

  takeStone(stone) {
    this.scene.remove(stone.group);
    this.stones = this.stones.filter((item) => item !== stone);
  }

  // --- the workbench -----------------------------------------------------

  /// The bench where the pickaxe, the fences and the traps are made.
  buildWorkbench() {
    const group = new THREE.Group();
    group.position.set(WORKBENCH_SPOT.x, 0, WORKBENCH_SPOT.z);
    group.rotation.y = -0.45;
    this.scene.add(group);

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.13, 0.9), WORKBENCH_TOP_MAT);
    top.position.y = 0.9;
    group.add(top);

    for (const sx of [-0.65, 0.65]) {
      for (const sz of [-0.32, 0.32]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.88, 6), WOOD_MAT);
        leg.position.set(sx, 0.44, sz);
        group.add(leg);
      }
    }

    // A hammer and a planed board left on the bench.
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.42, 6), WOOD_MAT);
    handle.rotation.z = Math.PI / 2.6;
    handle.position.set(-0.32, 1.06, 0.06);
    group.add(handle);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.09), STONE_MAT);
    head.position.set(-0.5, 1.14, 0.06);
    group.add(head);

    const board = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.3), WOOD_MAT);
    board.position.set(0.35, 0.99, 0.02);
    board.rotation.y = 0.2;
    group.add(board);

    for (let i = 0; i < 3; i++) {
      const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 5), STONE_MAT);
      nail.position.set(0.62, 1.02, -0.28 + i * 0.14);
      group.add(nail);
    }

    this.workbench = { x: WORKBENCH_SPOT.x, z: WORKBENCH_SPOT.z };

    // The bench itself is solid.
    this.walls.push({
      minX: WORKBENCH_SPOT.x - 0.85,
      maxX: WORKBENCH_SPOT.x + 0.85,
      minZ: WORKBENCH_SPOT.z - 0.5,
      maxZ: WORKBENCH_SPOT.z + 0.5,
    });
  }

  // --- what the workbench builds -----------------------------------------

  /// A fence segment, standing across the way the player is facing. It holds
  /// four blows: each one tears a plank away, the fourth brings it down.
  placeWall(x, z, yaw) {
    const group = new THREE.Group();

    for (let i = 0; i < 3; i++) {
      const post = new THREE.Mesh(POST_GEO, WOOD_MAT);
      post.position.set((i - 1) * 1.08, 0.6, 0);
      group.add(post);
    }

    const planks = [];
    for (let i = 0; i < WALL_HITS; i++) {
      const plank = new THREE.Mesh(PLANK_GEO, WOOD_MAT);
      plank.position.set(0, 0.32 + i * 0.32, 0);
      group.add(plank);
      planks.push(plank);
    }

    // The fence runs along whichever axis the player is facing most.
    const alongX = Math.abs(Math.cos(yaw)) >= Math.abs(Math.sin(yaw));
    group.position.set(x, 0, z);
    group.rotation.y = alongX ? 0 : Math.PI / 2;
    this.scene.add(group);

    const box = alongX
      ? { minX: x - 1.25, maxX: x + 1.25, minZ: z - 0.2, maxZ: z + 0.2 }
      : { minX: x - 0.2, maxX: x + 0.2, minZ: z - 1.25, maxZ: z + 1.25 };

    this.walls.push(box);

    const wall = {
      kind: 'wall',
      x,
      z,
      alongX,
      group,
      box,
      planks,
      hp: WALL_HITS,
      shake: 0,
    };

    this.placed.push(wall);
    this.builtWalls.push(wall);
    return wall;
  }

  /// A blow on a fence. A plank comes away, and the last blow levels it.
  hitWall(wall) {
    if (!wall || wall.hp <= 0) return { broken: false, left: 0 };

    wall.hp -= 1;
    wall.shake = 0.5;

    // The planks go from the top down, one with each blow.
    const plank = wall.planks[wall.hp];
    if (plank) plank.visible = false;

    if (wall.hp > 0) return { broken: false, left: wall.hp };

    // The last blow: the passage opens and the fence is gone.
    this.scene.remove(wall.group);
    this.walls = this.walls.filter((box) => box !== wall.box);
    this.builtWalls = this.builtWalls.filter((item) => item !== wall);
    this.placed = this.placed.filter((item) => item !== wall);
    return { broken: true, left: 0 };
  }

  /// A square of spikes, flat on the ground.
  placeTrap(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const base = new THREE.Mesh(TRAP_BASE_GEO, WOOD_MAT);
    base.position.y = 0.05;
    group.add(base);

    const spikes = [];
    for (let i = 0; i < 9; i++) {
      const spike = new THREE.Mesh(TRAP_SPIKE_GEO, STONE_MAT);
      spike.position.set(((i % 3) - 1) * 0.22, 0.22, (Math.floor(i / 3) - 1) * 0.22);
      group.add(spike);
      spikes.push(spike);
    }

    this.scene.add(group);

    const trap = { x, z, group, spikes, armed: true };
    this.placed.push({ group });
    this.traps.push(trap);
    return trap;
  }

  /// One bite out of a trap: it is spent afterwards.
  triggerTrap(trap) {
    if (!trap || !trap.armed) return false;
    trap.armed = false;
    return true;
  }

  /// Scattered through the woods, each with its own faint glow so it can be
  /// spotted from a distance at night.
  buildChests() {
    const spots = [];
    let attempts = 0;

    while (spots.length < CHEST_COUNT && attempts < 400) {
      attempts += 1;
      const spot = this.randomSpot(12, WORLD.radius - 6, 3);
      if (this.inPond(spot.x, spot.z, 2)) continue;
      if (spots.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < 7)) continue;
      if (this.trees.some((tree) => Math.hypot(tree.x - spot.x, tree.z - spot.z) < 1.8)) continue;
      spots.push(spot);
    }

    for (const spot of spots) this.addChest(spot.x, spot.z);

    // Crates lying around the camp, so the very first night has something to
    // open without walking into the dark.
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      const distance = 7.4 + (i % 2) * 1.6;
      this.addChest(Math.cos(angle) * distance, Math.sin(angle) * distance);
    }

    // A richer chest waits inside the cabin, for whoever steps in.
    const houseChest = this.addChest(HOUSE_SPOT.x + 1.4, HOUSE_SPOT.z - 0.6);
    if (houseChest) {
      houseChest.loot = this.rollLoot(4);
      houseChest.rich = true;
    }
  }

  addChest(x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rand(0, Math.PI * 2);

    const body = new THREE.Mesh(CHEST_BODY_GEO, CHEST_WOOD_MAT);
    body.position.y = 0.21;
    group.add(body);

    for (const offset of [-0.2, 0.2]) {
      const strap = new THREE.Mesh(CHEST_STRAP_GEO, CHEST_DARK_MAT);
      strap.position.set(offset, 0.21, 0);
      group.add(strap);
    }

    // The lid turns on a hinge at the back of the chest.
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.42, -0.25);
    group.add(lidPivot);

    const lid = new THREE.Mesh(CHEST_LID_GEO, CHEST_WOOD_MAT);
    lid.position.set(0, 0.08, 0.25);
    lidPivot.add(lid);

    const glow = new THREE.Mesh(CHEST_GLOW_GEO, CHEST_GLOW_MAT);
    glow.position.set(0, 0.7, 0);
    group.add(glow);

    const discMaterial = CHEST_DISC_MAT.clone();
    const disc = new THREE.Mesh(CHEST_DISC_GEO, discMaterial);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.04;
    group.add(disc);

    this.scene.add(group);

    const chest = {
      x,
      z,
      group,
      lidPivot,
      glow,
      disc,
      discMaterial,
      opened: false,
      lidAngle: 0,
      phase: rand(0, Math.PI * 2),
      loot: this.rollLoot(),
      rich: false,
    };

    this.chests.push(chest);
    return chest;
  }

  /// A handful of things, drawn at random, repeats allowed.
  rollLoot(count = null) {
    const total = count === null ? 2 + Math.floor(Math.random() * 3) : count;
    const loot = [];
    for (let i = 0; i < total; i++) {
      loot.push(CHEST_LOOT_TABLE[Math.floor(Math.random() * CHEST_LOOT_TABLE.length)]);
    }
    return loot;
  }

  /// One swing at a tree. Three swings give a log, three logs empty it.
  chop(tree, power = 1) {
    if (tree.depleted) return { wood: 0, depleted: true };

    tree.shake = 0.35;
    tree.hits += power;

    let wood = 0;
    if (tree.hits >= 3) {
      tree.hits = 0;
      wood = 1;
      tree.given += 1;
      if (tree.given >= tree.maxGiven) {
        tree.depleted = true;
        // A felled tree: a squashed stump, no material changes to leak.
        tree.group.scale.set(0.78, 0.34, 0.78);
      }
    }

    return { wood, depleted: tree.depleted };
  }

  reset() {
    for (const tree of this.trees) {
      tree.hits = 0;
      tree.given = 0;
      tree.shake = 0;
      tree.depleted = false;
      tree.group.scale.set(1, 1, 1);
      tree.group.rotation.z = 0;
    }

    for (const branch of this.branches) this.scene.remove(branch.group);
    this.branches = [];
    this.branchTimer = 0;
    this.spawnBranches(BRANCH_START);

    // What the workbench built goes away with the run.
    for (const item of this.placed) {
      this.scene.remove(item.group);
      if (item.box) this.walls = this.walls.filter((box) => box !== item.box);
    }
    this.placed = [];
    this.traps = [];
    this.builtWalls = [];

    for (const stone of this.stones) this.scene.remove(stone.group);
    this.stones = [];
    this.stoneTimer = 0;
    this.spawnStones(STONE_START);

    for (const rock of this.boulders) {
      rock.hits = 0;
      rock.shake = 0;
      rock.depleted = false;
      rock.group.scale.set(1, 1, 1);
    }

    for (const chest of this.chests) {
      chest.opened = false;
      chest.lidAngle = 0;
      chest.lidPivot.rotation.x = 0;
      chest.loot = this.rollLoot(chest.rich ? 4 : null);
    }
  }

  /// 0 is a bright day, 0.5 the dusk, 1 the middle of the night.
  setNight(nightT) {
    const t = Math.max(0, Math.min(1, nightT));

    if (t < 0.5) {
      const k = t / 0.5;
      this.sky.copy(SKY_DAY).lerp(SKY_DUSK, k);
      this.moon.color.copy(SUN_DAY).lerp(SUN_DUSK, k);
      this.ambient.color.copy(AMBIENT_DAY).lerp(AMBIENT_NIGHT, k);
      this.ambient.intensity = 1.45 - 0.5 * k;
      this.moon.intensity = 1.55 - 1 * k;
    } else {
      const k = (t - 0.5) / 0.5;
      this.sky.copy(SKY_DUSK).lerp(SKY_NIGHT, k);
      this.moon.color.copy(SUN_DUSK).lerp(SUN_NIGHT, k);
      this.ambient.color.copy(AMBIENT_NIGHT);
      this.ambient.intensity = 0.95 - 0.55 * k;
      this.moon.intensity = 0.55 + 0.6 * k;
    }

    this.scene.background.copy(this.sky);
    this.scene.fog.color.copy(this.sky);
  }

  /// A bigger fire: taller, brighter flames and a longer reach of light.
  setFireLevel(level) {
    const clamped = Math.max(1, Math.min(WORLD.maxFireLevel, Math.round(level)));
    this.fireLevel = clamped;
    this.flameScaleTarget = 1 + (clamped - 1) * 0.16;

    const tints = FLAME_TINTS[Math.min(FLAME_TINTS.length - 1, clamped - 1)];
    for (let i = 0; i < this.flameMaterials.length; i++) {
      this.flameMaterials[i].color.setHex(tints[i % tints.length]);
    }

    this.fireLight.distance = 26 + (clamped - 1) * 3;
  }

  /// The circle of safety, drawn on the ground at whatever radius it has.
  setSafeRadius(radius) {
    this.safety.scale.setScalar(Math.max(0.001, radius));
  }

  update(dt, fireLit, reserve) {
    this.time += dt;

    // The flames grow with the level, eased in rather than snapped.
    this.flameScale += (this.flameScaleTarget - this.flameScale) * Math.min(1, dt * 3.5);
    this.flames.scale.setScalar(this.flameScale);

    // Flames.
    this.flames.visible = fireLit;
    if (fireLit) {
      for (const flame of this.flames.children) {
        const phase = flame.userData.phase;
        const wobble = 0.86 + Math.sin(this.time * 9 + phase) * 0.16 + Math.sin(this.time * 21 + phase) * 0.06;
        const base = flame.userData.base;
        flame.scale.set(base * 1.05 - wobble * 0.12, base * wobble * 1.15, base * 1.05 - wobble * 0.12);
        flame.position.y = flame.userData.baseY + Math.sin(this.time * 7 + phase) * 0.045;
        flame.rotation.y = this.time * 0.7 + phase;
      }

      const flicker = 0.88 + Math.sin(this.time * 11) * 0.08 + Math.sin(this.time * 23 + 1.7) * 0.04;
      const levelBoost = 0.85 + 0.08 * this.fireLevel;
      this.fireLight.intensity = 30 * flicker * levelBoost;
    } else {
      this.fireLight.intensity = 0;
    }

    // Safety ring.
    this.safety.visible = fireLit;
    if (fireLit) {
      this.ringMaterial.opacity = 0.42 + Math.sin(this.time * 2.6) * 0.1;
      this.discMaterial.opacity = 0.05 + Math.sin(this.time * 1.7) * 0.015;
    }

    // Trees wobble for a moment after a hit.
    for (const tree of this.trees) {
      if (tree.shake <= 0) continue;
      tree.shake = Math.max(0, tree.shake - dt * 1.6);
      tree.group.rotation.z = Math.sin(this.time * 34) * tree.shake * 0.05;
    }

    // Boulders shake too, when the pickaxe bites them.
    for (const rock of this.boulders) {
      if (rock.shake <= 0) continue;
      rock.shake = Math.max(0, rock.shake - dt * 1.6);
      rock.group.rotation.z = Math.sin(this.time * 30) * rock.shake * 0.06;
    }

    // Chests: the lid turns open, and the glow goes out once they are emptied.
    for (const chest of this.chests) {
      const target = chest.opened ? 1.9 : 0;
      chest.lidAngle += (target - chest.lidAngle) * Math.min(1, dt * 8);
      chest.lidPivot.rotation.x = chest.lidAngle;

      const hasLoot = chest.loot.length > 0;
      chest.glow.visible = hasLoot;
      chest.disc.visible = hasLoot;

      if (hasLoot) {
        const pulse = 0.75 + Math.sin(this.time * 2.4 + chest.phase) * 0.25;
        chest.glow.scale.setScalar(0.85 + pulse * 0.55);
        chest.discMaterial.opacity = 0.06 + pulse * 0.08;
      }
    }

    // A few branches keep turning up so the fire can always be fed.
    this.branchTimer += dt;
    if (this.branchTimer > BRANCH_RESPAWN) {
      this.branchTimer = 0;
      if (this.branches.length < 20) {
        const spot = this.randomSpot(4, 26, 2);
        this.addBranch(spot.x, spot.z);
      }
    }

    // Stones turn up again too, for the workbench.
    this.stoneTimer += dt;
    if (this.stoneTimer > 12) {
      this.stoneTimer = 0;
      if (this.stones.length < 18) {
        const spot = this.randomSpot(4, WORLD.radius - 8, 2);
        this.addStone(spot.x, spot.z);
      }
    }

    // A sprung trap folds its spikes down and stays harmless.
    for (const trap of this.traps) {
      if (trap.armed) continue;
      for (const spike of trap.spikes) {
        spike.rotation.x += (1 - spike.rotation.x) * Math.min(1, dt * 6);
      }
    }

    // A fence that has just been hit shudders where it stands.
    for (const wall of this.builtWalls) {
      if (wall.shake <= 0) continue;
      wall.shake = Math.max(0, wall.shake - dt * 2.2);
      wall.group.rotation.z = Math.sin(this.time * 40) * wall.shake * 0.12;
    }

    if (this.waterMaterial) {
      this.waterMaterial.opacity = 0.9 + Math.sin(this.time * 0.9) * 0.03;
    }

    void reserve;
  }
}
