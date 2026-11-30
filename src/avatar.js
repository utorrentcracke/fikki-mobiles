// The survivor, as the lobby shows them and as friends see them in a room: a
// rounded, articulated person built from lathes, capsules and spheres — a
// shoulder line, a chest and a waist, elbows and knees, hands with fingers,
// boots with a sole, and a face with brows, a nose and a mouth.

import * as THREE from 'three';

// --- materials -------------------------------------------------------------

const SKIN = new THREE.MeshStandardMaterial({ color: 0xd2a67f, roughness: 0.72 });
const SKIN_DARK = new THREE.MeshStandardMaterial({ color: 0xb98b66, roughness: 0.78 });
const LIP = new THREE.MeshStandardMaterial({ color: 0xa8675e, roughness: 0.62 });
const HAIR = new THREE.MeshStandardMaterial({ color: 0x33241a, roughness: 0.96 });
const JACKET = new THREE.MeshStandardMaterial({ color: 0x4a6b52, roughness: 0.93 });
const JACKET_DARK = new THREE.MeshStandardMaterial({ color: 0x33503c, roughness: 0.95 });
const GLOVE = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.8 });
const SCARF = new THREE.MeshStandardMaterial({ color: 0x8c2f26, roughness: 0.9 });
const SHIRT = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.92 });
const TROUSER = new THREE.MeshStandardMaterial({ color: 0x3b414a, roughness: 0.95 });
const LEATHER = new THREE.MeshStandardMaterial({ color: 0x4c3421, roughness: 0.72 });
const LEATHER_DARK = new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.82 });
const METAL = new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.3, metalness: 0.75 });
const EYE_WHITE = new THREE.MeshStandardMaterial({ color: 0xf2ede6, roughness: 0.34 });
const IRIS = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.42 });
const PUPIL = new THREE.MeshStandardMaterial({ color: 0x140f0c, roughness: 0.4 });

// --- geometry, built once and shared by every figure ------------------------

// A unit sphere, scaled per part, is how every rounded piece is made.
const UNIT = new THREE.SphereGeometry(1, 24, 18);
const ROUND = new THREE.SphereGeometry(1, 14, 12);

/// The torso: a narrow waist, a chest that widens, shoulders that fold in.
function torsoGeometry() {
  const profile = [
    [0.0, 0.0],
    [0.112, 0.008],
    [0.122, 0.06],
    [0.126, 0.14],
    [0.136, 0.24],
    [0.15, 0.33],
    [0.154, 0.41],
    [0.13, 0.47],
    [0.088, 0.51],
    [0.0, 0.528],
  ];
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28);
}

