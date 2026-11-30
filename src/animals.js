// Wolves and rabbits, built from primitives and driven by a couple of simple
// rules each: a rabbit hops about and bolts when you get close, a wolf takes an
// interest in you, chases you, and bites if it catches up. Run far enough and it
// gives up.

import * as THREE from 'three';
import { WORLD, FIRE } from './config.js';

const WOLF_COUNT = 3;
const RABBIT_COUNT = 6;

const WOLF_HP = 3;
const RABBIT_HP = 1;

const WOLF_AGGRO = 11;
const WOLF_GIVEUP = 19;
const WOLF_SPEED = 3.4;
const WOLF_ATTACK_REACH = 1.9;
const WOLF_BITE_COOLDOWN = 1.5;
export const WOLF_BITE_DAMAGE = 9;

const RABBIT_SPEED = 2.7;
const RABBIT_FLEE = 6;

const FROG_COUNT = 4;
const FROG_HP = 2;
const FROG_AGGRO = 4.5;
const FROG_GIVEUP = 10;
const FROG_SPEED = 2.2;
const FROG_ATTACK_REACH = 1.15;
const FROG_BITE_COOLDOWN = 1.3;
export const FROG_BITE_DAMAGE = 4;

const WOLF_BODY_GEO = new THREE.BoxGeometry(0.36, 0.36, 0.95);
const WOLF_HEAD_GEO = new THREE.BoxGeometry(0.3, 0.28, 0.32);
const WOLF_SNOUT_GEO = new THREE.BoxGeometry(0.16, 0.14, 0.24);
const WOLF_EAR_GEO = new THREE.ConeGeometry(0.075, 0.18, 5);
const WOLF_LEG_GEO = new THREE.BoxGeometry(0.1, 0.44, 0.1);
const WOLF_TAIL_GEO = new THREE.ConeGeometry(0.09, 0.45, 5);
const EYE_GEO = new THREE.SphereGeometry(0.035, 6, 5);

const RABBIT_BODY_GEO = new THREE.SphereGeometry(0.2, 10, 8);
const RABBIT_HEAD_GEO = new THREE.SphereGeometry(0.13, 10, 8);
const RABBIT_EAR_GEO = new THREE.BoxGeometry(0.05, 0.24, 0.03);
const RABBIT_TAIL_GEO = new THREE.SphereGeometry(0.07, 8, 6);
const FROG_BODY_GEO = new THREE.SphereGeometry(0.16, 10, 8);
const FROG_EYE_GEO = new THREE.SphereGeometry(0.04, 8, 6);
const FROG_LEG_GEO = new THREE.BoxGeometry(0.06, 0.06, 0.22);

const WOLF_MAT = new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: 1 });
const WOLF_DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x2e2e36, roughness: 1 });
const WOLF_EYE_MAT = new THREE.MeshBasicMaterial({ color: 0xffd166 });
const RABBIT_MAT = new THREE.MeshStandardMaterial({ color: 0xb9a58f, roughness: 1 });
const RABBIT_LIGHT_MAT = new THREE.MeshStandardMaterial({ color: 0xe8ded0, roughness: 1 });
const RABBIT_EYE_MAT = new THREE.MeshBasicMaterial({ color: 0x2a2018 });
const FROG_MAT = new THREE.MeshStandardMaterial({ color: 0x4f8a3a, roughness: 0.9 });
const FROG_DARK_MAT = new THREE.MeshStandardMaterial({ color: 0x2f5a24, roughness: 1 });
const FROG_EYE_MAT = new THREE.MeshBasicMaterial({ color: 0xd9e066 });

