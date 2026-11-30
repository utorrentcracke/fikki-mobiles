// The first night: gather wood, light the fire, stay in its light.

import * as THREE from 'three';

import { Scene } from '../scene.js';
import { World } from '../world.js';
import { PlayerInput } from '../input.js';
import { GameHUD, isTouchDevice } from '../ui.js';
import {
  WORLD,
  fireSeconds,
  safeRadiusFor,
  burnMultiplierFor,
  hourAt,
  nightAmountAt,
  clockText,
} from '../config.js';
import { haptic } from '../haptics.js';
import { FishingRig } from '../fishing.js';
import { HeldItem } from '../helditem.js';
import { Animals } from '../animals.js';
import { LobbyUI, SKIN_STYLES } from '../lobby.js';
import { Progress, XP_CHEST_MIN, XP_FISH, RADAR_PRICE } from '../progress.js';
import { Avatar } from '../avatar.js';
import { Nightmare } from '../monster.js';
import { randomCode, normalizeCode, shareLink, codeFromLocation, loadPartyCode, savePartyCode } from '../party.js';
import { PartyNet } from '../net.js';
import { Friends } from '../friends.js';
import { playerId } from '../identity.js';
import { RoomChat } from '../chat.js';
import {
  sfxChop,
  sfxPickup,
  sfxFire,
  sfxFireOut,
  sfxHurt,
  sfxDeath,
  sfxTap,
  sfxCast,
  sfxPlop,
  sfxBite,
  sfxCatch,
  sfxReel,
  sfxEat,
  sfxCook,
  sfxCooked,
  sfxChest,
  sfxLoot,
  sfxGrowl,
} from '../audio.js';

const LOOK_SENSITIVITY = 0.0038;
const PITCH_LIMIT = 1.15;

const CAST_TIME = 0.55;
const BITE_WINDOW = 1.35;
const RESULT_TIME = 1.7;

const FISH_NAMES = {
  small: 'Petit poisson',
  medium: 'Poisson moyen',
  big: 'Gros poisson',
};

const FISH_KINDS = ['small', 'medium', 'big'];

// Raw fish keeps you going; cooked fish feeds far better.
const RAW_NUTRITION = { small: 10, medium: 18, big: 26 };
const COOKED_NUTRITION = { small: 26, medium: 45, big: 65 };
const RAW_HEALTH = { small: 2, medium: 4, big: 6 };
const COOKED_HEALTH = { small: 7, medium: 11, big: 15 };

// Chest loot, by the key the world rolls.
const LOOT_INFO = {
  lamp: { icon: 'lamp', label: 'Lampe portable', note: 'éclaire autour de vous' },
  axe: { icon: 'axe', label: 'Hache', note: 'coupe plus vite' },
  spear: { icon: 'sword', label: 'Lance', note: 'frappe plus fort' },
  pick: { icon: 'hammer', label: 'Pioche', note: 'pour la pierre' },
  jerky: { icon: 'beef', label: 'Viande séchée', note: '+35 faim' },
  berries: { icon: 'cherry', label: 'Baies sauvages', note: '+15 faim' },
};

const WEAPON_NAMES = { axe: 'Hache', spear: 'Lance', pick: 'Pioche' };

const EXTRA_FOOD = {
  jerky: { label: 'Viande séchée', hunger: 35, health: 6 },
  berries: { label: 'Baies sauvages', hunger: 15, health: 2 },
};

const CHEST_REACH = 2.3;

const ANIMAL_REACH = 2.2;

