// The tool in the player's hand: a hatchet, a pick, a spear.
//
// Built from a shared handful of geometries, shown in camera space (the same
// trick the fishing rod uses) so it rides with the view, and swung on demand.

import * as THREE from 'three';

export class HeldItem {
  constructor(scene) {
    this.scene = scene;
    this.type = null;
    this.swingT = 0;
    this.time = 0;

    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.pivot = new THREE.Group();
    this.pivot.position.set(0.4, -0.42, -0.62);
    this.pivot.rotation.set(-0.55, 0, -0.28);
    this.group.add(this.pivot);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 1 });
    this.woodMaterial = woodMat;
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xa8b0b8, roughness: 0.45, metalness: 0.55 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.4, metalness: 0.6 });

    const handleGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.62, 6);
    const headGeo = new THREE.BoxGeometry(0.24, 0.1, 0.055);
    const pickHeadGeo = new THREE.BoxGeometry(0.34, 0.07, 0.07);
    const shaftGeo = new THREE.CylinderGeometry(0.02, 0.022, 1.15, 6);
    const tipGeo = new THREE.ConeGeometry(0.035, 0.2, 5);

    this.axe = new THREE.Group();
    const axeHandle = new THREE.Mesh(handleGeo, woodMat);
    axeHandle.position.y = 0.31;
    this.axe.add(axeHandle);
    const axeHead = new THREE.Mesh(headGeo, metalMat);
    axeHead.position.set(0.07, 0.6, 0);
    this.axe.add(axeHead);
    this.pivot.add(this.axe);

    this.pick = new THREE.Group();
    const pickHandle = new THREE.Mesh(handleGeo, woodMat);
    pickHandle.position.y = 0.31;
    this.pick.add(pickHandle);
    const pickHead = new THREE.Mesh(pickHeadGeo, metalMat);
    pickHead.position.set(0, 0.6, 0);
    pickHead.rotation.z = 0.15;
    this.pick.add(pickHead);
    this.pivot.add(this.pick);

    this.spear = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, woodMat);
    shaft.position.y = 0.575;
    this.spear.add(shaft);
    const tip = new THREE.Mesh(tipGeo, steelMat);
    tip.position.y = 1.24;
    this.spear.add(tip);
    this.pivot.add(this.spear);

    this.tools = { axe: this.axe, pick: this.pick, spear: this.spear };

    this.setType(null);
  }

  /// The lobby's skin repaints the handles.
  setSkinColor(color) {
    this.woodMaterial.color.setHex(color);
  }

  setType(type) {
    this.type = type;
    this.group.visible = Boolean(type);
    for (const key of Object.keys(this.tools)) {
      this.tools[key].visible = key === type;
    }
  }

  swing() {
    if (!this.type) return;
    this.swingT = 0.28;
  }

  update(dt, camera) {
    this.time += dt;

    // The tool rides with the view, the same way the rod does.
    this.group.position.copy(camera.position);
    this.group.quaternion.copy(camera.quaternion);

    if (!this.type) return;

    if (this.swingT > 0) {
      this.swingT = Math.max(0, this.swingT - dt);
      const progress = 1 - this.swingT / 0.28;
      this.pivot.rotation.x = -0.55 - Math.sin(progress * Math.PI) * 1.15;
    } else {
      this.pivot.rotation.x = -0.55 + Math.sin(this.time * 1.6) * 0.03;
    }
  }
}
