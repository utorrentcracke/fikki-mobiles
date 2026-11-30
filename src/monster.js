// The thing that walks the woods once the dark comes: an animatronic nightmare
// with a bone-white skull, one red glowing eye and a black hood, built from
// lathes, capsules and spheres.
//
// It comes out at night and hunts. The ring of light around the lit campfire is
// a wall it will not cross — it backs off into the dark and waits. With the
// fire out there is no ring, and nothing keeps it from you.

import * as THREE from 'three';
import { FIRE } from './config.js';

// --- how it behaves --------------------------------------------------------

const WALK_SPEED = 3.2;
const LUNGE_SPEED = 4.6;
const LUNGE_RANGE = 9;
const RETREAT_SPEED = 3.4;
const KILL_REACH = 1.6;
const RING_MARGIN = 1.4;
const SPAWN_MIN = 26;
const SPAWN_MAX = 38;

// --- materials -------------------------------------------------------------

const BONE = new THREE.MeshStandardMaterial({ color: 0xe7e3d8, roughness: 0.6, metalness: 0.04 });
const BONE_DARK = new THREE.MeshStandardMaterial({ color: 0xb9b3a6, roughness: 0.76 });
const BLACK = new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.98 });
const CLOTH = new THREE.MeshStandardMaterial({
  color: 0x191920,
  roughness: 1,
  side: THREE.DoubleSide,
});
const METAL = new THREE.MeshStandardMaterial({ color: 0x40444d, roughness: 0.45, metalness: 0.8 });
const METAL_DARK = new THREE.MeshStandardMaterial({
  color: 0x23262c,
  roughness: 0.6,
  metalness: 0.6,
});
const TOOTH = new THREE.MeshStandardMaterial({ color: 0xf4f1e6, roughness: 0.34 });
const SOCKET = new THREE.MeshBasicMaterial({ color: 0x05050a });
// The eyes: bone white while it is only drifting through the trees, and a red
// fire the moment it has the player in sight.
const EYE_BIG = new THREE.MeshBasicMaterial({ color: 0xf4f2ea });
const EYE_SMALL = new THREE.MeshBasicMaterial({ color: 0xe9e6dc });

// --- geometry --------------------------------------------------------------

const UNIT = new THREE.SphereGeometry(1, 20, 16);
const ROUND = new THREE.SphereGeometry(1, 14, 12);
const PELVIS = new THREE.SphereGeometry(1, 16, 12);
const TORSO = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.1, 0.02),
    new THREE.Vector2(0.115, 0.1),
    new THREE.Vector2(0.14, 0.22),
    new THREE.Vector2(0.175, 0.34),
    new THREE.Vector2(0.19, 0.44),
    new THREE.Vector2(0.13, 0.5),
    new THREE.Vector2(0.0, 0.52),
  ],
  22
);
const RIB = new THREE.TorusGeometry(0.17, 0.013, 6, 22);
const THIGH = new THREE.CapsuleGeometry(0.07, 0.3, 5, 12);
const SHIN = new THREE.CapsuleGeometry(0.055, 0.3, 5, 12);
const UPPER_ARM = new THREE.CapsuleGeometry(0.055, 0.26, 5, 12);
const FOREARM = new THREE.CapsuleGeometry(0.045, 0.26, 5, 12);
const NECK = new THREE.CylinderGeometry(0.04, 0.048, 0.1, 12);
const TOOTH_GEO = new THREE.ConeGeometry(0.013, 0.055, 6);
const CLAW_GEO = new THREE.ConeGeometry(0.015, 0.05, 5);
const CAPE_GEO = new THREE.ConeGeometry(0.36, 0.95, 20, 1, true, Math.PI * 0.55, Math.PI * 0.9);
const HOOD_GEO = new THREE.SphereGeometry(1, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.66);
const KNOT_GEO = new THREE.CapsuleGeometry(0.028, 0.05, 4, 8);
const EAR_GEO = new THREE.ConeGeometry(0.035, 0.1, 6);

const BASE_HIPS = 0.94;

// Built at about 1.9 metres up its own body, then stood up at three metres:
// a thing that is taller than the cabin door and far taller than the player.
const SCALE = 1.58;

// --- the glow of the eyes --------------------------------------------------

let glowMap = null;