function buildWolf() {
  const group = new THREE.Group();

  const body = new THREE.Mesh(WOLF_BODY_GEO, WOLF_MAT);
  body.position.y = 0.58;
  group.add(body);

  const head = new THREE.Mesh(WOLF_HEAD_GEO, WOLF_MAT);
  head.position.set(0, 0.72, 0.55);
  group.add(head);

  const snout = new THREE.Mesh(WOLF_SNOUT_GEO, WOLF_DARK_MAT);
  snout.position.set(0, 0.66, 0.78);
  group.add(snout);

  const legs = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(WOLF_EAR_GEO, WOLF_DARK_MAT);
    ear.position.set(side * 0.11, 0.9, 0.5);
    ear.rotation.z = side * -0.18;
    group.add(ear);

    const eye = new THREE.Mesh(EYE_GEO, WOLF_EYE_MAT);
    eye.position.set(side * 0.09, 0.76, 0.71);
    group.add(eye);

    for (const front of [-1, 1]) {
      const leg = new THREE.Mesh(WOLF_LEG_GEO, WOLF_DARK_MAT);
      leg.position.set(side * 0.13, 0.22, front * 0.32);
      group.add(leg);
      legs.push(leg);
    }
  }

  const tail = new THREE.Mesh(WOLF_TAIL_GEO, WOLF_MAT);
  tail.position.set(0, 0.62, -0.56);
  tail.rotation.x = -1.1;
  group.add(tail);

  group.userData.legs = legs;
  return group;
}

function buildRabbit() {
  const group = new THREE.Group();

  const body = new THREE.Mesh(RABBIT_BODY_GEO, RABBIT_MAT);
  body.position.y = 0.24;
  body.scale.set(1, 1, 1.35);
  group.add(body);

  const head = new THREE.Mesh(RABBIT_HEAD_GEO, RABBIT_MAT);
  head.position.set(0, 0.38, 0.22);
  group.add(head);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(RABBIT_EAR_GEO, RABBIT_MAT);
    ear.position.set(side * 0.06, 0.56, 0.2);
    ear.rotation.z = side * 0.16;
    group.add(ear);

    const eye = new THREE.Mesh(EYE_GEO, RABBIT_EYE_MAT);
    eye.position.set(side * 0.07, 0.41, 0.32);
    group.add(eye);
  }

  const tail = new THREE.Mesh(RABBIT_TAIL_GEO, RABBIT_LIGHT_MAT);
  tail.position.set(0, 0.26, -0.26);
  group.add(tail);

  return group;
}

/// A squat green frog with bulging eyes and long folded back legs.
function buildFrog() {
  const group = new THREE.Group();

  const body = new THREE.Mesh(FROG_BODY_GEO, FROG_MAT);
  body.position.y = 0.14;
  body.scale.set(1, 0.8, 1.25);
  group.add(body);

  const head = new THREE.Mesh(FROG_BODY_GEO, FROG_MAT);
  head.position.set(0, 0.18, 0.16);
  head.scale.set(0.8, 0.62, 0.7);
  group.add(head);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(FROG_EYE_GEO, FROG_EYE_MAT);
    eye.position.set(side * 0.07, 0.3, 0.2);
    group.add(eye);

    const leg = new THREE.Mesh(FROG_LEG_GEO, FROG_DARK_MAT);
    leg.position.set(side * 0.13, 0.1, -0.06);
    leg.rotation.y = side * 0.35;
    group.add(leg);
  }

  return group;
}

