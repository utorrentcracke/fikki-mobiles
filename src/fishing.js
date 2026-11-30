// The fishing gear the player holds: a rod that rides with the camera, a
// bobber out on the water, the line between them and a ripple on the surface.
//
// The state machine lives in the scene; this only draws what it is told.

import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

// Rod and tip, in camera space (the camera looks down -z).
const ROD_BASE = new THREE.Vector3(0.3, -0.34, -0.2);
const ROD_TIP = new THREE.Vector3(0.02, 0.06, -1.5);
const LINE_POINTS = 6;

export class FishingRig {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.rippleT = 1;
    this.tip = new THREE.Vector3();

    const direction = new THREE.Vector3().subVectors(ROD_TIP, ROD_BASE);
    const length = direction.length();
    const unit = direction.clone().normalize();

    // --- the rod ---------------------------------------------------------
    this.rod = new THREE.Group();
    this.rod.visible = false;
    this.scene.add(this.rod);

    this.rodMaterial = new THREE.MeshStandardMaterial({ color: 0x5d3b22, roughness: 0.9 });
    const rodMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.022, length, 6),
      this.rodMaterial
    );
    rodMesh.quaternion.setFromUnitVectors(UP, unit);
    rodMesh.position.copy(ROD_BASE).addScaledVector(direction, 0.5);
    this.rod.add(rodMesh);

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.026, 0.26, 6),
      new THREE.MeshStandardMaterial({ color: 0x2b2018, roughness: 1 })
    );
    handle.quaternion.setFromUnitVectors(UP, unit);
    handle.position.copy(ROD_BASE).addScaledVector(unit, 0.12);
    this.rod.add(handle);

    // --- the bobber ------------------------------------------------------
    this.bobber = new THREE.Group();
    this.bobber.visible = false;
    this.scene.add(this.bobber);

    const top = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xd8422f, roughness: 0.5 })
    );
    this.bobber.add(top);

    const bottom = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf3ead9, roughness: 0.5 })
    );
    bottom.position.y = -0.03;
    this.bobber.add(bottom);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.18, 5),
      new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.6 })
    );
    stem.position.y = 0.12;
    this.bobber.add(stem);

    // --- the line --------------------------------------------------------
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 3), 3));
    this.line = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({ color: 0xeae0cc, transparent: true, opacity: 0.75 })
    );
    this.line.visible = false;
    this.scene.add(this.line);

    // --- the ripple ------------------------------------------------------
    this.ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 28),
      new THREE.MeshBasicMaterial({
        color: 0xcfe6f2,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ripple.rotation.x = -Math.PI / 2;
    this.ripple.position.y = 0.07;
    this.ripple.visible = false;
    this.scene.add(this.ripple);
  }

  /// The lobby's skin repaints the wood of the rod.
  setSkinColor(color) {
    this.rodMaterial.color.setHex(color);
  }

  /// Where the rod tip is in the world, for the start of the cast.
  rodTipWorld(target) {
    this.rod.updateMatrixWorld(true);
    return target.copy(ROD_TIP).applyMatrix4(this.rod.matrixWorld);
  }

  splash(x, z) {
    this.ripple.position.x = x;
    this.ripple.position.z = z;
    this.rippleT = 0;
    this.ripple.visible = true;
  }

  setActive(active) {
    this.active = active;
    this.rod.visible = active;
    this.bobber.visible = active;
    this.line.visible = false;
    if (!active) this.ripple.visible = false;
  }

  update(dt, camera, bobberPos, showBobber) {
    if (this.ripple.visible) {
      this.rippleT += dt;
      const p = Math.min(1, this.rippleT / 1.1);
      this.ripple.scale.setScalar(0.3 + p * 1.9);
      this.ripple.material.opacity = (1 - p) * 0.55;
      if (p >= 1) this.ripple.visible = false;
    }

    // The rod rides with the camera, in camera space. It is placed even while
    // hidden, so the very first cast leaves from the right tip.
    this.rod.position.copy(camera.position);
    this.rod.quaternion.copy(camera.quaternion);

    if (!this.active) return;

    this.bobber.position.copy(bobberPos);
    this.bobber.visible = showBobber;
    this.line.visible = showBobber;

    if (!showBobber) return;

    this.rodTipWorld(this.tip);
    const attribute = this.line.geometry.getAttribute('position');
    for (let i = 0; i < LINE_POINTS; i++) {
      const t = i / (LINE_POINTS - 1);
      const x = this.tip.x + (this.bobber.position.x - this.tip.x) * t;
      const y = this.tip.y + (this.bobber.position.y - this.tip.y) * t - Math.sin(Math.PI * t) * 0.35;
      const z = this.tip.z + (this.bobber.position.z - this.tip.z) * t;
      attribute.setXYZ(i, x, y, z);
    }
    attribute.needsUpdate = true;
    this.line.geometry.computeBoundingSphere();
  }
}