/// A soft red halo, drawn once and shared by both eyes.
function glowTexture() {
  if (glowMap) return glowMap;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
    gradient.addColorStop(0, 'rgba(255,150,120,1)');
    gradient.addColorStop(0.32, 'rgba(255,52,36,0.62)');
    gradient.addColorStop(1, 'rgba(255,20,10,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }

  glowMap = new THREE.CanvasTexture(canvas);
  glowMap.colorSpace = THREE.SRGBColorSpace;
  return glowMap;
}

function part(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/// The whole creature, upright, feet at y = 0 and its face towards +z.
function buildNightmare() {
  const group = new THREE.Group();
  group.scale.setScalar(SCALE);

  const hips = new THREE.Group();
  hips.position.y = BASE_HIPS;
  group.add(hips);

  const pelvis = part(hips, PELVIS, METAL_DARK, 0, -0.01, 0);
  pelvis.scale.set(0.21, 0.16, 0.17);

  const torso = new THREE.Mesh(TORSO, BLACK);
  torso.scale.set(1, 1, 0.82);
  hips.add(torso);

  // A ribcage of grey metal, showing through the withered body.
  for (let i = 0; i < 3; i++) {
    const rib = part(hips, RIB, METAL, 0, 0.16 + i * 0.1, 0);
    rib.rotation.x = Math.PI / 2;
    rib.scale.set(1 - i * 0.07, 0.82 - i * 0.05, 1);
  }

  // Two cables down the belly.
  for (const side of [-1, 1]) {
    const cable = part(hips, NECK, METAL_DARK, side * 0.055, 0.2, 0.085);
    cable.scale.set(0.5, 2.6, 0.5);
    cable.rotation.z = side * 0.06;
  }

  part(hips, NECK, METAL_DARK, 0, 0.56, 0);

  for (const side of [-1, 1]) {
    const shoulder = part(hips, ROUND, METAL, side * 0.21, 0.47, 0);
    shoulder.scale.set(0.07, 0.065, 0.07);
  }

  // The cape down its back.
  part(hips, CAPE_GEO, CLOTH, 0, 0.18, -0.02);

  // --- arms, thin and mechanical, ending in claws
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.47, 0);
    shoulder.rotation.z = side * 0.08;
    hips.add(shoulder);

    part(shoulder, UPPER_ARM, METAL_DARK, 0, -0.16, 0);

    const elbow = part(shoulder, ROUND, METAL, 0, -0.35, 0);
    elbow.scale.set(0.062, 0.058, 0.062);

    part(shoulder, FOREARM, METAL_DARK, 0, -0.52, 0);

    const hand = part(shoulder, ROUND, METAL, 0, -0.72, 0.01);
    hand.scale.set(0.062, 0.05, 0.07);

    for (let i = 0; i < 3; i++) {
      const claw = part(shoulder, CLAW_GEO, BONE_DARK, (i - 1) * 0.032, -0.78, 0.03);
      claw.rotation.x = Math.PI * 0.85;
    }

    arms.push(shoulder);
  }

  // --- legs
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, 0, 0);
    hips.add(hip);

    part(hip, THIGH, METAL_DARK, 0, -0.22, 0);

    const knee = part(hip, ROUND, METAL, 0, -0.44, 0);
    knee.scale.set(0.075, 0.07, 0.075);

    part(hip, SHIN, METAL_DARK, 0, -0.64, 0);

    const foot = part(hip, ROUND, BLACK, 0, -0.87, 0.05);
    foot.scale.set(0.08, 0.05, 0.16);

    for (let i = 0; i < 3; i++) {
      const claw = part(hip, CLAW_GEO, METAL, (i - 1) * 0.03, -0.88, 0.2);
      claw.rotation.x = Math.PI * 0.9;
    }

    legs.push(hip);
  }

  // --- the head
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0.01);
  hips.add(head);

  const skull = part(head, UNIT, BONE, 0, 0.02, -0.01);
  skull.scale.set(0.135, 0.15, 0.155);

  const muzzle = part(head, UNIT, BONE_DARK, 0, -0.05, 0.12);
  muzzle.scale.set(0.085, 0.07, 0.15);

  const nose = part(head, ROUND, SOCKET, 0, -0.04, 0.26);
  nose.scale.set(0.028, 0.022, 0.022);

  for (const side of [-1, 1]) {
    const socket = part(head, ROUND, SOCKET, side * 0.072, 0.02, 0.105);
    socket.scale.set(0.05, 0.055, 0.032);

    const ear = part(head, EAR_GEO, BLACK, side * 0.085, 0.15, -0.02);
    ear.rotation.z = side * -0.35;
    ear.rotation.x = -0.25;
  }

  const eyeBig = part(head, ROUND, EYE_BIG, -0.072, 0.02, 0.128);
  eyeBig.scale.set(0.038, 0.04, 0.03);

  const eyeSmall = part(head, ROUND, EYE_SMALL, 0.072, 0.02, 0.128);
  eyeSmall.scale.set(0.016, 0.018, 0.014);

  // Upper teeth, along the front edge of the muzzle.
  for (let i = 0; i < 9; i++) {
    const angle = -1.15 + (i / 8) * 2.3;
    const tooth = part(
      head,
      TOOTH_GEO,
      TOOTH,
      Math.sin(angle) * 0.083,
      -0.095,
      0.21 - Math.cos(angle) * 0.07
    );
    tooth.rotation.x = Math.PI;
  }

  // The jaw, which drops open into a grin when it is on you.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.085, 0.03);
  head.add(jaw);

  const jawBone = part(jaw, UNIT, BONE, 0, -0.025, 0.1);
  jawBone.scale.set(0.078, 0.045, 0.14);

  for (let i = 0; i < 9; i++) {
    const angle = -1.05 + (i / 8) * 2.1;
    part(jaw, TOOTH_GEO, TOOTH, Math.sin(angle) * 0.07, 0.015, 0.185 - Math.cos(angle) * 0.06);
  }

  // The hood, and the knot that ties it at the top.
  const hood = part(head, HOOD_GEO, BLACK, 0, 0.03, -0.02);
  hood.scale.set(0.165, 0.175, 0.18);
  hood.rotation.x = -0.12;

  const knot = part(head, KNOT_GEO, BLACK, 0, 0.2, -0.03);
  knot.rotation.z = Math.PI / 2;

  const tie = part(head, KNOT_GEO, BLACK, 0.04, 0.165, -0.085);
  tie.rotation.set(0.4, 0, 0.9);

  // --- the red eyes, which are all you see of it in the dark
  const map = glowTexture();

  const glowBig = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color: 0xff3a26,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glowBig.position.set(-0.072, 0.02, 0.17);
  glowBig.scale.setScalar(0.42);
  head.add(glowBig);

  const glowSmall = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color: 0xff3a26,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glowSmall.position.set(0.072, 0.02, 0.17);
  glowSmall.scale.setScalar(0.18);
  head.add(glowSmall);

  const light = new THREE.PointLight(0xff2a1e, 0, 7, 2);
  light.position.set(-0.05, 0.03, 0.22);
  head.add(light);

  return { group, hips, head, jaw, legs, arms, glowBig, glowSmall, light };
}