// Meat, raw and cooked: the fire at the camp is what makes it worth eating.
const MEAT_NUTRITION = {
  rabbit: { raw: 12, cooked: 32 },
  wolf: { raw: 18, cooked: 55 },
};
const MEAT_HEALTH = {
  rabbit: { raw: 2, cooked: 7 },
  wolf: { raw: 4, cooked: 12 },
};
const MEAT_NAMES = {
  rabbit: 'Viande de lapin',
  wolf: 'Viande de loup',
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class GameScene extends Scene {
  constructor(game) {
    super(game);

    this.pos = new THREE.Vector3(0, 0, 6.5);
    this.vel = new THREE.Vector3();

    this.yaw = 0;
    this.pitch = -0.08;
    this.bobT = 0;

    this.jumpY = 0;
    this.jumpVel = 0;
    this.grounded = true;
    this.quitted = false;

    // The lobby is where the run starts and where it comes back to.
    this.state = 'lobby';
    this.skin = 'naturel';
    this.lobbyOrbit = 0.6;

    // The room code, from a shared link or the last session.
    this.partyCode = codeFromLocation() || loadPartyCode();
    if (this.partyCode) savePartyCode(this.partyCode);

    // The other players in the room, and where they stand.
    this.net = new PartyNet();
    this.remotes = new Map();
    this.remoteCount = 0;

    // Friends, requests and invitations, refreshed while the lobby is open.
    this.friends = new Friends();
    this.friendTimer = 0;
    this.lobbyMessageUntil = 0;

    // The room's chat.
    this.chat = new RoomChat();

    this.elapsed = 0;
    this.nightT = 0;
    this.health = WORLD.maxHealth;
    this.wood = 0;

    this.fireLit = false;
    this.fireLevel = 0;
    this.fireReserve = 0;
    this.lastFireLevel = -1;
    this.lastSafeRadius = -1;

    this.dead = false;
    this.hurtTimer = 0;
    this.damageGlow = 0;

    this.hudTimer = 0;
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;

    this.focus = {
      kind: null,
      label: '',
      icon: '',
      x: 0,
      y: 0,
      z: 0,
      branch: null,
      tree: null,
      chest: null,
      animal: null,
    };
    this.promptVec = new THREE.Vector3();
    this.xpVec = new THREE.Vector3();

    // Fishing: a small state machine (idle, casting, waiting, bite, result).
    this.fishing = {
      state: 'idle',
      t: 0,
      biteAt: 0,
      result: '',
      from: new THREE.Vector3(),
      point: new THREE.Vector3(),
    };
    this.bobberPos = new THREE.Vector3();
    this.castAim = new THREE.Vector3();
    this.food = this.emptyFood();
    this.hunger = WORLD.startHunger;
    this.hungerWarned = { low: false, empty: false };
    this.cooking = { active: false, t: 0, kind: 'small', source: 'fish' };

    // What the chests can give.
    this.weapons = { axe: 0, spear: 0, pick: 0 };
    this.equipped = null;
    this.lamps = 0;
    this.stones = 0;
    this.build = { wall: 0, trap: 0 };
    this.extraFood = { jerky: 0, berries: 0 };
    this.meat = { rabbit: { raw: 0, cooked: 0 }, wolf: { raw: 0, cooked: 0 } };
    this.lootChest = null;
    this.biteWarned = false;

    // What the cabin keeps, by slot key.
    this.storage = {};

    // The lamp's battery, and the warning the monster gets when it arrives.
    this.lampOn = false;
    this.lampBattery = 1;
    this.lastLampShown = -1;
    this.monsterAlertTimer = 0;

    // First person by default, with the eye button to look at your own survivor.
    this.thirdPerson = false;

    this.pondHintShown = false;
  }

  create() {
    this.world = new World(this.root);

    this.camera = this.game.camera;
    this.camera.rotation.order = 'YXZ';

    this.input = new PlayerInput(this.game.renderer.domElement);
    this.touch = isTouchDevice();

    this.hud = new GameHUD({
      isTouch: this.touch,
      onAction: () => this.input.pressAction(),
      onRestart: () => this.restart(),
    });
    this.hud.onStick = (x, y) => this.input.setStick(x, y);

    this.rig = new FishingRig(this.root);

    this.cookFish = this.buildCookFish();
    this.cookFish.visible = false;
    this.root.add(this.cookFish);

    this.held = new HeldItem(this.root);
    this.lampLight = new THREE.PointLight(0xffd9a0, 0, 12, 1.6);
    this.root.add(this.lampLight);

    this.animals = new Animals(this.root, this.world);

    // The thing that walks the woods once the dark comes.
    this.monster = new Nightmare(this.root);
    this.monsterGrowlTimer = 0;

    // The player's own body, only shown in the view from behind.
    this.selfAvatar = new Avatar();
    this.selfAvatar.group.visible = false;
    this.root.add(this.selfAvatar.group);

    // The character the lobby puts on show.
    this.avatar = new Avatar();
    this.avatar.group.position.set(0, 0, 4.4);
    this.avatar.group.rotation.y = Math.PI;
    this.avatar.setVisible(false);
    this.root.add(this.avatar.group);

    // A glowing pad under the character, like a showcase turntable.
    this.lobbyPad = new THREE.Group();
    const padDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.8, 36),
      new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.22 })
    );
    padDisc.rotation.x = -Math.PI / 2;
    padDisc.position.y = 0.02;
    this.lobbyPad.add(padDisc);

    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(0.74, 0.84, 44),
      new THREE.MeshBasicMaterial({
        color: 0xbff2ff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 0.03;
    this.lobbyPad.add(padRing);
    this.lobbyPad.position.set(0, 0, 4.4);
    this.lobbyPad.visible = false;
    this.root.add(this.lobbyPad);

    this.hud.onOpenInventory = () => {
      this.refreshInventory();
      this.hud.setSettings(this.game.quality, this.game.maxFps);
    };
    this.hud.onJump = () => this.input.pressJump();
    this.hud.onLamp = () => this.toggleLamp();
    this.hud.onPlace = () => this.placeBuild();
    this.hud.onView = () => this.toggleView();
    this.hud.onRun = (active) => this.input.setRun(active);
    this.hud.onQuality = (quality) => {
      this.game.setQuality(quality);
      this.hud.setSettings(this.game.quality, this.game.maxFps);
    };
    this.hud.onFrameRate = (fps) => {
      this.game.setMaxFps(fps);
      this.hud.setSettings(this.game.quality, this.game.maxFps);
    };
    this.hud.onQuit = () => this.quitGame();
    this.progress = new Progress();
    this.hud.setLevel(this.progress.level, this.progress.xp, this.progress.needed());
    this.loadStorage();

    this.lobby = new LobbyUI({
      onPlay: () => this.startGame(),
      onSkin: (id) => this.applySkin(id),
      onCreateParty: () => this.createParty(),
      onJoinParty: (code) => this.joinParty(code),
      onLeaveParty: () => this.leaveParty(),
      onCopyParty: (code) => this.copyPartyLink(code),
      onAddFriend: (code) => this.addFriend(code),
      onFriendAnswer: (id, accept) => this.answerFriend(id, accept),
      onFriendRemove: (id) => this.removeFriend(id),
      onFriendInvite: (id) => this.inviteFriend(id),
      onFriendJoin: (room) => this.joinFriendRoom(room),
      onPrivateToggle: (value) => this.togglePrivate(value),
      onKick: (id) => this.kickPlayer(id),
      onCopyFriendCode: (code) => this.copyFriendCode(code),
      onBuyRadar: () => this.buyRadar(),
    });
    this.lobby.setParty(this.partyCode);
    this.lobby.setCoins(this.progress.coins, this.progress.hasRadar());
    this.net.setRoom(this.partyCode);

    // Chat of the room.
    this.chat.onMessages = (messages) => this.hud.setChatMessages(messages);
    this.chat.setRoom(this.partyCode);
    this.hud.onChatSend = (text) => this.chat.send(text);
    this.applySkin(this.skin);

    this.hud.setInventory(this.inventoryItems());
    this.hud.setInventoryOpen(false);

    this.reset();
    this.showLobby();
  }

  resize(width, height) {
    this.viewW = width;
    this.viewH = height;
    this.hud?.layout();
  }

  reset() {
    this.elapsed = 0;
    this.nightT = 0;
    this.health = WORLD.maxHealth;
    this.wood = 0;
    this.fireLit = false;
    this.fireLevel = 0;
    this.fireReserve = 0;
    this.lastFireLevel = -1;
    this.lastSafeRadius = -1;
    this.dead = false;
    this.hurtTimer = 0;
    this.damageGlow = 0;

    this.pos.set(0, 0, 6.5);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.08;
    this.bobT = 0;

    this.jumpY = 0;
    this.jumpVel = 0;
    this.grounded = true;
    this.quitted = false;

    this.pondHintShown = false;
    this.food = this.emptyFood();
    this.hunger = WORLD.startHunger;
    this.hungerWarned = { low: false, empty: false };
    this.cooking.active = false;
    this.cooking.t = 0;
    if (this.cookFish) this.cookFish.visible = false;

    this.weapons = { axe: 0, spear: 0, pick: 0 };
    this.equipped = null;
    this.lamps = 1;
    this.stones = 0;
    this.build = { wall: 0, trap: 0 };
    this.extraFood = { jerky: 0, berries: 0 };
    this.meat = { rabbit: { raw: 0, cooked: 0 }, wolf: { raw: 0, cooked: 0 } };
    this.lootChest = null;
    this.biteWarned = false;
    this.lampOn = false;
    this.lampBattery = 1;
    this.lastLampShown = -1;
    this.monsterAlertTimer = 0;
    this.lurkWarned = false;
    this.held?.setType(null);
    this.applyLampLight();
    this.hud.hideLoot();
    this.hud.hideHouse();
    this.hud.hideCraft();
    this.hud.setPlace(0);

    this.world.reset();
    this.animals?.reset();
    this.monster?.reset();
    if (this.selfAvatar) this.selfAvatar.group.visible = false;
    this.monsterGrowlTimer = 0;
    this.input.clear();

    this.stopFishing();
    this.hud.setInventory(this.inventoryItems());
    this.hud.setInventoryOpen(false);

    this.hud.hideGameOver();
    this.hud.setVignette(0);
    this.hud.setAlert(null);
    this.hud.setRadar(null);
    this.hud.setLamp(false, 1);
    this.hud.setLampAvailable(this.lamps > 0);
    this.hud.setFire(false, 0, 0, 0);
    this.hud.setHealth(WORLD.maxHealth);
    this.hud.setWood(0);
    this.syncFireVisuals();
    this.hud.showToast(
      'Il fait jour. Ramasse du bois autour du camp et rallume le feu avant la nuit.'
    );
  }

  restart() {
    this.reset();
  }

  update(dt) {
    if (this.state !== 'playing') {
      this.updateLobby(dt);
      return;
    }

    if (this.input.consumeInventory()) this.hud.toggleInventory();
    if (this.input.consumeLamp()) this.toggleLamp();
    if (this.input.consumePlace()) this.placeBuild();
    if (this.input.consumeView()) this.toggleView();
    if (this.input.consumeEscape()) {
      this.hud.setInventoryOpen(false);
      this.hud.hideLoot();
      this.hud.hideHouse();
      this.hud.hideCraft();
    }

    if (this.input.consumeRestart()) {
      this.restart();
      return;
    }

    if (this.dead || this.quitted) {
      this.input.consumeLook();
      this.input.consumeAction();
      this.input.consumeJump();
      this.world.update(dt, this.fireLit, this.fireReserve);
      this.world.setNight(this.nightT);
      this.applyCamera(dt);
      this.held?.update(dt, this.camera);
      this.animals?.update(dt, this.pos);
      return;
    }

    this.elapsed += dt;
    // The day starts in the morning; the hour drives the light.
    const hour = hourAt(this.elapsed);
    this.nightT = nightAmountAt(hour);

    this.updateLook();
    this.updateMovement(dt);
    // The camera moves before the prompt is projected, so a label is never a
    // frame behind the thing it names.
    this.applyCamera(dt);
    this.updateSelfAvatar(dt);
    this.held.update(dt, this.camera);
    // The tool rides with the camera in the first person view only.
    if (this.thirdPerson) this.held.group.visible = false;
    this.lampLight.position.set(this.pos.x, WORLD.eye - 0.15, this.pos.z);
    this.updateFire(dt);
    this.updateLamp(dt);
    this.updateAnimals(dt);
    this.updateTraps(dt);
    this.updateMonster(dt);
    this.updateRadar(dt);
    if (this.dead) {
      this.stopFishing();
      return;
    }
    this.syncFireVisuals();
    this.updateSurvival(dt);
    if (this.dead) {
      this.stopFishing();
      return;
    }

    this.updateCooking(dt);

    const isFishing = this.fishing.state !== 'idle';

    if (isFishing) {
      this.updateFishing(dt);
      if (this.fishing.state !== 'idle') this.updateFishingPrompt();
      if (this.input.consumeAction() && this.fishing.state !== 'idle') {
        this.handleFishingAction();
      }
    } else if (this.cooking.active) {
      // No hands free while a fish turns over the flames.
      this.input.consumeAction();
      this.updateCookingPrompt();
    } else {
      this.resolveFocus();
      this.updatePrompt();
      if (this.input.consumeAction()) this.doAction();
    }

    this.rig.update(dt, this.camera, this.bobberPos, this.fishing.state !== 'idle');

    this.world.update(dt, this.fireLit, this.fireReserve);
    this.world.setNight(this.nightT);

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.1;
      this.updateHUD(hour);
    }

    if (this.partyCode) this.updateParty(dt);

    // The room's chat.
    if (this.partyCode) {
      this.chat.update(dt);
      if (this.input.consumeChat()) this.hud.toggleChat();
    }

    this.lobby?.setRoomInfo({
      myId: playerId(),
      owner: this.net.owner,
      private: this.net.private,
      players: this.net.players,
    });
  }

  updateLook() {
    const look = this.input.consumeLook();
    this.yaw -= look.dx * LOOK_SENSITIVITY;
    this.pitch = clamp(this.pitch - look.dy * LOOK_SENSITIVITY * 0.85, -PITCH_LIMIT, PITCH_LIMIT);
  }

  updateMovement(dt) {
    const move = this.input.move();

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // forward = (-sin, -cos), right = (cos, -sin)
    const dx = move.x * cos - move.y * sin;
    const dz = -move.x * sin - move.y * cos;

    // Sprinting is a choice, not a side effect of pushing harder.
    const moving = Math.abs(move.x) + Math.abs(move.y) > 0.08;
    const sprinting = this.input.isRunning() && moving;
    const base = this.nightT > 0.5 ? WORLD.walkSpeed * 0.92 : WORLD.walkSpeed;
    const speed = base * (sprinting ? 1.6 : 1);
    const targetX = dx * speed;
    const targetZ = dz * speed;

    const blend = Math.min(1, dt * 12);
    this.vel.x += (targetX - this.vel.x) * blend;
    this.vel.z += (targetZ - this.vel.z) * blend;

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    this.updateJump(dt);
    this.collide();
  }

  /// A small hop: gravity brings the feet back down on their own.
  updateJump(dt) {
    if (this.input.consumeJump() && this.grounded) {
      this.jumpVel = 5.4;
      this.grounded = false;
      haptic('tick');
    }

    if (this.grounded) return;

    this.jumpVel -= 16 * dt;
    this.jumpY += this.jumpVel * dt;

    if (this.jumpY > 0) return;

    this.jumpY = 0;
    this.jumpVel = 0;
    this.grounded = true;
    haptic('impact');
  }

  collide() {
    const pos = this.pos;

    for (const tree of this.world.trees) {
      const dx = pos.x - tree.x;
      const dz = pos.z - tree.z;
      const min = (tree.depleted ? tree.radius * 0.8 : tree.radius) + WORLD.playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 0.0001;
        pos.x = tree.x + (dx / d) * min;
        pos.z = tree.z + (dz / d) * min;
      }
    }

    // The fire itself is solid.
    const fireDist = Math.hypot(pos.x, pos.z);
    const minFire = WORLD.fireAimRadius + WORLD.playerRadius;
    if (fireDist < minFire && fireDist > 0.0001) {
      pos.x = (pos.x / fireDist) * minFire;
      pos.z = (pos.z / fireDist) * minFire;
    }

    // The cabin's walls are solid.
    if (this.world.house) {
      for (const box of this.world.house.boxes) {
        this.pushOutOfBox(pos, box, WORLD.playerRadius);
      }
    }

    // The ruins' walls are solid too.
    for (const box of this.world.walls || []) {
      this.pushOutOfBox(pos, box, WORLD.playerRadius);
    }

    // So are the boulders.
    for (const rock of this.world.boulders || []) {
      if (rock.depleted) continue;
      const dx = pos.x - rock.x;
      const dz = pos.z - rock.z;
      const min = rock.radius + WORLD.playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 0.0001;
        pos.x = rock.x + (dx / d) * min;
        pos.z = rock.z + (dz / d) * min;
      }
    }

    // Chests are solid, so nobody stands inside one.
    for (const chest of this.world.chests) {
      const dx = pos.x - chest.x;
      const dz = pos.z - chest.z;
      const min = 0.55 + WORLD.playerRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 0.0001;
        pos.x = chest.x + (dx / d) * min;
        pos.z = chest.z + (dz / d) * min;
      }
    }

    // Deep water is not walkable.
    const pond = WORLD.pond;
    const nx = (pos.x - pond.x) / (pond.rx + 0.6);
    const nz = (pos.z - pond.z) / (pond.rz + 0.6);
    const nd = Math.hypot(nx, nz);
    if (nd < 1 && nd > 0.0001) {
      pos.x = pond.x + (nx / nd) * (pond.rx + 0.6);
      pos.z = pond.z + (nz / nd) * (pond.rz + 0.6);
    }

    const edge = Math.hypot(pos.x, pos.z);
    const max = WORLD.radius - 2;
    if (edge > max) {
      pos.x = (pos.x / edge) * max;
      pos.z = (pos.z / edge) * max;
    }
  }

  /// Keeps the flames and the safety circle in step with the fire's state.
  syncFireVisuals() {
    const level = this.fireLit ? Math.max(1, this.fireLevel) : 1;
    if (level !== this.lastFireLevel) {
      this.world.setFireLevel(level);
      this.lastFireLevel = level;
    }

    const radius = this.fireLit ? safeRadiusFor(this.fireLevel) : 0;
    if (radius !== this.lastSafeRadius) {
      this.world.setSafeRadius(radius);
      this.animals?.setSafeRadius(radius);
      this.lastSafeRadius = radius;
    }
  }

  updateFire(dt) {
    if (!this.fireLit) return;

    // A taller fire eats its wood faster.
    this.fireReserve -= (dt * burnMultiplierFor(this.fireLevel)) / WORLD.burnSeconds;
    if (this.fireReserve <= 0) {
      this.fireReserve = 0;
      this.fireLit = false;
      this.fireLevel = 0;
      this.hud.showToast("Le feu s'est éteint. Il fait noir, et le froid arrive.");
      this.hud.setFire(false, 0, 0, 0);
      this.syncFireVisuals();
      sfxFireOut();
      haptic('fireout');
    }
  }

  updateSurvival(dt) {
    // Hunger falls slowly; an empty belly eats into your health, and no amount
    // of firelight comforts it.
    this.hunger = Math.max(0, this.hunger - WORLD.hungerRate * dt);
    const starving = this.hunger <= 0;

    if (starving) {
      this.health -= WORLD.starveDamage * dt;
      this.damageGlow = Math.min(1, this.damageGlow + dt * 3);
      if (!this.hungerWarned.empty) {
        this.hungerWarned.empty = true;
        this.hud.showToast("Vous n'avez plus rien dans le ventre : la santé baisse.");
      }
    } else if (this.hunger < 24 && !this.hungerWarned.low) {
      this.hungerWarned.low = true;
      this.hud.showToast("Vous avez faim. Mangez un poisson depuis l'inventaire.");
    }

    if (this.hunger > 30) {
      this.hungerWarned.low = false;
      this.hungerWarned.empty = false;
    }

    const distToFire = Math.hypot(this.pos.x, this.pos.z);
    const safe = this.fireLit && distToFire < safeRadiusFor(this.fireLevel);

    if (safe) {
      if (!starving) {
        this.health = Math.min(WORLD.maxHealth, this.health + WORLD.healPerSecond * dt);
      }
      this.damageGlow = Math.max(0, this.damageGlow - dt * 3);
    } else if (this.nightT > 0.25) {
      this.health -= WORLD.damagePerSecond * this.nightT * dt;
      this.damageGlow = Math.min(1, this.damageGlow + dt * 4);
      this.hurtTimer -= dt;
      if (this.hurtTimer <= 0) {
        this.hurtTimer = 1.4;
        sfxHurt();
        haptic('hurt');
      }
    } else {
      this.damageGlow = Math.max(0, this.damageGlow - dt * 3);
    }

    this.hud.setVignette(this.damageGlow * 0.55);

    if (this.health <= 0) {
      this.health = 0;
      this.die();
    }
  }

  die(message = 'Le froid vous a emporté.') {
    this.dead = true;
    this.vel.set(0, 0, 0);
    this.hud.setVignette(0.55);
    this.hud.setPrompt(null);

    const minutes = Math.floor(this.elapsed / 60);
    const seconds = Math.floor(this.elapsed % 60);

    sfxDeath();
    haptic('death');

    this.showLobby({
      message,
      summary: `Survie : ${minutes} min ${seconds} s`,
    });
  }

  /// The nightmare comes out with the dark, and only the fire keeps it away.
  updateMonster(dt) {
    if (this.monsterAlertTimer > 0) {
      this.monsterAlertTimer -= dt;
      if (this.monsterAlertTimer <= 0) this.hud.setAlert(null);
    }

    const safeRadius = this.fireLit ? safeRadiusFor(this.fireLevel) : 0;

    // The lamp is the one thing it cannot stand: a beam on it and it is gone.
    if (this.lampOn && this.lampBattery > 0 && this.monster.inBeam(this.pos, this.yaw, 16)) {
      this.monster.repel();
      this.hud.setAlert(null);
      this.monsterAlertTimer = 0;
      this.hud.showToast('La lumière le fait fuir : il ne supporte pas la lampe.');
      sfxGrowl();
      haptic('cooked');
    }

    const result = this.monster.update(dt, {
      night: this.nightT,
      safeRadius,
      player: this.pos,
      hideSpot: this.monsterHideSpot(),
      walls: this.world.builtWalls,
    });

    // A fence in its way: it stops and hits it until the passage opens.
    if (result.smashWall) {
      const hit = this.world.hitWall(result.smashWall);
      sfxChop();
      haptic('impact');

      if (hit.broken) {
        this.hud.showToast("Le mur s'effondre sous ses coups.");
        haptic('hurt');
      } else {
        this.hud.showToast(`Il défonce le mur (${hit.left} coup${hit.left > 1 ? 's' : ''} avant la brèche).`);
      }
    }

    if (result.charged) {
      this.hud.showToast("Il sort de derrière l'arbre. Rentrez dans la lumière !");
      this.hud.setAlert('IL VOUS CHASSE');
      this.monsterAlertTimer = 3;
      sfxGrowl();
      haptic('hurt');
    }

    if (result.lurking && !this.lurkWarned) {
      this.lurkWarned = true;
      this.hud.showToast('Il vous observe depuis les arbres. Il attend que vous sortiez.');
      haptic('tick');
    }

    if (result.appeared) {
      this.hud.showToast('Quelque chose marche dans les bois. Restez dans la lumière.');
      this.hud.setAlert('IL EST LÀ · RESTEZ DANS LA LUMIÈRE');
      this.monsterAlertTimer = 4;
      sfxGrowl();
      haptic('hurt');
    }

    if (result.caught) {
      this.hud.setVignette(0.8);
      this.die('Le monstre vous a attrapé.');
      return;
    }

    // A low growl when it is close, so the dark has a voice.
    this.monsterGrowlTimer -= dt;
    if (result.distance < 16 && this.monsterGrowlTimer <= 0) {
      this.monsterGrowlTimer = 5 + Math.random() * 4;
      sfxGrowl();
      haptic('tick');
    }
  }

  /// The trunk it waits behind: the nearest tree standing outside the light.
  monsterHideSpot() {
    const radius = this.fireLit ? safeRadiusFor(this.fireLevel) : 0;
    if (!this.world || radius <= 0) return null;

    let best = null;
    let bestDistance = Infinity;

    for (const tree of this.world.trees) {
      if (tree.depleted) continue;
      if (Math.hypot(tree.x, tree.z) < radius + 1.6) continue;

      const toPlayer = Math.hypot(tree.x - this.pos.x, tree.z - this.pos.z);
      if (toPlayer < 5 || toPlayer > 24) continue;

      if (toPlayer < bestDistance) {
        bestDistance = toPlayer;
        best = tree;
      }
    }

    if (!best) return null;

    // Just behind the trunk, on the side away from the player.
    const dx = this.pos.x - best.x;
    const dz = this.pos.z - best.z;
    const d = Math.hypot(dx, dz) || 1;
    return { x: best.x - (dx / d) * 0.85, z: best.z - (dz / d) * 0.85 };
  }

  /// The detector's red dot: where the thing in the woods is, seen from here.
  updateRadar(dt) {
    void dt;

    if (!this.progress?.hasRadar()) {
      this.hud.setRadar(null);
      return;
    }

    const monster = this.monster;
    if (!monster || !monster.group.visible) {
      this.hud.setRadar(null);
      return;
    }

    const dx = monster.x - this.pos.x;
    const dz = monster.z - this.pos.z;
    const distance = Math.hypot(dx, dz) || 0.001;

    // Where it is, in the terms of where the player is looking.
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);

    const ahead = (dx / distance) * fx + (dz / distance) * fz;
    const right = (dx / distance) * rx + (dz / distance) * rz;

    this.hud.setRadar(Math.atan2(right, ahead), distance);
  }

  /// What the player is close enough to act on, if anything.
  resolveFocus() {
    const focus = this.focus;
    const pos = this.pos;
    focus.kind = null;
    focus.branch = null;
    focus.tree = null;
    focus.chest = null;
    focus.animal = null;
    focus.stone = null;
    focus.rock = null;

    const fireDist = Math.hypot(pos.x, pos.z);
    if (fireDist < WORLD.fireReach) {
      focus.kind = 'fire';
      focus.label = this.fireLit ? 'Nourrir le feu' : 'Allumer le feu';
      focus.icon = 'flame';
      focus.x = 0;
      focus.y = 1.1;
      focus.z = 0;
      return;
    }

    // At the water, aiming into it, the line is what the player means.
    if (this.nearPond()) {
      if (this.computeCastPoint(this.castAim)) {
        focus.kind = 'pond';
        focus.label = 'Lancer la ligne';
        focus.icon = 'fish';
        focus.x = this.castAim.x;
        focus.y = 0.2;
        focus.z = this.castAim.z;
        return;
      }

      if (!this.pondHintShown) {
        this.pondHintShown = true;
        this.hud.showToast("Au bord de l'eau : visez l'étang et touchez pour lancer la ligne.");
      }
    }

    for (const chest of this.world.chests) {
      if (chest.loot.length === 0) continue;
      const dx = chest.x - pos.x;
      const dz = chest.z - pos.z;
      if (dx * dx + dz * dz > CHEST_REACH * CHEST_REACH) continue;

      focus.kind = 'chest';
      focus.chest = chest;
      focus.label = chest.opened ? 'Fouiller le coffre' : 'Ouvrir le coffre';
      focus.icon = 'package';
      focus.x = chest.x;
      focus.y = 0.8;
      focus.z = chest.z;
      return;
    }

    // The cabin door, where the storage is. After the chests: a chest right in
    // front of the player is what they mean, even indoors.
    if (this.world.house) {
      const dx = pos.x - this.world.house.doorX;
      const dz = pos.z - this.world.house.doorZ;
      if (dx * dx + dz * dz < 3.2 * 3.2) {
        focus.kind = 'house';
        focus.label = 'Entrer dans la maison';
        focus.icon = 'house';
        focus.x = this.world.house.doorX;
        focus.y = 1.6;
        focus.z = this.world.house.doorZ;
        return;
      }
    }

    // The workbench at the camp, where the pickaxe, the fences and the traps
    // are made.
    if (this.world.workbench) {
      const dx = pos.x - this.world.workbench.x;
      const dz = pos.z - this.world.workbench.z;
      if (dx * dx + dz * dz < 2.6 * 2.6) {
        focus.kind = 'bench';
        focus.label = "Utiliser l'établi";
        focus.icon = 'hammer';
        focus.x = this.world.workbench.x;
        focus.y = 1.1;
        focus.z = this.world.workbench.z;
        return;
      }
    }

    const animal = this.animals.nearest(pos, ANIMAL_REACH);
    if (animal) {
      focus.kind = 'animal';
      focus.animal = animal;
      focus.label =
        animal.kind === 'wolf'
          ? 'Attaquer le loup'
          : animal.kind === 'frog'
            ? 'Attaquer la grenouille'
            : 'Attaquer le lapin';
      focus.icon = 'sword';
      focus.x = animal.x;
      focus.y = animal.kind === 'wolf' ? 0.8 : animal.kind === 'frog' ? 0.3 : 0.35;
      focus.z = animal.z;
      return;
    }

    let best = WORLD.pickupReach * WORLD.pickupReach;
    let bestBranch = null;
    for (const branch of this.world.branches) {
      if (branch.taken) continue;
      const dx = branch.x - pos.x;
      const dz = branch.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        bestBranch = branch;
      }
    }

    if (bestBranch) {
      focus.kind = 'branch';
      focus.branch = bestBranch;
      focus.label = 'Ramasser la branche';
      focus.icon = 'hand';
      focus.x = bestBranch.x;
      focus.y = 0.2;
      focus.z = bestBranch.z;
      return;
    }

    best = WORLD.pickupReach * WORLD.pickupReach;
    let bestStone = null;
    for (const stone of this.world.stones) {
      const dx = stone.x - pos.x;
      const dz = stone.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        bestStone = stone;
      }
    }

    if (bestStone) {
      focus.kind = 'stone';
      focus.stone = bestStone;
      focus.label = 'Ramasser la pierre';
      focus.icon = 'package';
      focus.x = bestStone.x;
      focus.y = 0.2;
      focus.z = bestStone.z;
      return;
    }

    best = WORLD.treeReach * WORLD.treeReach;
    let bestRock = null;
    for (const rock of this.world.boulders) {
      if (rock.depleted) continue;
      const dx = rock.x - pos.x;
      const dz = rock.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        bestRock = rock;
      }
    }

    if (bestRock) {
      focus.kind = 'rock';
      focus.rock = bestRock;
      focus.label = 'Frapper le rocher';
      focus.icon = 'hammer';
      focus.x = bestRock.x;
      focus.y = 0.9;
      focus.z = bestRock.z;
      return;
    }

    best = WORLD.treeReach * WORLD.treeReach;
    let bestTree = null;
    for (const tree of this.world.trees) {
      if (tree.depleted) continue;
      const dx = tree.x - pos.x;
      const dz = tree.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        bestTree = tree;
      }
    }

    if (bestTree) {
      focus.kind = 'tree';
      focus.tree = bestTree;
      focus.label = "Frapper l'arbre";
      focus.icon = 'axe';
      focus.x = bestTree.x;
      focus.y = 1.6;
      focus.z = bestTree.z;
    }
  }

  updatePrompt() {
    if (this.dead || this.focus.kind === null) {
      this.hud.setPrompt(null);
      return;
    }

    const vec = this.promptVec.set(this.focus.x, this.focus.y, this.focus.z);
    vec.project(this.camera);

    if (vec.z > 1 || vec.z < -1) {
      this.hud.setPrompt(null);
      return;
    }

    const x = (vec.x * 0.5 + 0.5) * this.viewW;
    const y = (-vec.y * 0.5 + 0.5) * this.viewH;
    this.hud.setPrompt(this.focus.label, this.focus.icon, x, y, this.touch ? null : 'E');
  }

  doAction() {
    const focus = this.focus;

    if (focus.kind === null) {
      sfxTap();
      return;
    }

    if (focus.kind === 'fire') {
      if (this.wood <= 0) {
        this.hud.showToast('Il vous faut du bois pour le feu.');
        sfxTap();
        return;
      }

      const wasLit = this.fireLit;
      this.wood -= 1;
      this.fireReserve = Math.min(1, this.fireReserve + WORLD.woodFuel);

      if (!wasLit) {
        this.fireLit = true;
        this.fireLevel = 1;
        haptic('firelight');
        this.hud.showToast('Le feu est allumé, niveau 1. Restez dans sa lumière.');
      } else if (this.fireLevel < WORLD.maxFireLevel) {
        this.fireLevel += 1;
        haptic('pickup');
        this.hud.showToast(`Le feu passe au niveau ${this.fireLevel}. La clairière s'agrandit.`);
      } else {
        haptic('pickup');
        this.hud.showToast('Le feu est au niveau maximum.');
      }

      sfxFire();
      this.syncFireVisuals();
      return;
    }

    if (focus.kind === 'house') {
      this.openHouse();
      return;
    }

    if (focus.kind === 'bench') {
      this.openCraft();
      return;
    }

    if (focus.kind === 'pond') {
      this.startFishing();
      return;
    }

    if (focus.kind === 'chest' && focus.chest) {
      this.openChest(focus.chest);
      return;
    }

    if (focus.kind === 'animal' && focus.animal) {
      // A lance or a hatchet bites deeper than a bare hand.
      const power = this.equipped === 'spear' || this.equipped === 'axe' ? 2 : 1;
      this.held.swing();
      const result = this.animals.hit(focus.animal, power);
      sfxChop();
      haptic('chop');

      if (result.killed && MEAT_NAMES[result.kind]) {
        this.addMeat(result.kind, 1);
        this.hud.showToast(`${MEAT_NAMES[result.kind]} récupérée.`);
        sfxPickup();
        haptic('pickup');
      }

      focus.kind = null;
      focus.animal = null;
      return;
    }

    if (focus.kind === 'branch' && focus.branch) {
      this.world.takeBranch(focus.branch);
      this.wood += 1;
      sfxPickup();
      haptic('pickup');
      this.hud.setWood(this.wood);
      this.focus.branch = null;
      this.focus.kind = null;
      return;
    }

    if (focus.kind === 'stone' && focus.stone) {
      this.world.takeStone(focus.stone);
      // A pickaxe breaks the stone apart and carries twice as much away.
      const picked = this.equipped === 'pick' ? 2 : 1;
      this.stones += picked;
      sfxPickup();
      haptic('pickup');
      this.hud.showToast(picked > 1 ? `${picked} pierres ramassées.` : 'Pierre ramassée.');
      this.refreshInventory();
      this.focus.stone = null;
      this.focus.kind = null;
      return;
    }

    if (focus.kind === 'rock' && focus.rock) {
      // The pickaxe takes two hits' worth in one swing.
      const power = this.equipped === 'pick' ? 2 : 1;
      this.held.swing();
      const result = this.world.hitRock(focus.rock, power);
      sfxChop();
      haptic('chop');

      if (result.stones > 0) {
        this.stones += result.stones;
        sfxPickup();
        this.hud.showToast('Pierre détachée du rocher.');
        this.refreshInventory();
      }
      return;
    }

    if (focus.kind === 'tree' && focus.tree) {
      // A pickaxe bites deepest, a hatchet next; a bare hand barely scratches.
      const power = this.equipped === 'pick' ? 3 : this.equipped === 'axe' ? 2 : 1;
      this.held.swing();
      const result = this.world.chop(focus.tree, power);
      sfxChop();
      haptic('chop');

      if (result.wood > 0) {
        const gained = result.wood * (this.equipped === 'pick' ? 2 : 1);
        this.wood += gained;
        this.hud.setWood(this.wood);
        sfxPickup();
        if (result.depleted) this.hud.showToast("Cet arbre est épuisé. Cherche-en un autre.");
      }
    }
  }

  // --- fishing ---------------------------------------------------------

  nearPond() {
    const pond = WORLD.pond;
    const u = (this.pos.x - pond.x) / (pond.rx + 0.6);
    const v = (this.pos.z - pond.z) / (pond.rz + 0.6);
    return Math.hypot(u, v) < 1.55;
  }

  /// Where the line would land, if the player is aiming into the water.
  /// false when the aim is somewhere else entirely.
  computeCastPoint(target) {
    const pond = WORLD.pond;
    const dirY = Math.sin(this.pitch);
    if (dirY > -0.06) return false;

    // The camera looks along (-sin yaw, sin pitch, -cos yaw); where that ray
    // meets the water tells us about how far out the cast goes.
    const t = (0 - WORLD.eye) / dirY;
    const horizontal = Math.cos(this.pitch);
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);

    let x = this.pos.x + fx * t * horizontal;
    let z = this.pos.z + fz * t * horizontal;

    const rx = pond.rx * 0.86;
    const rz = pond.rz * 0.86;
    const u = (x - pond.x) / rx;
    const v = (z - pond.z) / rz;
    const d = Math.hypot(u, v) || 1;

    // Aiming well past the water is not a cast at the water.
    if (d > 1.6) return false;

    // Slightly off the bank is forgiven: pull the landing into the water.
    if (d > 1) {
      x = pond.x + (u / d) * rx;
      z = pond.z + (v / d) * rz;
    }

    target.set(x, 0.12, z);
    return true;
  }

  startFishing() {
    if (this.fishing.state !== 'idle') return;
    if (!this.computeCastPoint(this.castAim)) {
      this.hud.showToast("Visez l'eau pour lancer la ligne.");
      sfxTap();
      return;
    }

    const f = this.fishing;
    f.state = 'casting';
    f.t = 0;
    f.result = '';
    f.point.copy(this.castAim);

    // The cast leaves from the rod tip, wherever the camera has put it.
    this.rig.rodTipWorld(this.bobberPos);
    f.from.copy(this.bobberPos);

    this.rig.setActive(true);
    this.hud.setPrompt(null);
    sfxCast();
  }

  updateFishing(dt) {
    const f = this.fishing;
    f.t += dt;
    const bob = this.bobberPos;

    if (f.state !== 'result' && f.t > CAST_TIME) {
      // Walking away leaves the line behind; that ends it.
      if (Math.hypot(bob.x - this.pos.x, bob.z - this.pos.z) > 18) {
        this.stopFishing();
        this.hud.showToast('Vous vous êtes éloigné de la ligne.');
        return;
      }
    }

    if (f.state === 'casting') {
      const p = Math.min(1, f.t / CAST_TIME);
      bob.lerpVectors(f.from, f.point, p);
      bob.y += Math.sin(Math.PI * p) * 1.3;

      if (p >= 1) {
        f.state = 'waiting';
        f.t = 0;
        f.biteAt = 1.7 + Math.random() * 3.4;
        bob.set(f.point.x, 0.12, f.point.z);
        this.rig.splash(bob.x, bob.z);
        sfxPlop();
      }
      return;
    }

    if (f.state === 'waiting') {
      bob.set(f.point.x, 0.12 + Math.sin(f.t * 2.7) * 0.025, f.point.z);

      if (f.t >= f.biteAt) {
        f.state = 'bite';
        f.t = 0;
        this.rig.splash(bob.x, bob.z);
        sfxBite();
        haptic('bite');
      }
      return;
    }

    if (f.state === 'bite') {
      // The float goes under and shakes: strike now or lose it.
      bob.set(
        f.point.x + Math.sin(f.t * 34) * 0.025,
        -0.02 + Math.sin(f.t * 26) * 0.05,
        f.point.z
      );

      if (f.t >= BITE_WINDOW) this.finishFishing('Le poisson a filé.', false);
      return;
    }

    // 'result': the line comes back in.
    bob.y += dt * 1.5;
    bob.x += (this.pos.x - bob.x) * dt * 2.6;
    bob.z += (this.pos.z - bob.z) * dt * 2.6;
    if (f.t >= RESULT_TIME) this.stopFishing();
  }

  updateFishingPrompt() {
    const f = this.fishing;
    if (f.state === 'casting') {
      this.hud.setPrompt(null);
      return;
    }

    const vec = this.promptVec.copy(this.bobberPos);
    vec.y += 0.55;
    vec.project(this.camera);

    if (vec.z > 1) {
      this.hud.setPrompt(null);
      return;
    }

    const x = (vec.x * 0.5 + 0.5) * this.viewW;
    const y = (-vec.y * 0.5 + 0.5) * this.viewH;

    let text = f.result;
    let urgent = false;
    if (f.state === 'waiting') {
      text = 'Attendre la touche…';
    } else if (f.state === 'bite') {
      text = 'FERRER !';
      urgent = true;
    }

    this.hud.setPrompt(text, 'fish', x, y, this.touch ? null : 'E', urgent);
  }

  /// The action while a line is out: reel in early, or strike at a bite.
  handleFishingAction() {
    const f = this.fishing;

    if (f.state === 'waiting') {
      this.finishFishing('Relevé trop tôt. Rien au bout.', false);
      return;
    }

    if (f.state !== 'bite') return;

    // Roughly a third of the strikes miss the fish.
    if (Math.random() < 0.34) {
      this.finishFishing('Le poisson a filé.', false);
      return;
    }

    const roll = Math.random();
    const kind = roll < 0.5 ? 'small' : roll < 0.85 ? 'medium' : 'big';
    this.food[kind].raw += 1;
    this.refreshInventory();
    this.finishFishing(`${FISH_NAMES[kind]} ferré !`, true);
    sfxCatch();
    haptic('catch');
    this.grantXp(XP_FISH, this.bobberPos.x, this.bobberPos.y + 0.7, this.bobberPos.z);
    this.progress?.addCoins(4 + Math.floor(Math.random() * 6));
  }

  finishFishing(text, success) {
    const f = this.fishing;
    f.state = 'result';
    f.t = 0;
    f.result = text;
    this.hud.showToast(text);
    if (!success) sfxReel();
  }

  stopFishing() {
    this.fishing.state = 'idle';
    this.fishing.t = 0;
    this.fishing.result = '';
    this.rig?.setActive(false);
    this.hud.setPrompt(null);
  }

  // --- food ------------------------------------------------------------

  emptyFood() {
    return {
      small: { raw: 0, cooked: 0 },
      medium: { raw: 0, cooked: 0 },
      big: { raw: 0, cooked: 0 },
    };
  }

  /// The fish that hangs over the fire while it cooks.
  buildCookFish() {
    const group = new THREE.Group();

    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xf1d8b3, roughness: 0.75 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), bodyMaterial);
    body.scale.set(1.45, 0.62, 0.5);
    group.add(body);

    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.2, 4),
      new THREE.MeshStandardMaterial({ color: 0xe8c99f, roughness: 0.85 })
    );
    tail.rotation.z = Math.PI / 2;
    tail.position.x = -0.3;
    group.add(tail);

    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 1.3, 5),
      new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 1 })
    );
    stick.rotation.z = Math.PI / 2.2;
    stick.position.set(-0.15, -0.34, 0);
    group.add(stick);

    group.position.set(0.55, 1.05, 0.45);
    group.userData.bodyMaterial = bodyMaterial;
    return group;
  }

  /// Cooking only happens at a fire that is burning.
  canCookNow() {
    return this.fireLit && Math.hypot(this.pos.x, this.pos.z) < WORLD.fireReach;
  }

  refreshInventory() {
    this.hud.setInventory(this.inventoryItems());
    this.hud.setStocks(this.stockItems());
    this.updatePlaceButton();
  }

  /// The five stocks kept in sight: wood, fish, meat, lamps and weapons.
  stockItems() {
    const fish =
      this.food.small.raw +
      this.food.small.cooked +
      this.food.medium.raw +
      this.food.medium.cooked +
      this.food.big.raw +
      this.food.big.cooked;

    const meat =
      this.meat.rabbit.raw +
      this.meat.rabbit.cooked +
      this.meat.wolf.raw +
      this.meat.wolf.cooked;

    const weapons = this.weapons.axe + this.weapons.spear + this.weapons.pick;

    return [
      { icon: 'trees', label: 'Bois', count: this.wood },
      { icon: 'fish', label: 'Poissons', count: fish },
      { icon: 'beef', label: 'Viandes', count: meat },
      { icon: 'lamp', label: 'Lampes', count: this.lamps },
      { icon: 'sword', label: 'Armes', count: weapons },
    ];
  }

  inventoryItems() {
    const items = [];
    const canCook = this.canCookNow();

    for (const kind of FISH_KINDS) {
      const raw = this.food[kind].raw;
      const cooked = this.food[kind].cooked;

      if (raw > 0) {
        items.push({
          icon: 'fish',
          label: `${FISH_NAMES[kind]} cru`,
          note: `+${RAW_NUTRITION[kind]} faim`,
          count: raw,
          actions: [
            { label: 'Manger', run: () => this.eatFood(kind, false) },
            { label: 'Cuire', disabled: !canCook, run: () => this.startCooking(kind) },
          ],
        });
      }

      if (cooked > 0) {
        items.push({
          icon: 'fish',
          label: `${FISH_NAMES[kind]} cuit`,
          note: `+${COOKED_NUTRITION[kind]} faim`,
          count: cooked,
          actions: [{ label: 'Manger', run: () => this.eatFood(kind, true) }],
        });
      }
    }

    if (this.extraFood.jerky > 0) {
      items.push({
        icon: 'beef',
        label: 'Viande séchée',
        note: '+35 faim',
        count: this.extraFood.jerky,
        actions: [{ label: 'Manger', run: () => this.eatExtraFood('jerky') }],
      });
    }

    if (this.extraFood.berries > 0) {
      items.push({
        icon: 'cherry',
        label: 'Baies sauvages',
        note: '+15 faim',
        count: this.extraFood.berries,
        actions: [{ label: 'Manger', run: () => this.eatExtraFood('berries') }],
      });
    }

    for (const kind of ['rabbit', 'wolf']) {
      const stack = this.meat[kind];

      if (stack.raw > 0) {
        items.push({
          icon: 'beef',
          label: `${MEAT_NAMES[kind]} crue`,
          note: `+${MEAT_NUTRITION[kind].raw} faim`,
          count: stack.raw,
          actions: [
            { label: 'Manger', run: () => this.eatFood(kind, false, 'meat') },
            { label: 'Cuire', disabled: !canCook, run: () => this.startCooking(kind, 'meat') },
          ],
        });
      }

      if (stack.cooked > 0) {
        items.push({
          icon: 'beef',
          label: `${MEAT_NAMES[kind]} cuite`,
          note: `+${MEAT_NUTRITION[kind].cooked} faim`,
          count: stack.cooked,
          actions: [{ label: 'Manger', run: () => this.eatFood(kind, true, 'meat') }],
        });
      }
    }

    for (const kind of ['axe', 'spear', 'pick']) {
      const count = this.weapons[kind];
      if (count <= 0) continue;

      const info = LOOT_INFO[kind];
      items.push({
        icon: info.icon,
        label: info.label,
        note: info.note,
        count,
        actions: [
          {
            label: this.equipped === kind ? 'Ranger' : 'Équiper',
            run: () => this.equipWeapon(kind),
          },
        ],
      });
    }

    if (this.stones > 0) {
      items.push({
        icon: 'package',
        label: 'Pierres',
        note: "pour l'établi",
        count: this.stones,
        actions: [],
      });
    }

    if (this.build.wall > 0) {
      items.push({
        icon: 'brick-wall',
        label: 'Mur en bois',
        note: 'à poser devant soi',
        count: this.build.wall,
        actions: [{ label: 'Poser', run: () => this.placeBuild('wall') }],
      });
    }

    if (this.build.trap > 0) {
      items.push({
        icon: 'footprints',
        label: 'Piège à pointes',
        note: 'se referme sur ce qui marche dessus',
        count: this.build.trap,
        actions: [{ label: 'Poser', run: () => this.placeBuild('trap') }],
      });
    }

    if (this.lamps > 0) {
      items.push({
        icon: 'lamp',
        label: this.lampOn ? 'Lampe allumée' : 'Lampe portable',
        note: `batterie ${Math.round(this.lampBattery * 100)} %`,
        count: this.lamps,
        actions: [{ label: this.lampOn ? 'Éteindre' : 'Allumer', run: () => this.toggleLamp() }],
      });
    }

    return items;
  }

  // --- the workbench -----------------------------------------------------

  openCraft() {
    this.hud.showCraft({
      stocks: `Bois ${this.wood} · Pierres ${this.stones}`,
      recipes: this.craftRecipes(),
    });
    sfxTap();
  }

  /// What the bench can make, and whether the player has the wood and stones.
  craftRecipes() {
    return [
      {
        icon: 'hammer',
        label: 'Pioche',
        note: 'casse plus vite, rapporte plus',
        cost: '4 bois · 3 pierres',
        canCraft: this.wood >= 4 && this.stones >= 3,
        run: () => this.craft('pick'),
      },
      {
        icon: 'brick-wall',
        label: 'Mur en bois',
        note: 'une barrière à poser devant soi',
        cost: '3 bois',
        canCraft: this.wood >= 3,
        run: () => this.craft('wall'),
      },
      {
        icon: 'footprints',
        label: 'Piège à pointes',
        note: 'se referme sur ce qui marche dessus',
        cost: '2 bois · 2 pierres',
        canCraft: this.wood >= 2 && this.stones >= 2,
        run: () => this.craft('trap'),
      },
    ];
  }

  craft(kind) {
    if (kind === 'pick') {
      if (this.wood < 4 || this.stones < 3) return;
      this.wood -= 4;
      this.stones -= 3;
      this.weapons.pick += 1;
      // The tool goes straight into the hand: the next swing is with it.
      this.equipped = 'pick';
      this.held.setType('pick');
      this.hud.showToast('Pioche fabriquée et prise en main.');
    } else if (kind === 'wall') {
      if (this.wood < 3) return;
      this.wood -= 3;
      this.build.wall += 1;
      this.hud.showToast('Mur en bois prêt. Posez-le avec le bouton.');
    } else if (kind === 'trap') {
      if (this.wood < 2 || this.stones < 2) return;
      this.wood -= 2;
      this.stones -= 2;
      this.build.trap += 1;
      this.hud.showToast('Piège prêt. Posez-le devant vous.');
    } else {
      return;
    }

    sfxPickup();
    haptic('pickup');
    this.hud.setWood(this.wood);
    this.refreshInventory();
    this.hud.showCraft({
      stocks: `Bois ${this.wood} · Pierres ${this.stones}`,
      recipes: this.craftRecipes(),
    });
  }

  /// Puts down a fence or a trap, a step ahead of the player.
  placeBuild(kind = null) {
    const chosen = kind || (this.build.wall > 0 ? 'wall' : this.build.trap > 0 ? 'trap' : null);

    if (!chosen || this.build[chosen] <= 0) {
      this.hud.showToast("Rien à poser : fabriquez un mur ou un piège à l'établi.");
      sfxTap();
      return;
    }

    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const reach = chosen === 'wall' ? 2.1 : 1.7;
    const x = this.pos.x + fx * reach;
    const z = this.pos.z + fz * reach;

    if (this.world.inPond(x, z, 0.5)) {
      this.hud.showToast("Pas dans l'eau.");
      sfxTap();
      return;
    }

    for (const tree of this.world.trees) {
      if (tree.depleted) continue;
      if (Math.hypot(tree.x - x, tree.z - z) < tree.radius + 0.7) {
        this.hud.showToast("Trop près d'un arbre.");
        sfxTap();
        return;
      }
    }

    if (chosen === 'wall') this.world.placeWall(x, z, this.yaw);
    else this.world.placeTrap(x, z);

    this.build[chosen] -= 1;
    sfxChop();
    haptic('impact');
    this.hud.showToast(chosen === 'wall' ? 'Mur posé.' : 'Piège posé.');
    this.refreshInventory();
  }

  /// The button that puts down what the bench has built, and how many are left.
  updatePlaceButton() {
    const count = this.build.wall + this.build.trap;
    const icon = this.build.wall > 0 ? 'brick-wall' : 'footprints';
    this.hud.setPlace(count, icon);
  }

  /// Traps bite whatever walks on them: an animal, or the player.
  updateTraps(dt) {
    void dt;

    for (const trap of this.world.traps) {
      if (!trap.armed) continue;

      for (const animal of this.animals.list) {
        if (!animal.alive) continue;
        if (Math.hypot(animal.x - trap.x, animal.z - trap.z) > 0.8) continue;

        this.world.triggerTrap(trap);
        const result = this.animals.hit(animal, 4);
        sfxChop();
        haptic('impact');

        if (result.killed && MEAT_NAMES[result.kind]) {
          this.addMeat(result.kind, 1);
          this.hud.showToast('Le piège a tué sa prise.');
        } else {
          this.hud.showToast("Le piège s'est refermé.");
        }
        break;
      }

      if (!trap.armed) continue;

      // The thing in the woods can walk on one too, and it does not like it.
      if (
        this.monster &&
        this.monster.group.visible &&
        Math.hypot(this.monster.x - trap.x, this.monster.z - trap.z) < 0.9
      ) {
        this.world.triggerTrap(trap);
        if (this.monster.stagger(trap.x, trap.z)) {
          sfxGrowl();
          haptic('hurt');
          this.hud.showToast('Le piège blesse le monstre : il recule.');
        }
        continue;
      }

      if (Math.hypot(this.pos.x - trap.x, this.pos.z - trap.z) < 0.7) {
        this.world.triggerTrap(trap);
        this.health -= 12;
        this.damageGlow = 1;
        sfxHurt();
        haptic('hurt');
        this.hud.showToast('Les pointes vous ont entaillé.');
      }
    }
  }

  /// The raw/cooked stack for a food kind, whatever it came from.
  stackFor(source, kind) {
    if (source === 'meat') return this.meat[kind] || null;
    return this.food[kind] || null;
  }

  foodName(source, kind) {
    if (source !== 'meat') return FISH_NAMES[kind];
    return MEAT_NAMES[kind];
  }

  eatFood(kind, cooked, source = 'fish') {
    const stack = this.stackFor(source, kind);
    if (!stack) return;

    const available = cooked ? stack.cooked : stack.raw;
    if (available <= 0) return;

    if (cooked) stack.cooked -= 1;
    else stack.raw -= 1;

    const table =
      source === 'meat'
        ? MEAT_NUTRITION[kind]
        : { raw: RAW_NUTRITION[kind], cooked: COOKED_NUTRITION[kind] };
    const healingTable =
      source === 'meat'
        ? MEAT_HEALTH[kind]
        : { raw: RAW_HEALTH[kind], cooked: COOKED_HEALTH[kind] };

    const nutrition = cooked ? table.cooked : table.raw;
    const healing = cooked ? healingTable.cooked : healingTable.raw;

    this.hunger = Math.min(100, this.hunger + nutrition);
    this.health = Math.min(WORLD.maxHealth, this.health + healing);
    this.hungerWarned.low = false;
    this.hungerWarned.empty = false;

    sfxEat();
    haptic('eat');
    this.hud.showToast(
      `${this.foodName(source, kind)} ${cooked ? 'cuit' : 'cru'} mangé · +${nutrition} de faim`
    );
    this.refreshInventory();
  }

  /// Putting food over the fire takes a few seconds; it feeds far better.
  startCooking(kind, source = 'fish') {
    if (this.cooking.active) return;
    if (!this.canCookNow()) {
      this.hud.showToast("Approchez-vous d'un feu allumé, au camp, pour faire cuire la nourriture.");
      sfxTap();
      return;
    }

    const stack = this.stackFor(source, kind);
    if (!stack || stack.raw <= 0) return;

    stack.raw -= 1;
    this.cooking.active = true;
    this.cooking.t = 0;
    this.cooking.kind = kind;
    this.cooking.source = source;

    // Meat on the skewer is redder than a fish.
    const bodyMaterial = this.cookFish?.userData?.bodyMaterial;
    if (bodyMaterial) bodyMaterial.color.setHex(source === 'meat' ? 0xb8563e : 0xf1d8b3);

    this.hud.setInventoryOpen(false);
    this.refreshInventory();
    sfxCook();
    haptic('pickup');
  }

  updateCooking(dt) {
    if (!this.cooking.active) {
      if (this.cookFish) this.cookFish.visible = false;
      return;
    }

    this.cooking.t += dt;
    if (this.cookFish) {
      this.cookFish.visible = true;
      this.cookFish.rotation.y += dt * 1.8;
      this.cookFish.position.y = 1.05 + Math.sin(this.cooking.t * 2.2) * 0.03;
    }

    if (this.cooking.t < WORLD.cookSeconds) return;

    this.cooking.active = false;
    if (this.cookFish) this.cookFish.visible = false;

    const { kind, source } = this.cooking;
    const stack = this.stackFor(source, kind);
    if (stack) stack.cooked += 1;
    this.refreshInventory();

    this.hud.showToast(`${this.foodName(source, kind)} cuit, prêt à manger.`);
    sfxCooked();
    haptic('cooked');
  }

  updateCookingPrompt() {
    const vec = this.promptVec.set(0, 1.7, 0);
    vec.project(this.camera);

    if (vec.z > 1) {
      this.hud.setPrompt(null);
      return;
    }

    const x = (vec.x * 0.5 + 0.5) * this.viewW;
    const y = (-vec.y * 0.5 + 0.5) * this.viewH;
    const left = Math.max(0, WORLD.cookSeconds - this.cooking.t);
    this.hud.setPrompt(`Cuisson… ${left.toFixed(1)} s`, 'flame', x, y, null, false);
  }

  // --- chests and gear -------------------------------------------------

  openChest(chest) {
    if (!chest.opened) {
      chest.opened = true;
      sfxChest();
      haptic('impact');

      // Opening a chest is worth at least five experience, and a handful of coins.
      const xp = XP_CHEST_MIN + Math.floor(Math.random() * 6);
      this.grantXp(xp, chest.x, 0.9, chest.z);
      this.addCoins(18 + Math.floor(Math.random() * 22));
    }
    this.lootChest = chest;
    this.showLootPanel();
  }

  showLootPanel() {
    const chest = this.lootChest;
    if (!chest) return;

    const counts = new Map();
    for (const key of chest.loot) {
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    const entries = [];
    for (const [key, count] of counts) {
      const info = LOOT_INFO[key];
      if (!info) continue;
      entries.push({
        icon: info.icon,
        label: info.label,
        note: info.note,
        count,
        run: () => this.takeLoot(key),
      });
    }

    this.hud.showLoot('Coffre', entries, {
      onTakeAll: () => this.takeLoot(null),
      onClose: () => this.closeLoot(),
    });
  }

  /// `key === null` empties the chest in one go.
  takeLoot(key) {
    const chest = this.lootChest;
    if (!chest) return;

    let taken = 0;
    const remaining = [];
    for (const item of chest.loot) {
      if (key === null || item === key) {
        this.addLoot(item, 1);
        taken += 1;
      } else {
        remaining.push(item);
      }
    }
    chest.loot = remaining;
    if (taken === 0) return;

    this.refreshInventory();
    sfxLoot();
    haptic('pickup');

    if (chest.loot.length === 0) {
      this.hud.hideLoot();
      this.lootChest = null;
      this.hud.showToast('Coffre vidé. Il reste ouvert.');
    } else {
      this.showLootPanel();
    }
  }

  closeLoot() {
    this.hud.hideLoot();
    this.lootChest = null;
  }

  addLoot(key, count) {
    if (count <= 0) return;
    switch (key) {
      case 'lamp':
        this.lamps += count;
        this.applyLampLight();
        break;
      case 'axe':
      case 'spear':
      case 'pick':
        this.weapons[key] += count;
        break;
      case 'jerky':
        this.extraFood.jerky += count;
        break;
      case 'berries':
        this.extraFood.berries += count;
        break;
      default:
        break;
    }
  }

  equipWeapon(kind) {
    if (!this.weapons[kind]) return;

    this.equipped = this.equipped === kind ? null : kind;
    this.held.setType(this.equipped);
    haptic('pickup');
    this.hud.showToast(
      this.equipped ? `${WEAPON_NAMES[kind]} en main.` : `${WEAPON_NAMES[kind]} rangé.`
    );
    this.refreshInventory();
  }

  eatExtraFood(key) {
    const info = EXTRA_FOOD[key];
    if (!info || this.extraFood[key] <= 0) return;

    this.extraFood[key] -= 1;
    this.hunger = Math.min(100, this.hunger + info.hunger);
    this.health = Math.min(WORLD.maxHealth, this.health + info.health);
    this.hungerWarned.low = false;
    this.hungerWarned.empty = false;

    sfxEat();
    haptic('eat');
    this.hud.showToast(`${info.label} mangé · +${info.hunger} de faim`);
    this.refreshInventory();
  }

  /// The lamp: it has to be lit to give light, and its battery runs down while
  /// it burns. Put it out and it refills in the bag.
  applyLampLight() {
    if (!this.lampLight) return;

    if (this.lamps <= 0 || !this.lampOn || this.lampBattery <= 0) {
      this.lampLight.intensity = 0;
      this.lampLight.distance = 0;
      return;
    }

    const lamps = Math.min(3, this.lamps);
    const power = 0.35 + 0.65 * Math.min(1, this.lampBattery * 1.2);
    this.lampLight.intensity = (7 + lamps * 2) * power;
    this.lampLight.distance = 10 + lamps * 2;
  }

  toggleLamp() {
    if (this.lamps <= 0) {
      this.hud.showToast("Pas de lampe : ouvrez un coffre dans les bois.");
      sfxTap();
      return;
    }

    if (!this.lampOn && this.lampBattery <= 0.03) {
      this.hud.showToast("La batterie est vide : laissez la lampe s'éteindre un moment.");
      sfxTap();
      return;
    }

    this.lampOn = !this.lampOn;
    this.lastLampShown = -1;
    this.applyLampLight();
    this.hud.setLamp(this.lampOn, this.lampBattery);
    this.hud.showToast(
      this.lampOn ? 'Lampe allumée : la batterie descend.' : 'Lampe éteinte : la batterie remonte.'
    );
    sfxTap();
    haptic('tick');
    this.refreshInventory();
  }

  /// One frame of the battery, and the button that shows it.
  updateLamp(dt) {
    if (this.lamps <= 0) {
      this.lampOn = false;
      this.lampBattery = 1;
      this.applyLampLight();
      if (this.lastLampShown !== -1) {
        this.lastLampShown = -1;
        this.hud.setLampAvailable(false);
        this.hud.setLamp(false, 1);
      }
      return;
    }

    if (this.lampOn) {
      this.lampBattery = Math.max(0, this.lampBattery - dt / WORLD.lampDrainSeconds);
      if (this.lampBattery <= 0) {
        this.lampOn = false;
        this.hud.showToast('La batterie est vide : la lampe se recharge.');
        sfxTap();
      }
    } else {
      this.lampBattery = Math.min(1, this.lampBattery + dt / WORLD.lampRechargeSeconds);
    }

    this.applyLampLight();

    if (Math.abs(this.lampBattery - this.lastLampShown) > 0.008 || this.lampOn !== this.hud.lampOn) {
      this.lastLampShown = this.lampBattery;
      this.hud.setLampAvailable(true);
      this.hud.setLamp(this.lampOn, this.lampBattery);
    }
  }

  /// Coins, for the one thing the shop sells. The lobby shows the tally.
  addCoins(amount) {
    if (!this.progress) return;
    this.progress.addCoins(amount);
    this.lobby?.setCoins(this.progress.coins, this.progress.hasRadar());
    this.hud.showToast(`+${amount} pièces`);
  }

  buyRadar() {
    if (!this.progress) return;

    if (this.progress.buyRadar()) {
      this.lobby?.setCoins(this.progress.coins, true);
      this.lobby?.setParty(this.partyCode, 'Détecteur acheté : un point rouge suivra le monstre.');
      sfxLoot();
      haptic('cooked');
      return;
    }

    this.lobby?.setParty(
      this.partyCode,
      `Il faut ${RADAR_PRICE} pièces pour le détecteur. Les coffres en donnent.`
    );
    sfxTap();
  }

  addMeat(kind, count) {
    if (count <= 0) return;
    if (!this.meat[kind]) return;
    this.meat[kind].raw += count;
    this.refreshInventory();
  }

  /// Wolves chase and bite, frogs lunge at whoever stands near the water.
  updateAnimals(dt) {
    this.animals.setWalls(this.world.builtWalls);
    const result = this.animals.update(dt, this.pos);

    if (result.alerted) {
      sfxGrowl();
      haptic('tick');
    }

    if (!result.damage) return;

    this.health -= result.damage;
    this.damageGlow = 1;
    sfxBite();
    haptic('hurt');

    if (!this.biteWarned) {
      this.biteWarned = true;
      this.hud.showToast("On vous mord ! Frappez avec l'action, ou éloignez-vous.");
    }
  }

  /// Leaving the run from the menu: the world stops and the card offers a
  /// fresh start.
  quitGame() {
    if (this.state !== 'playing') return;

    this.vel.set(0, 0, 0);
    this.hud.setInventoryOpen(false);
    this.hud.hideLoot();
    this.hud.setPrompt(null);

    const minutes = Math.floor(this.elapsed / 60);
    const seconds = Math.floor(this.elapsed % 60);
    this.showLobby({
      message: 'Partie quittée.',
      summary: `Survie : ${minutes} min ${seconds} s`,
    });
    sfxTap();
  }

  // --- lobby -------------------------------------------------------------

  showLobby({ message = null, summary = '' } = {}) {
    this.state = 'lobby';
    this.hud.hideChat();
    this.avatar?.setVisible(true);
    if (this.selfAvatar) this.selfAvatar.group.visible = false;
    if (this.lobbyPad) this.lobbyPad.visible = true;
    this.hud.setVisible(false);
    this.hud.setPrompt(null);
    this.hud.setVignette(0);
    this.hud.setAlert(null);
    this.hud.setRadar(null);
    this.lobby?.setCoins(this.progress.coins, this.progress.hasRadar());
    this.lobby?.setProgress(this.progress.level, this.progress.xp, this.progress.needed());
    this.lobby?.setParty(this.partyCode, this.partyStatus());
    this.lobby?.show({ message, summary });
    this.friendTimer = 0;
  }

  startGame() {
    if (this.state === 'playing') return;

    this.state = 'playing';
    this.avatar?.setVisible(false);
    if (this.lobbyPad) this.lobbyPad.visible = false;
    this.lobby?.hide();
    this.hud.setVisible(true);
    this.hud.setPartyTools(Boolean(this.partyCode));
    this.reset();
    this.applySkin(this.skin);
  }

  /// The lobby lets the forest breathe behind the menu, but nothing topples.
  updateLobby(dt) {
    // A lit fire behind the character, for the mood of a camp at dusk, without
    // the safety ring the run has not earned yet.
    this.world.update(dt, true, 1);
    this.world.setSafeRadius(0);
    this.animals?.setSafeRadius(0);
    this.world.setNight(0.18);
    this.animals?.update(dt, this.pos);
    // The thing from the woods stands beyond the fire, its eyes red in the dark.
    this.monster?.showcase(dt);
    this.avatar?.update(dt);
    this.applyLobbyCamera(dt);
    this.held?.update(dt, this.camera);
    this.input.consumeLook();

    // Keep the room and the friends list alive while the menu is open.
    this.net.update(dt, { skin: this.skin, level: this.progress ? this.progress.level : 0, x: 0, y: 0, z: 0, yaw: 0 });
    this.lobby?.setRoomInfo({
      myId: playerId(),
      owner: this.net.owner,
      private: this.net.private,
      players: this.net.players,
    });

    this.friendTimer -= dt;
    if (this.friendTimer <= 0) {
      this.friendTimer = 2;
      this.pollFriends();

      // Keep the room status honest, unless a message is being read.
      if (performance.now() > this.lobbyMessageUntil) {
        this.lobby?.setParty(this.partyCode, this.partyStatus());
      }
    }

    if (this.net.kicked) {
      this.net.kicked = false;
      this.partyCode = '';
      savePartyCode('');
      this.lobby?.setParty('', 'Vous avez été exclu du salon.');
      this.hud.showToast('Vous avez été exclu du salon.');
    }

    if (
      this.input.consumeRestart() ||
      this.input.consumeAction() ||
      this.input.consumeJump()
    ) {
      this.startGame();
    }
  }

  /// A slow turn around the character, framed so it stands in the menu's band.
  applyLobbyCamera(dt) {
    const avatar = this.avatar;
    if (!avatar) return;

    this.lobbyOrbit += dt * 0.16;
    const radius = 3.2;
    const x = avatar.group.position.x + Math.sin(this.lobbyOrbit) * radius;
    const z = avatar.group.position.z + Math.cos(this.lobbyOrbit) * radius;

    // The menu card sits in the middle of the screen, so the camera frames the
    // character in the band above it rather than dead centre.
    this.camera.position.set(x, 1.2, z);
    this.camera.lookAt(avatar.group.position.x, 0.35, avatar.group.position.z);
  }

  // --- the room ---------------------------------------------------------

  /// Holds the chat open with the room.
  createParty() {
    this.partyCode = randomCode();
    savePartyCode(this.partyCode);
    this.net.setRoom(this.partyCode);
    this.chat.setRoom(this.partyCode);
    this.hud.setPartyTools(true);
    this.lobby?.setParty(this.partyCode, 'Salon créé. Partagez le code avec vos amis.');
    haptic('pickup');
  }

  joinParty(value) {
    const code = normalizeCode(value);
    if (code.length < 4) {
      this.lobby?.setParty(this.partyCode, "Ce code n'est pas valide.");
      return;
    }

    this.partyCode = code;
    savePartyCode(code);
    this.net.setRoom(code);
    this.chat.setRoom(code);
    this.hud.setPartyTools(true);
    this.lobby?.setParty(code, `Salon ${code} rejoint.`);
    haptic('pickup');
  }

  leaveParty() {
    this.partyCode = '';
    savePartyCode('');
    this.net.leave();
    this.chat.setRoom('');
    this.chat.messages = [];
    this.hud.setChatMessages([]);
    this.hud.setPartyTools(false);
    this.clearRemotes();
    this.lobby?.setParty('', 'Vous avez quitté le salon.');
  }

  /// What the lobby says about the room right now.
  partyStatus() {
    if (!this.partyCode) return '';
    if (!this.net.online) return this.net.failed ? 'Serveur injoignable pour le moment.' : 'Connexion au salon…';

    const players = this.net.players.length + 1;
    return `En ligne · ${players} joueur${players > 1 ? 's' : ''}`;
  }

  /// Sends our position and draws the other players where they are.
  updateParty(dt) {
    this.net.update(dt, {
      skin: this.skin,
      level: this.progress ? this.progress.level : 0,
      x: this.pos.x,
      y: this.jumpY,
      z: this.pos.z,
      yaw: this.yaw,
    });

    const peers = this.net.players;
    const alive = new Set();

    for (const peer of peers) {
      alive.add(peer.id);

      let remote = this.remotes.get(peer.id);
      if (!remote) {
        const wrapper = new THREE.Group();
        const avatar = new Avatar();
        wrapper.add(avatar.group);
        wrapper.position.set(peer.x, 0, peer.z);
        wrapper.rotation.y = peer.yaw || 0;
        this.root.add(wrapper);
        remote = { wrapper, avatar, x: peer.x, z: peer.z, yaw: peer.yaw || 0 };
        this.remotes.set(peer.id, remote);
      }

      remote.x = peer.x;
      remote.z = peer.z;
      remote.yaw = peer.yaw || 0;
      remote.avatar.update(dt);
    }

    for (const [id, remote] of this.remotes) {
      if (alive.has(id)) continue;
      this.root.remove(remote.wrapper);
      this.remotes.delete(id);
    }

    for (const remote of this.remotes.values()) {
      const wrapper = remote.wrapper;
      const blend = Math.min(1, dt * 8);
      wrapper.position.x += (remote.x - wrapper.position.x) * blend;
      wrapper.position.z += (remote.z - wrapper.position.z) * blend;

      let delta = remote.yaw - wrapper.rotation.y;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      wrapper.rotation.y += delta * blend;
    }

    const count = this.net.players.length;
    if (count !== this.remoteCount) {
      const before = this.remoteCount;
      this.remoteCount = count;

      if (count > before) this.hud.showToast(`Un ami a rejoint le salon (${count + 1} joueurs).`);
      else if (before > 0) this.hud.showToast('Un ami a quitté le salon.');
    }
  }

  /// A message the player can actually read: the game HUD is hidden behind the
  /// lobby, so it goes into the room's status line too.
  lobbySay(text) {
    this.hud.showToast(text);
    this.lobbyMessageUntil = performance.now() + 4000;
    this.lobby?.setParty(this.partyCode, text);
  }

  /// Asks the server for the friends picture and paints the menu.
  async pollFriends() {
    const ok = await this.friends.refresh(this.partyCode);
    this.lobby?.setFriends({
      code: this.friends.code,
      name: this.friends.name,
      friends: this.friends.friends,
      requests: this.friends.requests,
      invite: this.friends.invite,
      online: ok,
    });
  }

  async addFriend(value) {
    const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      this.lobbySay("Ce code ami n'est pas valide.");
      return;
    }

    const result = await this.friends.add(code);
    if (!result.ok) {
      this.lobbySay(
        result.error === 'unknown' ? 'Aucun joueur avec ce code.' : "La demande n'est pas partie."
      );
      return;
    }

    this.lobbySay(
      result.data.status === 'sent'
        ? `Demande envoyée à ${result.data.name || 'ce joueur'}.`
        : 'Vous êtes déjà amis.'
    );
    this.pollFriends();
  }

  async answerFriend(id, accept) {
    await this.friends.answer(id, accept);
    this.lobbySay(accept ? 'Demande acceptée.' : 'Demande refusée.');
    this.pollFriends();
  }

  async removeFriend(id) {
    await this.friends.remove(id);
    this.lobbySay('Ami retiré.');
    this.pollFriends();
  }

  async inviteFriend(id) {
    if (!this.partyCode) {
      this.lobbySay("Créez d'abord un salon.");
      return;
    }

    const result = await this.friends.invite(id, this.partyCode);
    this.lobbySay(result.ok ? 'Invitation envoyée.' : "L'invitation n'est pas partie.");
  }

  joinFriendRoom(room) {
    this.joinParty(room);
    this.lobbySay(`Salon ${this.partyCode} rejoint.`);
  }

  async togglePrivate(value) {
    if (!this.partyCode) return;
    const result = await this.friends.setPrivate(this.partyCode, value);
    if (!result.ok) {
      this.lobbySay('Seul le créateur du salon peut le fermer.');
      return;
    }
    this.lobbySay(value ? 'Salon privé : seuls vos amis entrent.' : 'Salon ouvert à tous.');
  }

  async kickPlayer(id) {
    if (!this.partyCode) return;
    const result = await this.friends.kick(this.partyCode, id);
    this.lobbySay(result.ok ? 'Joueur exclu du salon.' : "Vous n'êtes pas le créateur du salon.");
  }

  async copyFriendCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      this.lobbySay('Code ami copié.');
    } catch (error) {
      this.lobbySay('Copie impossible : notez le code à la main.');
    }
  }

  clearRemotes() {
    for (const remote of this.remotes.values()) this.root.remove(remote.wrapper);
    this.remotes.clear();
    this.remoteCount = 0;
  }

  async copyPartyLink(code) {
    try {
      await navigator.clipboard.writeText(shareLink(code));
      this.lobby?.setParty(code, 'Lien copié : envoyez-le à un ami.');
    } catch (error) {
      this.lobby?.setParty(code, 'Copie impossible : notez le code à la main.');
    }
  }

  applySkin(id) {
    const style = SKIN_STYLES[id] || SKIN_STYLES.naturel;
    this.skin = SKIN_STYLES[id] ? id : 'naturel';
    this.held?.setSkinColor(style.wood);
    this.rig?.setSkinColor(style.rod);
  }

  /// Experience for what the player just did, floating up where it happened.
  grantXp(amount, worldX, worldY, worldZ) {
    if (!this.progress) return;

    const levels = this.progress.addXp(amount);

    const vec = this.xpVec.set(worldX, worldY, worldZ).project(this.camera);
    if (vec.z < 1) {
      const x = (vec.x * 0.5 + 0.5) * this.viewW;
      const y = (-vec.y * 0.5 + 0.5) * this.viewH;
      this.hud.showXp(x, y, amount);
    }

    this.hud.setLevel(this.progress.level, this.progress.xp, this.progress.needed());

    if (levels > 0) {
      this.hud.showToast(`Niveau ${this.progress.level} !`);
      sfxLoot();
      haptic('cooked');
      this.lobby?.setProgress(this.progress.level, this.progress.xp, this.progress.needed());
    }
  }

  // --- the cabin's storage ---------------------------------------------

  loadStorage() {
    this.storage = {};
    try {
      const raw = window.localStorage.getItem('fy-mobile-house');
      if (!raw) return;
      const saved = JSON.parse(raw);
      for (const [key, value] of Object.entries(saved)) {
        if (typeof value === 'number' && value > 0) this.storage[key] = Math.floor(value);
      }
    } catch (error) {
      // A refused store simply starts empty.
    }
  }

  saveStorage() {
    try {
      window.localStorage.setItem('fy-mobile-house', JSON.stringify(this.storage));
    } catch (error) {
      // Same as above: the storage still works for this session.
    }
  }

  allItemKeys() {
    const keys = [];
    for (const kind of FISH_KINDS) {
      keys.push(`fish:${kind}:raw`, `fish:${kind}:cooked`);
    }
    keys.push('meat:rabbit:raw', 'meat:rabbit:cooked', 'meat:wolf:raw', 'meat:wolf:cooked');
    keys.push('extra:jerky', 'extra:berries');
    keys.push('weapon:axe', 'weapon:spear', 'weapon:pick');
    keys.push('lamp');
    return keys;
  }

  itemInfo(key) {
    const [group, kind, state] = key.split(':');

    if (group === 'fish') {
      return { icon: 'fish', label: `${FISH_NAMES[kind]} ${state === 'cooked' ? 'cuit' : 'cru'}` };
    }
    if (group === 'meat') {
      return { icon: 'beef', label: `${MEAT_NAMES[kind]} ${state === 'cooked' ? 'cuite' : 'crue'}` };
    }
    if (group === 'extra') {
      return kind === 'jerky'
        ? { icon: 'beef', label: 'Viande séchée' }
        : { icon: 'cherry', label: 'Baies sauvages' };
    }
    if (group === 'weapon') {
      return { icon: LOOT_INFO[kind].icon, label: WEAPON_NAMES[kind] };
    }
    return { icon: 'lamp', label: 'Lampe portable' };
  }

  getSlot(key) {
    const [group, kind, state] = key.split(':');
    if (group === 'fish') return this.food[kind] ? this.food[kind][state] || 0 : 0;
    if (group === 'meat') return this.meat[kind] ? this.meat[kind][state] || 0 : 0;
    if (group === 'extra') return this.extraFood[kind] || 0;
    if (group === 'weapon') return this.weapons[kind] || 0;
    if (group === 'lamp') return this.lamps || 0;
    return 0;
  }

  setSlot(key, value) {
    const [group, kind, state] = key.split(':');
    const count = Math.max(0, Math.floor(value));

    if (group === 'fish' && this.food[kind]) this.food[kind][state] = count;
    else if (group === 'meat' && this.meat[kind]) this.meat[kind][state] = count;
    else if (group === 'extra') this.extraFood[kind] = count;
    else if (group === 'weapon') this.weapons[kind] = count;
    else if (group === 'lamp') this.lamps = count;
  }

  houseEntries(stored) {
    const entries = [];
    for (const key of this.allItemKeys()) {
      const count = stored ? this.storage[key] || 0 : this.getSlot(key);
      if (count <= 0) continue;
      const info = this.itemInfo(key);
      entries.push({ key, icon: info.icon, label: info.label, count });
    }
    return entries;
  }

  openHouse() {
    this.refreshHouse(true);
  }

  refreshHouse(force = false) {
    if (!force && !this.hud.houseOpen) return;
    this.hud.showHouse({
      stored: this.houseEntries(true),
      carried: this.houseEntries(false),
      onTake: (key) => this.takeFromHouse(key),
      onStore: (key) => this.storeInHouse(key),
      onClose: () => {},
    });
  }

  storeInHouse(key) {
    const have = this.getSlot(key);
    if (have <= 0) return;

    this.setSlot(key, have - 1);
    this.storage[key] = (this.storage[key] || 0) + 1;
    this.saveStorage();

    const [group, kind] = key.split(':');
    if (group === 'weapon' && this.equipped === kind && this.weapons[kind] <= 0) {
      this.equipped = null;
      this.held?.setType(null);
    }
    if (group === 'lamp') this.applyLampLight();

    sfxLoot();
    haptic('pickup');
    this.refreshInventory();
    this.refreshHouse();
  }

  takeFromHouse(key) {
    const count = this.storage[key] || 0;
    if (count <= 0) return;

    if (count <= 1) delete this.storage[key];
    else this.storage[key] = count - 1;

    this.setSlot(key, this.getSlot(key) + 1);
    this.saveStorage();

    if (key.split(':')[0] === 'lamp') this.applyLampLight();

    sfxLoot();
    haptic('pickup');
    this.refreshInventory();
    this.refreshHouse();
  }

  /// A circle pushed out of an axis-aligned box.
  pushOutOfBox(pos, box, radius) {
    const x = Math.max(box.minX, Math.min(pos.x, box.maxX));
    const z = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
    const dx = pos.x - x;
    const dz = pos.z - z;
    const d2 = dx * dx + dz * dz;

    if (d2 >= radius * radius) return;

    if (d2 > 0.000001) {
      const d = Math.sqrt(d2);
      pos.x = x + (dx / d) * radius;
      pos.z = z + (dz / d) * radius;
      return;
    }

    // Dead centre: leave through the nearest face.
    const left = pos.x - box.minX;
    const right = box.maxX - pos.x;
    const near = pos.z - box.minZ;
    const far = box.maxZ - pos.z;
    const smallest = Math.min(left, right, near, far);

    if (smallest === left) pos.x = box.minX - radius;
    else if (smallest === right) pos.x = box.maxX + radius;
    else if (smallest === near) pos.z = box.minZ - radius;
    else pos.z = box.maxZ + radius;
  }

  updateHUD(hour) {
    this.hud.setWood(this.wood);
    this.hud.setHealth(this.health);
    this.hud.setHunger(this.hunger);
    this.hud.setStocks(this.stockItems());
    this.hud.setFire(
      this.fireLit,
      this.fireReserve,
      fireSeconds(this.fireReserve, this.fireLevel),
      this.fireLevel
    );

    const night = this.nightT >= 0.98;
    const changing = this.nightT > 0.02 && !night;
    const period = night ? 'NUIT' : changing ? (hour >= 12 ? 'CRÉPUSCULE' : 'AUBE') : 'JOUR';

    this.hud.setTimer(`${period} · ${clockText(hour)}`, this.nightT > 0.4);
  }

  /// The eye button: first person for aiming and reading the world, or the view
  /// from behind your own skin.
  toggleView() {
    this.thirdPerson = !this.thirdPerson;
    this.hud.setView(this.thirdPerson);
    this.hud.showToast(
      this.thirdPerson ? 'Vue à la troisième personne.' : 'Vue à la première personne.'
    );
    sfxTap();
    haptic('tick');
  }

  /// The body that only exists in the third person view.
  updateSelfAvatar(dt) {
    const avatar = this.selfAvatar;
    if (!avatar) return;

    const show = this.thirdPerson && !this.dead && this.state === 'playing';
    avatar.group.visible = show;
    if (!show) return;

    avatar.group.position.set(this.pos.x, this.jumpY, this.pos.z);
    avatar.group.rotation.y = this.yaw + Math.PI;

    avatar.update(dt);

    const speed = Math.hypot(this.vel.x, this.vel.z);
    avatar.setWalk(Math.min(1, speed / WORLD.walkSpeed), dt);
  }

  applyCamera(dt) {
    const camera = this.camera;
    const speed = Math.hypot(this.vel.x, this.vel.z);
    this.bobT += dt * speed * 2.2;
    const bob = Math.sin(this.bobT) * 0.045 * Math.min(1, speed / WORLD.walkSpeed);

    if (this.thirdPerson) {
      // Behind and a little above the shoulder, looking where the head looks.
      const distance = 3.9;
      const cosPitch = Math.cos(this.pitch);
      const camX = this.pos.x + Math.sin(this.yaw) * distance * cosPitch;
      const camZ = this.pos.z + Math.cos(this.yaw) * distance * cosPitch;
      const camY = WORLD.eye + this.jumpY + 0.6 - Math.sin(this.pitch) * distance;

      camera.position.set(camX, Math.max(0.5, camY), camZ);
      camera.lookAt(this.pos.x, WORLD.eye + this.jumpY - 0.15, this.pos.z);
      return;
    }

    camera.position.set(this.pos.x, WORLD.eye + this.jumpY + bob, this.pos.z);
    camera.rotation.set(this.pitch, this.yaw, 0);
  }

  dispose() {
    this.input?.dispose();
    this.lobby?.dispose();
    this.hud?.dispose();
    this.input = null;
    this.lobby = null;
    this.hud = null;
  }
}