const GEO = {
  torso: torsoGeometry(),
  neck: new THREE.CapsuleGeometry(0.047, 0.06, 5, 14),
  upperArm: new THREE.CapsuleGeometry(0.056, 0.2, 5, 14),
  forearm: new THREE.CapsuleGeometry(0.045, 0.19, 5, 14),
  thigh: new THREE.CapsuleGeometry(0.086, 0.28, 5, 16),
  calf: new THREE.CapsuleGeometry(0.063, 0.3, 5, 14),
  finger: new THREE.CapsuleGeometry(0.011, 0.042, 3, 8),
  thumb: new THREE.CapsuleGeometry(0.013, 0.032, 3, 8),
  boot: new THREE.CylinderGeometry(0.062, 0.072, 0.2, 16),
  belt: new THREE.TorusGeometry(0.128, 0.019, 8, 24),
  cuff: new THREE.TorusGeometry(0.049, 0.013, 6, 14),
  collar: new THREE.TorusGeometry(0.058, 0.014, 6, 16),
  brow: new THREE.CapsuleGeometry(0.0065, 0.026, 3, 8),
  mouth: new THREE.TorusGeometry(0.029, 0.006, 8, 14, Math.PI),
  hairCap: new THREE.SphereGeometry(1, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
  zip: new THREE.CapsuleGeometry(0.005, 0.28, 3, 6),
  strap: new THREE.CapsuleGeometry(0.013, 0.24, 3, 8),
  buckle: new THREE.CylinderGeometry(0.017, 0.017, 0.008, 12),
};

/// Adds a mesh to a group and hands it back.
function part(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export class Avatar {
  constructor() {
    this.group = new THREE.Group();
    this.time = Math.random() * 10;
    this.arms = [];
    this.elbows = [];
    this.legs = [];

    // The hips carry the upper body; the legs hang from the same height.
    const hips = new THREE.Group();
    hips.position.y = 0.92;
    this.group.add(hips);
    this.hips = hips;

    this.buildTorso(hips);
    this.buildArms(hips);
    this.buildLegs();
    this.buildHead(hips);
  }

  buildTorso(hips) {
    const torso = new THREE.Mesh(GEO.torso, JACKET);
    torso.scale.set(1, 1, 0.74);
    hips.add(torso);
    this.torso = torso;

    // The shirt showing between the open front of the jacket.
    const shirt = part(hips, UNIT, SHIRT, 0, 0.3, 0.086);
    shirt.scale.set(0.062, 0.17, 0.032);

    part(hips, GEO.zip, JACKET_DARK, 0, 0.28, 0.098);

    // A collar standing around the neck.
    for (const side of [-1, 1]) {
      const collar = part(hips, GEO.collar, JACKET_DARK, side * 0.034, 0.498, 0.058);
      collar.rotation.set(Math.PI / 2, 0, side * 0.55);
    }

    // Shoulders, so the arms come out of a shape rather than a stick.
    for (const side of [-1, 1]) {
      const shoulder = part(hips, ROUND, JACKET, side * 0.152, 0.432, 0);
      shoulder.scale.set(0.072, 0.062, 0.074);

      const pocket = part(hips, ROUND, JACKET_DARK, side * 0.082, 0.185, 0.086);
      pocket.scale.set(0.042, 0.036, 0.014);
    }

    // A scarf at the throat, for a survivor who reads at a glance.
    const scarf = part(hips, GEO.collar, SCARF, 0, 0.545, 0.01);
    scarf.rotation.x = Math.PI / 2;
    scarf.scale.set(1.08, 1.08, 1.4);

    // Belt and buckle.
    const belt = part(hips, GEO.belt, LEATHER_DARK, 0, 0.05, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 1, 0.82);

    const buckle = part(hips, GEO.buckle, METAL, 0, 0.05, 0.097);
    buckle.rotation.x = Math.PI / 2;

    // The pack on the back, with its flap and the straps over the chest.
    const pack = part(hips, UNIT, LEATHER, 0, 0.3, -0.145);
    pack.scale.set(0.135, 0.185, 0.1);

    const flap = part(hips, ROUND, LEATHER_DARK, 0, 0.4, -0.148);
    flap.scale.set(0.125, 0.05, 0.09);

    for (const side of [-1, 1]) {
      const strap = part(hips, GEO.strap, LEATHER_DARK, side * 0.072, 0.3, 0.082);
      strap.rotation.z = side * 0.14;
      strap.rotation.x = 0.1;
    }
  }

  buildHead(hips) {
    const neck = part(hips, GEO.neck, SKIN_DARK, 0, 0.545, 0.004);
    neck.scale.set(1.05, 1, 0.95);

    const head = new THREE.Group();
    head.position.set(0, 0.7, 0.004);
    head.scale.setScalar(1.1);
    hips.add(head);
    this.head = head;

    const skull = part(head, UNIT, SKIN, 0, 0, 0);
    skull.scale.set(0.105, 0.124, 0.112);

    const chin = part(head, ROUND, SKIN, 0, -0.088, 0.05);
    chin.scale.set(0.052, 0.042, 0.045);

    const nose = part(head, ROUND, SKIN, 0, -0.012, 0.104);
    nose.scale.set(0.021, 0.029, 0.028);

    for (const side of [-1, 1]) {
      const cheek = part(head, ROUND, SKIN, side * 0.058, -0.03, 0.07);
      cheek.scale.set(0.038, 0.032, 0.03);

      const nostril = part(head, ROUND, SKIN_DARK, side * 0.011, -0.028, 0.122);
      nostril.scale.set(0.007, 0.006, 0.006);

      const ear = part(head, ROUND, SKIN, side * 0.104, -0.008, 0.002);
      ear.scale.set(0.014, 0.032, 0.024);

      // Eye: white, iris, pupil, and a lid above it.
      const white = part(head, ROUND, EYE_WHITE, side * 0.042, 0.012, 0.096);
      white.scale.set(0.0195, 0.0155, 0.013);

      const iris = part(head, ROUND, IRIS, side * 0.042, 0.011, 0.106);
      iris.scale.set(0.0095, 0.0095, 0.006);

      const pupil = part(head, ROUND, PUPIL, side * 0.042, 0.011, 0.109);
      pupil.scale.set(0.0046, 0.0046, 0.003);

      const lid = part(head, ROUND, SKIN, side * 0.042, 0.026, 0.094);
      lid.scale.set(0.021, 0.009, 0.013);

      const brow = part(head, GEO.brow, HAIR, side * 0.043, 0.043, 0.098);
      brow.rotation.z = side * -0.16;
      brow.rotation.x = -0.12;
    }

    // A mouth that turns up at the corners.
    const mouth = part(head, GEO.mouth, LIP, 0, -0.058, 0.1);
    mouth.rotation.set(-0.22, 0, Math.PI);

    // The hair: a cap, a fringe and a mass at the back.
    const cap = part(head, GEO.hairCap, HAIR, 0, 0.006, -0.004);
    cap.scale.set(0.113, 0.126, 0.116);
    cap.rotation.x = -0.1;

    const fringe = part(head, ROUND, HAIR, 0, 0.082, 0.042);
    fringe.scale.set(0.086, 0.04, 0.075);
    fringe.rotation.x = 0.25;

    const mass = part(head, ROUND, HAIR, 0, 0, -0.06);
    mass.scale.set(0.09, 0.09, 0.06);

    for (const side of [-1, 1]) {
      const sideburn = part(head, ROUND, HAIR, side * 0.093, 0.02, -0.01);
      sideburn.scale.set(0.016, 0.05, 0.05);
    }
  }

  buildArms(hips) {
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.182, 0.428, 0);
      shoulder.rotation.z = side * 0.09;
      hips.add(shoulder);

      const upper = part(shoulder, GEO.upperArm, JACKET, 0, -0.148, 0);
      upper.scale.set(1.02, 1, 1.02);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.3, 0);
      shoulder.add(elbow);

      part(elbow, GEO.forearm, JACKET, 0, -0.135, 0);

      const cuff = part(elbow, GEO.cuff, JACKET_DARK, 0, -0.006, 0);
      cuff.rotation.x = Math.PI / 2;

      const palm = part(elbow, ROUND, GLOVE, 0, -0.292, 0.004);
      palm.scale.set(0.042, 0.052, 0.028);

      for (let i = 0; i < 4; i++) {
        const finger = part(elbow, GEO.finger, GLOVE, (i - 1.5) * 0.019, -0.334, 0.006);
        finger.rotation.x = 0.2;
      }

      const thumb = part(elbow, GEO.thumb, GLOVE, side * -0.038, -0.288, 0.014);
      thumb.rotation.z = side * 0.8;
      thumb.rotation.x = 0.3;

      this.arms.push(shoulder);
      this.elbows.push(elbow);
    }
  }

  buildLegs() {
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.09, 0.92, 0);
      this.group.add(hip);

      const thigh = part(hip, GEO.thigh, TROUSER, 0, -0.16, 0);
      thigh.scale.set(1, 1, 0.98);

      const knee = new THREE.Group();
      knee.position.set(0, -0.45, 0);
      hip.add(knee);

      const calf = part(knee, GEO.calf, TROUSER, 0, -0.19, 0);
      calf.scale.set(1, 1, 0.98);

      const shaft = part(knee, GEO.boot, LEATHER, 0, -0.365, 0);
      shaft.scale.set(1, 1, 1.02);

      const foot = part(knee, ROUND, LEATHER, 0, -0.44, 0.045);
      foot.scale.set(0.072, 0.05, 0.135);

      const toe = part(knee, ROUND, LEATHER_DARK, 0, -0.44, 0.13);
      toe.scale.set(0.062, 0.045, 0.05);

      const heel = part(knee, ROUND, LEATHER_DARK, 0, -0.455, -0.05);
      heel.scale.set(0.055, 0.03, 0.045);

      this.legs.push(hip);
    }
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  /// A walking swing, for the view from behind the character: the legs and the
  /// arms swing against each other and the body rises on each step.
  setWalk(amount, dt) {
    const speed = Math.max(0, Math.min(1, amount));
    this.stride = (this.stride || 0) + dt * (1.6 + speed * 7);

    for (let i = 0; i < this.legs.length; i++) {
      const phase = i === 0 ? 0 : Math.PI;
      this.legs[i].rotation.x = Math.sin(this.stride + phase) * 0.62 * speed;
    }

    for (let i = 0; i < this.arms.length; i++) {
      const phase = i === 0 ? Math.PI : 0;
      this.arms[i].rotation.x = Math.sin(this.stride + phase) * 0.5 * speed - 0.02;
    }

    if (this.hips) {
      this.hips.position.y = 0.92 + Math.abs(Math.sin(this.stride)) * 0.022 * speed;
    }
  }

  /// A breathing idle: the chest rises, the arms sway, the head looks around
  /// the clearing now and then.
  update(dt) {
    this.time += dt;
    const t = this.time;

    this.group.position.y = Math.sin(t * 1.5) * 0.006;

    if (this.hips) {
      this.hips.rotation.z = Math.sin(t * 0.6) * 0.01;
      this.hips.rotation.y = Math.sin(t * 0.35) * 0.04;
    }

    if (this.torso) {
      this.torso.scale.set(
        1 + Math.sin(t * 1.5) * 0.007,
        1,
        0.74 + Math.sin(t * 1.5) * 0.006
      );
    }

    for (let i = 0; i < this.arms.length; i++) {
      const phase = i === 0 ? 0 : Math.PI;
      const side = i === 0 ? -1 : 1;
      const arm = this.arms[i];
      arm.rotation.x = Math.sin(t * 1.4 + phase) * 0.05 - 0.02;
      arm.rotation.z = side * 0.09 + Math.sin(t * 0.8 + phase) * 0.018;

      const elbow = this.elbows[i];
      if (elbow) elbow.rotation.x = -0.14 + Math.sin(t * 1.4 + phase) * 0.04;
    }

    if (this.head) {
      this.head.rotation.y = Math.sin(t * 0.3) * 0.3;
      this.head.rotation.x = Math.sin(t * 0.45 + 1.2) * 0.03;
      this.head.rotation.z = Math.sin(t * 0.38) * 0.025;
    }
  }
}