export class Nightmare {
  constructor(scene) {
    this.scene = scene;
    this.built = buildNightmare();
    this.group = this.built.group;
    this.group.visible = false;
    this.scene.add(this.group);

    this.state = 'hidden';
    this.time = 0;
    this.stride = 0;
    this.speed = 0;
    this.jaw = 0;
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.distance = Infinity;
    this.cooldown = 0;
    this.peek = 0;
    this.wasLurking = false;
    this.staggerTimer = 0;
    this.smashTimer = 0;
    this.smash = 0;
    this.walls = [];
    this.seeing = false;
    this.headTurn = 0;

    this.setNight(0);
    this.placeTo(this.x, this.z, this.yaw);
  }

  reset() {
    this.state = 'hidden';
    this.group.visible = false;
    this.cooldown = 0;
    this.peek = 0;
    this.wasLurking = false;
    this.staggerTimer = 0;
    this.smashTimer = 0;
    this.smash = 0;
    this.seeing = false;
    this.headTurn = 0;
    this.time = 0;
    this.stride = 0;
    this.speed = 0;
    this.jaw = 0;
    this.distance = Infinity;
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.setNight(0);
    this.placeTo(0, 0, 0);
  }

  /// A spot far out in the trees, away from the camp.
  spawn() {
    const angle = Math.random() * Math.PI * 2;
    const radius = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
    this.x = Math.cos(angle) * radius;
    this.z = Math.sin(angle) * radius;
    this.yaw = Math.atan2(FIRE.x - this.x, FIRE.z - this.z);
    this.state = 'hunt';
  }

  /// How bright the eyes burn: only the dark lights them.
  setNight(night) {
    const t = Math.max(0, Math.min(1, night));
    this.night = t;
    this.applyEyes();
  }