export class Animals {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    this.rabbitTimer = 0;
    this.frogTimer = 0;
    this.wolfTimer = 0;
    // The lit ring around the camp: nothing wild walks into it.
    this.safeRadius = 0;
    // The fences the player has put up: solid for a wolf as for anyone.
    this.walls = [];
    this.spawnAll();
  }

  setSafeRadius(radius) {
    this.safeRadius = Math.max(0, radius);
  }

  setWalls(walls) {
    this.walls = Array.isArray(walls) ? walls : [];
  }

  spawnAll() {
    for (let i = 0; i < RABBIT_COUNT; i++) this.spawn('rabbit');
    for (let i = 0; i < FROG_COUNT; i++) this.spawn('frog');
    for (let i = 0; i < WOLF_COUNT; i++) this.spawn('wolf');
  }

  /// A spot on the bank of the pond, just outside the water.
  pondSpot() {
    const pond = WORLD.pond;
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const x = pond.x + Math.cos(angle) * (pond.rx + 1.2);
      const z = pond.z + Math.sin(angle) * (pond.rz + 1.2);
      if (this.world.insideHouse(x, z, 1)) continue;
      return { x, z };
    }
    return { x: pond.x + pond.rx + 1.2, z: pond.z };
  }

  count(kind) {
    let total = 0;
    for (const animal of this.list) if (animal.kind === kind) total += 1;
    return total;
  }

  spawn(kind) {
    let spot;
    if (kind === 'frog') {
      spot = this.pondSpot();
    } else {
      const minRadius = kind === 'wolf' ? 20 : 11;
      spot = this.world.randomSpot(minRadius, WORLD.radius - 6, 3);
    }

    const group = kind === 'wolf' ? buildWolf() : kind === 'frog' ? buildFrog() : buildRabbit();
    group.position.set(spot.x, 0, spot.z);
    group.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(group);

    const animal = {
      kind,
      group,
      x: spot.x,
      z: spot.z,
      homeX: spot.x,
      homeZ: spot.z,
      yaw: group.rotation.y,
      hp: kind === 'wolf' ? WOLF_HP : kind === 'frog' ? FROG_HP : RABBIT_HP,
      alive: true,
      state: 'wander',
      timer: 0.6 + Math.random() * 2.4,
      targetX: spot.x,
      targetZ: spot.z,
      attackTimer: 0,
      bob: Math.random() * 6,
      speed: 0,
    };

    this.list.push(animal);
    return animal;
  }

  reset() {
    for (const animal of this.list) this.scene.remove(animal.group);
    this.list = [];
    this.rabbitTimer = 0;
    this.frogTimer = 0;
    this.wolfTimer = 0;
    this.spawnAll();
  }

  /// Returns { damage, alerted } for the frame.
  update(dt, player) {
    let damage = 0;
    let alerted = false;

    // Inside the camp's light nothing chases you: the ring holds them off.
    const underLight =
      this.safeRadius > 0 &&
      Math.hypot(player.x - FIRE.x, player.z - FIRE.z) < this.safeRadius;

    for (const animal of this.list) {
      if (!animal.alive) continue;
      if (animal.kind === 'wolf') {
        const result = this.updateWolf(animal, dt, player, underLight);
        damage += result.damage;
        alerted = alerted || result.alerted;
      } else if (animal.kind === 'frog') {
        damage += this.updateFrog(animal, dt, player, underLight).damage;
      } else {
        this.updateRabbit(animal, dt, player);
      }
      this.place(animal, dt);
    }

    // The woods stay alive: slowly, one at a time.
    this.rabbitTimer += dt;
    if (this.rabbitTimer > 18) {
      this.rabbitTimer = 0;
      if (this.count('rabbit') < RABBIT_COUNT) this.spawn('rabbit');
    }

    this.frogTimer += dt;
    if (this.frogTimer > 25) {
      this.frogTimer = 0;
      if (this.count('frog') < FROG_COUNT) this.spawn('frog');
    }

    this.wolfTimer += dt;
    if (this.wolfTimer > 30) {
      this.wolfTimer = 0;
      if (this.count('wolf') < WOLF_COUNT) this.spawn('wolf');
    }

    return { damage, alerted };
  }

  updateWolf(animal, dt, player, underLight = false) {
    let damage = 0;
    let alerted = false;

    const dx = player.x - animal.x;
    const dz = player.z - animal.z;
    const dist = Math.hypot(dx, dz);

    if (animal.attackTimer > 0) animal.attackTimer -= dt;

    if (animal.state === 'chase') {
      // Run far enough, or stand in the camp's light, and it gives up.
      if (dist > WOLF_GIVEUP || underLight) {
        animal.state = 'wander';
        animal.timer = 0;
        animal.homeX = animal.x;
        animal.homeZ = animal.z;
      }
    } else if (dist < WOLF_AGGRO && !underLight) {
      animal.state = 'chase';
      alerted = true;
    }

    if (animal.state === 'chase') {
      if (dist > WOLF_ATTACK_REACH) {
        this.moveToward(animal, player.x, player.z, WOLF_SPEED, dt);
      } else {
        animal.speed *= 0.7;
        animal.yaw = Math.atan2(dx, dz);
        if (animal.attackTimer <= 0) {
          animal.attackTimer = WOLF_BITE_COOLDOWN;
          damage += WOLF_BITE_DAMAGE;
        }
      }
    } else {
      this.wander(animal, dt, 0.4);
    }

    return { damage, alerted };
  }

  /// A frog on the bank hops at whoever comes near the water and nips them.
  updateFrog(animal, dt, player, underLight = false) {
    let damage = 0;

    const dx = player.x - animal.x;
    const dz = player.z - animal.z;
    const dist = Math.hypot(dx, dz);

    if (animal.attackTimer > 0) animal.attackTimer -= dt;

    if (animal.state === 'chase') {
      if (dist > FROG_GIVEUP || underLight) {
        animal.state = 'wander';
        animal.timer = 0;
        animal.homeX = animal.x;
        animal.homeZ = animal.z;
      }
    } else if (dist < FROG_AGGRO && !underLight) {
      animal.state = 'chase';
    }

    if (animal.state === 'chase') {
      if (dist > FROG_ATTACK_REACH) {
        this.moveToward(animal, player.x, player.z, FROG_SPEED, dt);
      } else {
        animal.speed *= 0.7;
        animal.yaw = Math.atan2(dx, dz);
        if (animal.attackTimer <= 0) {
          animal.attackTimer = FROG_BITE_COOLDOWN;
          damage += FROG_BITE_DAMAGE;
        }
      }
    } else {
      this.wander(animal, dt, 0.6);
    }

    return { damage };
  }

  updateRabbit(animal, dt, player) {
    const dx = player.x - animal.x;
    const dz = player.z - animal.z;
    const dist = Math.hypot(dx, dz) || 0.001;

    if (dist < RABBIT_FLEE) {
      animal.state = 'flee';
      // Straight away from the player, a few metres.
      const awayX = animal.x - (dx / dist) * 4;
      const awayZ = animal.z - (dz / dist) * 4;
      this.moveToward(animal, awayX, awayZ, RABBIT_SPEED, dt);
    } else {
      animal.state = 'wander';
      this.wander(animal, dt, 1);
    }
  }

  wander(animal, dt, speedFactor) {
    animal.timer -= dt;
    if (animal.timer <= 0) {
      animal.timer = 1.6 + Math.random() * 2.6;
      const angle = Math.random() * Math.PI * 2;
      const radius = animal.kind === 'wolf' ? 7 : 4;
      animal.targetX = animal.homeX + Math.cos(angle) * radius;
      animal.targetZ = animal.homeZ + Math.sin(angle) * radius;
    }

    const distance = Math.hypot(animal.targetX - animal.x, animal.targetZ - animal.z);
    if (distance > 0.5) {
      const base = animal.kind === 'wolf' ? WOLF_SPEED * 0.35 : RABBIT_SPEED * 0.55;
      this.moveToward(animal, animal.targetX, animal.targetZ, base * speedFactor, dt);
    } else {
      animal.speed *= 0.85;
    }
  }

  moveToward(animal, targetX, targetZ, speed, dt) {
    let dx = targetX - animal.x;
    let dz = targetZ - animal.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.001) {
      animal.speed = 0;
      return;
    }

    dx /= distance;
    dz /= distance;
    animal.speed = speed;
    animal.x += dx * speed * dt;
    animal.z += dz * speed * dt;
    animal.yaw = Math.atan2(dx, dz);
    this.confine(animal);
  }

  confine(animal) {
    const pond = WORLD.pond;
    const nx = (animal.x - pond.x) / (pond.rx + 0.8);
    const nz = (animal.z - pond.z) / (pond.rz + 0.8);
    const nd = Math.hypot(nx, nz);
    if (nd < 1 && nd > 0.0001) {
      animal.x = pond.x + (nx / nd) * (pond.rx + 0.8);
      animal.z = pond.z + (nz / nd) * (pond.rz + 0.8);
    }

    // The camp's ring of light is solid to them too.
    if (this.safeRadius > 0) {
      const dx = animal.x - FIRE.x;
      const dz = animal.z - FIRE.z;
      const d = Math.hypot(dx, dz);
      const min = this.safeRadius + 1;
      if (d < min) {
        const outX = d < 0.0001 ? 1 : dx / d;
        const outZ = d < 0.0001 ? 0 : dz / d;
        animal.x = FIRE.x + outX * min;
        animal.z = FIRE.z + outZ * min;
      }
    }

    const edge = Math.hypot(animal.x, animal.z);
    const max = WORLD.radius - 3;
    if (edge > max) {
      animal.x = (animal.x / edge) * max;
      animal.z = (animal.z / edge) * max;
    }

    // A fence turns an animal aside as it turns the player aside.
    for (const wall of this.walls) {
      if (!wall || wall.hp <= 0 || !wall.box) continue;
      const hitX = Math.max(wall.box.minX, Math.min(animal.x, wall.box.maxX));
      const hitZ = Math.max(wall.box.minZ, Math.min(animal.z, wall.box.maxZ));
      const dx = animal.x - hitX;
      const dz = animal.z - hitZ;
      const d2 = dx * dx + dz * dz;
      if (d2 >= 0.5 * 0.5) continue;

      if (d2 > 0.000001) {
        const d = Math.sqrt(d2);
        animal.x = hitX + (dx / d) * 0.5;
        animal.z = hitZ + (dz / d) * 0.5;
      } else if (wall.alongX) {
        animal.z = wall.z + (animal.z >= wall.z ? 1.3 : -1.3);
      } else {
        animal.x = wall.x + (animal.x >= wall.x ? 1.3 : -1.3);
      }
    }
  }

  place(animal, dt) {
    const group = animal.group;
    group.position.x = animal.x;
    group.position.z = animal.z;

    let delta = animal.yaw - group.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    group.rotation.y += delta * Math.min(1, dt * 8);

    animal.bob += dt * Math.max(0.4, animal.speed) * 3.2;

    if (animal.kind === 'rabbit') {
      // Hops: up, down, up again.
      const hop = Math.abs(Math.sin(animal.bob)) * 0.16 * Math.min(1, animal.speed);
      group.position.y = hop;
      group.rotation.x = -Math.sin(animal.bob * 2) * 0.1;
    } else if (animal.kind === 'frog') {
      // A lower, quicker hop that barely leaves the ground.
      const hop = Math.abs(Math.sin(animal.bob * 1.4)) * 0.09 * Math.min(1, animal.speed);
      group.position.y = hop;
      group.rotation.x = -Math.sin(animal.bob * 2.8) * 0.06;
    } else {
      group.position.y = Math.sin(animal.bob * 2) * 0.03;
      const legs = group.userData.legs;
      if (legs) {
        const stride = Math.min(1, animal.speed / WOLF_SPEED);
        for (let i = 0; i < legs.length; i++) {
          const phase = i % 2 === 0 ? 0 : Math.PI;
          legs[i].rotation.x = Math.sin(animal.bob * 2 + phase) * 0.5 * stride;
        }
      }
    }
  }

  /// The closest living animal within reach, for the action button.
  nearest(position, reach) {
    let best = reach * reach;
    let found = null;

    for (const animal of this.list) {
      if (!animal.alive) continue;
      const dx = animal.x - position.x;
      const dz = animal.z - position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        found = animal;
      }
    }

    return found;
  }

  hit(animal, damage) {
    if (!animal || !animal.alive) return { killed: false, kind: null };

    animal.hp -= damage;
    if (animal.hp > 0) {
      // A wounded wolf turns on you.
      if (animal.kind === 'wolf') animal.state = 'chase';
      return { killed: false, kind: animal.kind };
    }

    animal.alive = false;
    this.scene.remove(animal.group);
    this.list = this.list.filter((item) => item !== animal);
    return { killed: true, kind: animal.kind };
  }
}
