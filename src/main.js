// Entry point: the renderer, the camera and the frame loop, and nothing else.
// Gameplay lives in scenes under src/scenes/.

import * as THREE from 'three';
import { SceneManager } from './scene.js';
import { GameScene } from './scenes/GameScene.js';
import { registerIcons } from './icons.js';

// Every symbol the interface uses, published as a CSS variable once.
registerIcons(
  [
    'flame',
    'axe',
    'hand',
    'heart',
    'trees',
    'rotate-ccw',
    'moon',
    'fish',
    'backpack',
    'x',
    'drumstick',
    'package',
    'sword',
    'hammer',
    'lamp',
    'beef',
    'cherry',
    'arrow-up',
    'footprints',
    'settings',
    'coins',
    'house',
    'mic',
    'message-circle',
    'send',
    'users',
    'brick-wall',
    'eye',
  ],
  document.documentElement,
  '#ffd2a8'
);

const stage = document.getElementById('stage');

// The AI workshop is gone from the game: drop anything it left on this device.
try {
  window.localStorage.removeItem('fy-mobile-ai-key');
  window.localStorage.removeItem('fy-mobile-ai-objects');
} catch (error) {
  // No storage to clean, which is fine.
}

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});

// Phones report a device pixel ratio of 3, which means rendering nine times the
// pixels for a difference nobody can see and a frame rate everybody can.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x0b1218);
stage.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 220);
camera.position.set(0, 1.7, 6.5);
camera.rotation.order = 'YXZ';

// On window so the running game can be inspected from outside the module graph.
window.game = new SceneManager(renderer, camera, stage);
window.game.start(GameScene);
window.game.run();