  /// White eyes while it drifts, red and burning once it stares at the player.
  setSight(seeing) {
    const on = Boolean(seeing) && this.night > 0.15;
    if (on === this.seeing) return;

    this.seeing = on;
    this.applyEyes();
  }

  applyEyes() {
    const red = this.seeing;

    EYE_BIG.color.setHex(red ? 0xff2a1e : 0xf4f2ea);
    EYE_SMALL.color.setHex(red ? 0xff3a26 : 0xe9e6dc);

    if (this.built.glowBig) {
      this.built.glowBig.material.opacity = red ? 0.25 + 0.7 * this.night : 0;
    }
    if (this.built.glowSmall) {
      this.built.glowSmall.material.opacity = red ? 0.15 + 0.45 * this.night : 0;
    }
    if (this.built.light) {
      this.built.light.intensity = red ? this.night * 9 : 0;
    }
  }

  /// The lamp is the one thing it cannot stand: it vanishes and stays away for
  /// a while, then it comes back from somewhere else.
  repel() {
    this.state = 'hidden';
    this.group.visible = false;
    this.distance = Infinity;
    this.speed = 0;
    this.jaw = 0;
    this.cooldown = 22;
  }

  /// Whether the player's lamp is on it: close, and straight ahead.
  inBeam(player, yaw, range = 16) {
    if (!this.group.visible) return false;

    const dx = this.x - player.x;
    const dz = this.z - player.z;
    const distance = Math.hypot(dx, dz);
    if (distance > range || distance < 0.001) return false;

    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const dot = (dx / distance) * fx + (dz / distance) * fz;
    return dot > 0.72;
  }

  /// Spikes under it: it is hurt and thrown back a few steps, then it comes on.
  stagger(trapX, trapZ) {
    if (this.state === 'hidden' || this.staggerTimer > 0) return false;

    this.staggerTimer = 2;

    const dx = this.x - trapX;
    const dz = this.z - trapZ;
    const d = Math.hypot(dx, dz) || 1;
    this.x += (dx / d) * 3.2;
    this.z += (dz / d) * 3.2;
    this.confine();
    return true;
  }

  /// The fence that stands between it and the player, if there is one.
  wallAhead(player) {
    if (!this.walls || !this.walls.length) return null;

    let dx = player.x - this.x;
    let dz = player.z - this.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d;
    dz /= d;

    for (const wall of this.walls) {
      if (!wall || wall.hp <= 0) continue;

      const wx = wall.x - this.x;
      const wz = wall.z - this.z;

      // How far in front of it, and how far off to the side.
      const ahead = wx * dx + wz * dz;
      if (ahead < 0.1 || ahead > 2.4) continue;

      const side = Math.abs(wx * -dz + wz * dx);
      if (side > 1.5) continue;

      return wall;
    }

    return null;
  }

  /// The run itself: it hunts, it hides behind a tree to watch, and it kills.
  update(dt, { night = 0, safeRadius = 0, player = null, hideSpot = null, walls = [] } = {}) {
    this.time += dt;
    this.setNight(night);
    this.walls = Array.isArray(walls) ? walls : [];

    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.state = 'hidden';
      this.group.visible = false;
      this.distance = Infinity;
      return { caught: false, appeared: false };
    }

    if (night < 0.42 || !player) {
      if (this.state !== 'hidden') {
        this.state = 'hidden';
        this.group.visible = false;
      }
      this.distance = Infinity;
      return { caught: false, appeared: false };
    }

    let appeared = false;
    if (this.state === 'hidden') {
      this.spawn();
      this.group.visible = true;
      appeared = true;
    }

    const distToPlayer = Math.hypot(player.x - this.x, player.z - this.z);
    const playerToFire = Math.hypot(player.x - FIRE.x, player.z - FIRE.z);
    const underLight = safeRadius > 0 && playerToFire < safeRadius - 0.3;

    // It looks at you: the white eyes turn red and burn when it has you in
    // sight, and its head follows wherever you go.
    const toPlayerX = distToPlayer > 0.001 ? (player.x - this.x) / distToPlayer : 0;
    const toPlayerZ = distToPlayer > 0.001 ? (player.z - this.z) / distToPlayer : 1;
    const facing = Math.sin(this.yaw) * toPlayerX + Math.cos(this.yaw) * toPlayerZ;
    this.setSight(distToPlayer < 32 && facing > -0.2);

    let turn = Math.atan2(player.x - this.x, player.z - this.z) - this.group.rotation.y;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    const targetTurn = this.seeing ? Math.max(-0.8, Math.min(0.8, turn)) : 0;
    this.headTurn += (targetTurn - this.headTurn) * Math.min(1, dt * 4);

    let caught = false;
    let charged = false;
    let smashWall = null;
    const wasLurking = this.wasLurking;

    // A trap under it throws it back for a moment before it comes on again.
    if (this.staggerTimer > 0) {
      this.staggerTimer = Math.max(0, this.staggerTimer - dt);
      this.state = 'stagger';
      this.jaw += (0.95 - this.jaw) * Math.min(1, dt * 6);
      this.distance = distToPlayer;
      this.place(dt);
      return { caught: false, appeared, staggered: true, distance: distToPlayer };
    }

    if (underLight) {
      // The ring of light is a wall it cannot cross, so it hides behind a tree
      // on the edge of it and watches whoever is inside.
      this.state = 'lurk';

      if (hideSpot) {
        const toSpot = Math.hypot(hideSpot.x - this.x, hideSpot.z - this.z);
        if (toSpot > 1.1) {
          this.moveToward(hideSpot.x, hideSpot.z, WALK_SPEED * 0.95, dt);
        } else {
          this.speed *= 0.7;
          this.yaw = Math.atan2(player.x - this.x, player.z - this.z);
        }
      } else {
        const awayX = this.x - FIRE.x;
        const awayZ = this.z - FIRE.z;
        const away = Math.hypot(awayX, awayZ) || 1;
        const target = safeRadius + 7;
        this.moveToward(
          FIRE.x + (awayX / away) * target,
          FIRE.z + (awayZ / away) * target,
          RETREAT_SPEED,
          dt
        );
      }
    } else {
      // Out of the light it comes for you, and it does not stop.
      this.state = 'hunt';
      if (wasLurking) charged = true;

      const blocker = this.wallAhead(player);

      if (blocker) {
        // A fence across its path: it stands in front of it and breaks it down.
        this.state = 'smash';
        this.speed *= 0.7;
        this.yaw = Math.atan2(player.x - this.x, player.z - this.z);
        this.smashTimer -= dt;

        if (this.smashTimer <= 0) {
          this.smashTimer = 1.1;
          this.smash = 1;
          smashWall = blocker;
        }
      } else {
        this.smashTimer = 0;
        const speed = distToPlayer < LUNGE_RANGE ? LUNGE_SPEED : WALK_SPEED;
        this.moveToward(player.x, player.z, speed, dt);
        if (distToPlayer < KILL_REACH) caught = true;
      }
    }

    this.wasLurking = this.state === 'lurk';

    // Whatever it is doing, it never crosses the ring.
    if (safeRadius > 0) {
      const dx = this.x - FIRE.x;
      const dz = this.z - FIRE.z;
      const d = Math.hypot(dx, dz);
      const min = safeRadius + RING_MARGIN;
      if (d < min) {
        const nx = d < 0.0001 ? 1 : dx / d;
        const nz = d < 0.0001 ? 0 : dz / d;
        this.x = FIRE.x + nx * min;
        this.z = FIRE.z + nz * min;
      }
    }

    // The grin opens as it closes in.
    const jawTarget =
      this.state === 'hunt' ? 0.15 + Math.max(0, 1 - distToPlayer / 14) * 0.85 : 0.05;
    this.jaw += (jawTarget - this.jaw) * Math.min(1, dt * 4);

    this.distance = distToPlayer;
    this.place(dt);
    return {
      caught,
      appeared,
      charged,
      smashWall,
      lurking: this.state === 'lurk',
      distance: distToPlayer,
    };
  }

  /// The lobby's showcase: it stands beyond the fire, eyes burning, and sways.
  showcase(dt) {
    this.time += dt;
    this.state = 'showcase';
    this.speed = 0;
    this.x = 0;
    this.z = -2.9;
    this.yaw = 0;
    this.group.visible = true;
    this.setNight(0.95);
    this.setSight(true);
    this.jaw += (0.4 - this.jaw) * Math.min(1, dt * 3);
    this.placeTo(this.x, this.z, this.yaw);
    this.animate(dt);
  }

  moveToward(targetX, targetZ, speed, dt) {
    let dx = targetX - this.x;
    let dz = targetZ - this.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.001) {
      this.speed *= 0.8;
      return;
    }

    dx /= distance;
    dz /= distance;
    this.x += dx * speed * dt;
    this.z += dz * speed * dt;
    this.speed = speed;
    this.yaw = Math.atan2(dx, dz);
    this.confine();
  }

  /// It stays out of the water and inside the trees.
  confine() {
    const pond = { x: 16, z: -14, rx: 8, rz: 6 };
    const nx = (this.x - pond.x) / (pond.rx + 0.8);
    const nz = (this.z - pond.z) / (pond.rz + 0.8);
    const nd = Math.hypot(nx, nz);
    if (nd < 1 && nd > 0.0001) {
      this.x = pond.x + (nx / nd) * (pond.rx + 0.8);
      this.z = pond.z + (nz / nd) * (pond.rz + 0.8);
    }

    const edge = Math.hypot(this.x, this.z);
    const max = 42;
    if (edge > max) {
      this.x = (this.x / edge) * max;
      this.z = (this.z / edge) * max;
    }

    // Fences hold it in too, until it breaks them.
    for (const wall of this.walls) {
      if (!wall || wall.hp <= 0 || !wall.box) continue;

      const hitX = Math.max(wall.box.minX, Math.min(this.x, wall.box.maxX));
      const hitZ = Math.max(wall.box.minZ, Math.min(this.z, wall.box.maxZ));
      const dx = this.x - hitX;
      const dz = this.z - hitZ;
      const d2 = dx * dx + dz * dz;
      if (d2 >= 0.55 * 0.55) continue;

      if (d2 > 0.000001) {
        const d = Math.sqrt(d2);
        this.x = hitX + (dx / d) * 0.55;
        this.z = hitZ + (dz / d) * 0.55;
      } else if (wall.alongX) {
        this.z = wall.z + (this.z >= wall.z ? 1.4 : -1.4);
      } else {
        this.x = wall.x + (this.x >= wall.x ? 1.4 : -1.4);
      }
    }
  }

  placeTo(x, z, yaw) {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = yaw;
  }

  place(dt) {
    this.group.position.x = this.x;
    this.group.position.z = this.z;

    let delta = this.yaw - this.group.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    this.group.rotation.y += delta * Math.min(1, dt * 6);

    this.animate(dt);
  }

  animate(dt) {
    const t = this.time;
    const stride = Math.min(1, this.speed / WALK_SPEED);
    this.stride += dt * (1.4 + this.speed * 1.5);

    // Hiding behind a trunk: it ducks its body and leans its head out.
    const peekTarget = this.state === 'lurk' ? 1 : 0;
    this.peek += (peekTarget - this.peek) * Math.min(1, dt * 2.6);

    // A blow on a fence: its arms come down and the swing dies away.
    this.smash = Math.max(0, this.smash - dt * 2.2);

    if (this.built.hips) {
      this.built.hips.position.y =
        BASE_HIPS + Math.sin(t * 2.2) * 0.015 - this.peek * 0.22;
      this.built.hips.rotation.z = Math.sin(t * 1.1) * 0.03 + this.peek * 0.12;
      this.built.hips.rotation.y = Math.sin(t * 0.7) * 0.05;
    }

    for (let i = 0; i < this.built.legs.length; i++) {
      const phase = i === 0 ? 0 : Math.PI;
      this.built.legs[i].rotation.x = Math.sin(this.stride + phase) * 0.45 * stride;
    }

    for (let i = 0; i < this.built.arms.length; i++) {
      const phase = i === 0 ? Math.PI : 0;
      const side = i === 0 ? -1 : 1;
      this.built.arms[i].rotation.x =
        Math.sin(this.stride + phase) * 0.28 * stride - 0.12 - this.smash * 1.3;
      this.built.arms[i].rotation.z = side * 0.1;
    }

    if (this.built.jaw) this.built.jaw.rotation.x = this.jaw * 0.55;

    if (this.built.head) {
      this.built.head.rotation.y =
        Math.sin(t * 0.8) * 0.12 +
        Math.sin(t * 3.3) * 0.02 +
        this.peek * 0.45 +
        this.headTurn;
      this.built.head.rotation.z = Math.sin(t * 0.6) * 0.04 - this.peek * 0.1;
      this.built.head.rotation.x = this.peek * 0.16;
    }

    // The eyes flicker like a bad bulb.
    const flicker = 0.8 + Math.sin(t * 6.5) * 0.12 + Math.sin(t * 17) * 0.08;
    if (this.built.glowBig) {
      this.built.glowBig.scale.setScalar(0.36 + flicker * 0.12);
    }
    if (this.built.light && this.seeing) {
      this.built.light.intensity = this.night * (7 + flicker * 4);
    }
  }
}
