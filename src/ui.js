// The game's interface: readouts, the joystick, the action button, the
// context prompt and the game-over card. All DOM, all styled in styles/main.css.

import { iconDataURI } from './icons.js';
import { WORLD } from './config.js';

/// The controls that need a thumb only appear where there is a touch screen.
export function isTouchDevice() {
  return window.matchMedia('(any-pointer: coarse)').matches;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconUrl(name, color = '#ffd2a8') {
  const uri = iconDataURI(name, color);
  return uri ? `url("${uri}")` : 'none';
}

export class GameHUD {
  constructor({ isTouch, onAction, onRestart }) {
    this.isTouch = isTouch;
    this.onAction = onAction;
    this.onRestart = onRestart;
    this.onStick = null;
    this.toastTimer = 0;
    this.lastWood = null;
    this.lastTimer = null;
    this.inventoryOpen = false;
    this.houseOpen = false;
    this.houseOnClose = null;
    this.inventoryBusy = 0;
    this.xpTimers = new Set();
    this.onOpenInventory = null;
    this.onJump = null;
    this.onRun = null;
    this.onQuality = null;
    this.onFrameRate = null;
    this.onQuit = null;
    this.onChatSend = null;

    const host = document.getElementById('hud');
    this.root = el('div', 'game-hud');
    host.replaceChildren(this.root);

    // --- top row: health, fire, wood ---------------------------------------
    const top = el('div', 'hud-top');

    const vitals = el('div', 'hud-vitals');

    const health = el('div', 'hud-health');
    health.appendChild(el('div', 'hud-icon icon-heart'));
    this.healthBar = el('div', 'bar');
    this.healthFill = el('div', 'bar-fill bar-health');
    this.healthBar.appendChild(this.healthFill);
    health.appendChild(this.healthBar);
    vitals.appendChild(health);

    const hunger = el('div', 'hud-hunger');
    hunger.appendChild(el('div', 'hud-icon icon-drumstick'));
    this.hungerBar = el('div', 'bar');
    this.hungerFill = el('div', 'bar-fill bar-hunger');
    this.hungerBar.appendChild(this.hungerFill);
    hunger.appendChild(this.hungerBar);
    vitals.appendChild(hunger);

    top.appendChild(vitals);

    const fire = el('div', 'hud-fire');
    this.fireLabel = el('div', 'hud-fire-label', 'FEU ÉTEINT');

    const firePips = el('div', 'hud-fire-pips');
    this.firePips = [];
    for (let i = 0; i < WORLD.maxFireLevel; i++) {
      const pip = el('span', 'fire-pip');
      firePips.appendChild(pip);
      this.firePips.push(pip);
    }

    const fireBar = el('div', 'bar bar-wide');
    this.fireFill = el('div', 'bar-fill bar-fire');
    fireBar.appendChild(this.fireFill);
    fire.appendChild(this.fireLabel);
    fire.appendChild(firePips);
    fire.appendChild(fireBar);
    top.appendChild(fire);

    const wood = el('div', 'hud-chip');
    wood.appendChild(el('span', 'hud-icon icon-trees'));
    this.woodValue = el('span', 'chip-value', '0');
    wood.appendChild(this.woodValue);
    this.woodChip = wood;
    top.appendChild(wood);

    this.root.appendChild(top);

    this.timer = el('div', 'hud-timer', '0:00');
    this.root.appendChild(this.timer);

    // Level and its progress bar, under the vitals.
    this.levelBadge = el('div', 'hud-level');
    this.levelText = el('span', 'hud-level-text', 'NIV. 0');
    this.levelBadge.appendChild(this.levelText);
    const levelBar = el('div', 'level-bar');
    this.levelFill = el('div', 'level-fill');
    levelBar.appendChild(this.levelFill);
    this.levelBadge.appendChild(levelBar);
    this.root.appendChild(this.levelBadge);

    this.buildBagButton();
    this.buildLampButton();
    this.buildRadar();
    this.buildAlert();
    this.buildStocks();
    this.buildPlaceButton();
    this.buildViewButton();
    this.buildPartyTools();

    this.root.appendChild(el('div', 'hud-crosshair'));

    // --- context prompt ----------------------------------------------------
    this.prompt = el('div', 'hud-prompt');
    this.promptIcon = el('span', 'prompt-icon');
    this.promptText = el('span', 'prompt-text', '');
    this.prompt.appendChild(this.promptIcon);
    this.prompt.appendChild(this.promptText);
    this.prompt.style.display = 'none';
    this.root.appendChild(this.prompt);

    this.vignette = el('div', 'hud-vignette');
    this.root.appendChild(this.vignette);

    this.toast = el('div', 'hud-toast', '');
    this.root.appendChild(this.toast);

    // --- controls ----------------------------------------------------------
    if (isTouch) {
      this.buildStick();
      this.buildActionButton();
      this.buildMoveButtons();
    } else {
      this.keyHint = el(
        'div',
        'hud-keyhint',
        'ZQSD / WASD · Maj courir · Espace sauter · E agir · F poser · V vue · L lampe · I sac · R recommencer'
      );
      this.root.appendChild(this.keyHint);
    }

    this.buildInventory();
    this.buildLoot();
    this.buildHouse();
    this.buildCraft();
    this.buildChat();
    this.buildGameOver();
  }

  buildStick() {
    this.stickZone = el('div', 'joy-zone');
    this.stickBase = el('div', 'joy-base');
    this.stickKnob = el('div', 'joy-knob');
    this.stickBase.appendChild(this.stickKnob);
    this.stickZone.appendChild(this.stickBase);
    this.root.appendChild(this.stickZone);

    this.stickId = null;
    this.stickOrigin = { x: 0, y: 0 };
    this.stickRadius = 54;

    this.stickZone.addEventListener('pointerdown', (event) => {
      if (this.stickId !== null) return;
      this.stickId = event.pointerId;
      try {
        this.stickZone.setPointerCapture(event.pointerId);
      } catch (error) {
        // Fine without capture; the thumb rarely leaves the zone.
      }
      const rect = this.stickZone.getBoundingClientRect();
      this.stickOrigin.x = event.clientX - rect.left;
      this.stickOrigin.y = event.clientY - rect.top;
      this.placeStick(this.stickOrigin.x, this.stickOrigin.y);
      this.moveKnob(0, 0);
      event.preventDefault();
    });

    this.stickZone.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.stickId) return;
      const rect = this.stickZone.getBoundingClientRect();
      const dx = event.clientX - rect.left - this.stickOrigin.x;
      const dy = event.clientY - rect.top - this.stickOrigin.y;
      const length = Math.hypot(dx, dy) || 1;
      const clamped = Math.min(length, this.stickRadius);
      const nx = (dx / length) * (clamped / this.stickRadius);
      const ny = (dy / length) * (clamped / this.stickRadius);
      this.moveKnob(nx * this.stickRadius, ny * this.stickRadius);
      // Screen up is forward, so the y of the joystick is flipped.
      this.onStick?.(nx, -ny);
      event.preventDefault();
    });

    const release = (event) => {
      if (event.pointerId !== this.stickId) return;
      this.stickId = null;
      this.moveKnob(0, 0);
      this.onStick?.(0, 0);
      this.idleStick();
    };
    this.stickZone.addEventListener('pointerup', release);
    this.stickZone.addEventListener('pointercancel', release);

    this.idleStick();
  }

  idleStick() {
    if (!this.stickZone) return;
    const rect = this.stickZone.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.placeStick(
      Math.min(104, rect.width * 0.42),
      Math.max(96, rect.height - Math.min(104, rect.height * 0.34))
    );
  }

  placeStick(x, y) {
    this.stickBase.style.left = `${x}px`;
    this.stickBase.style.top = `${y}px`;
  }

  moveKnob(x, y) {
    this.stickKnob.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
  }

  buildActionButton() {
    this.actionButton = el('button', 'hud-action');
    this.actionButton.type = 'button';
    this.actionButton.setAttribute('aria-label', 'Agir');
    this.actionButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.onAction?.();
    });
    this.root.appendChild(this.actionButton);
  }

  buildMoveButtons() {
    this.jumpButton = el('button', 'hud-jump');
    this.jumpButton.type = 'button';
    this.jumpButton.setAttribute('aria-label', 'Sauter');
    this.jumpButton.style.backgroundImage = iconUrl('arrow-up');
    this.jumpButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.onJump?.();
    });
    this.root.appendChild(this.jumpButton);

    this.runButton = el('button', 'hud-run');
    this.runButton.type = 'button';
    this.runButton.setAttribute('aria-label', 'Courir');
    this.runButton.style.backgroundImage = iconUrl('footprints');

    this.runButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      try {
        this.runButton.setPointerCapture(event.pointerId);
      } catch (error) {
        // Without capture a thumb sliding off only stops the run early.
      }
      this.runButton.classList.add('active');
      this.onRun?.(true);
    });

    const release = () => {
      this.runButton.classList.remove('active');
      this.onRun?.(false);
    };
    for (const type of ['pointerup', 'pointercancel']) {
      this.runButton.addEventListener(type, release);
    }

    this.root.appendChild(this.runButton);
  }

  buildGameOver() {
    this.gameOver = el('div', 'hud-gameover');
    const card = el('div', 'gameover-card');
    this.gameOverTitle = el('h2', 'gameover-title', 'La nuit vous a emporté');
    this.gameOverStats = el('p', 'gameover-stats', '');
    const button = el('button', 'gameover-button', 'Recommencer');
    button.type = 'button';
    button.addEventListener('click', () => this.onRestart?.());
    card.appendChild(this.gameOverTitle);
    card.appendChild(this.gameOverStats);
    card.appendChild(button);
    this.gameOver.appendChild(card);
    this.gameOver.style.display = 'none';
    this.root.appendChild(this.gameOver);
  }

  setWood(count) {
    if (count === this.lastWood) return;
    this.lastWood = count;
    this.woodValue.textContent = String(count);
    this.woodChip.classList.toggle('empty', count === 0);
  }

  setHealth(health) {
    const value = Math.max(0, Math.min(100, health));
    this.healthFill.style.width = `${value}%`;
  }

  setHunger(hunger) {
    const value = Math.max(0, Math.min(100, hunger));
    this.hungerFill.style.width = `${value}%`;
    this.hungerFill.classList.toggle('empty', value <= 0.5);
  }

  setFire(lit, reserve, secondsLeft, level = 0) {
    const percent = Math.max(0, Math.min(1, reserve)) * 100;
    this.fireFill.style.width = `${percent}%`;
    this.fireFill.classList.toggle('low', lit && reserve < 0.26);
    this.fireLabel.classList.toggle('out', !lit);
    this.fireLabel.textContent = lit
      ? `NIV. ${level}/${WORLD.maxFireLevel} · ${Math.max(0, Math.round(secondsLeft))} s`
      : 'FEU ÉTEINT';

    for (let i = 0; i < this.firePips.length; i++) {
      this.firePips[i].classList.toggle('on', lit && i < level);
    }
  }

  setTimer(text, isNight) {
    if (text === this.lastTimer) return;
    this.lastTimer = text;
    this.timer.textContent = text;
    this.timer.classList.toggle('night', isNight);
  }

  /// `x` and `y` are screen pixels of the thing to act on; passing no text
  /// hides the prompt and dims the action button.
  setPrompt(text, icon, x, y, keyHint, urgent = false) {
    if (!text) {
      this.prompt.style.display = 'none';
      this.prompt.classList.remove('urgent');
      if (this.actionButton) {
        this.actionButton.classList.remove('has-target');
        this.actionButton.style.backgroundImage = 'none';
      }
      return;
    }

    this.prompt.style.display = 'flex';
    this.prompt.classList.toggle('urgent', urgent);
    this.prompt.style.left = `${x}px`;
    this.prompt.style.top = `${y}px`;
    this.promptIcon.style.backgroundImage = iconUrl(icon);
    this.promptText.textContent = keyHint ? `${text} · ${keyHint}` : text;

    if (this.actionButton) {
      this.actionButton.classList.add('has-target');
      this.actionButton.style.backgroundImage = iconUrl(icon);
    }
  }

  showToast(text) {
    this.toast.textContent = text;
    this.toast.classList.add('show');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('show');
      this.toastTimer = 0;
    }, 3200);
  }

  setVignette(amount) {
    this.vignette.style.opacity = String(Math.max(0, Math.min(0.85, amount)));
  }

  showGameOver(title, stats) {
    this.gameOverTitle.textContent = title;
    this.gameOverStats.textContent = stats;
    this.gameOver.style.display = 'flex';
    this.setPrompt(null);
  }

  hideGameOver() {
    this.gameOver.style.display = 'none';
  }

  /// The level badge and the bar toward the next one.
  setLevel(level, xp, needed) {
    this.levelText.textContent = `NIV. ${level}`;
    const percent = needed > 0 ? Math.min(100, (xp / needed) * 100) : 100;
    this.levelFill.style.width = `${percent}%`;
  }

  /// The points earned, floating up from whatever earned them.
  showXp(x, y, amount) {
    const pop = el('div', 'xp-pop', `+${amount} XP`);
    pop.style.left = `${x}px`;
    pop.style.top = `${y}px`;
    this.root.appendChild(pop);

    const id = window.setTimeout(() => {
      pop.remove();
      this.xpTimers.delete(id);
    }, 1400);
    this.xpTimers.add(id);
  }

  /// The lobby hides the whole in-game layer while it is up.
  setVisible(visible) {
    if (this.root) this.root.style.display = visible ? '' : 'none';
  }

  layout() {
    if (this.stickId === null) this.idleStick();
  }

  buildBagButton() {
    this.bagButton = el('button', 'hud-bag');
    this.bagButton.type = 'button';
    this.bagButton.setAttribute('aria-label', 'Inventaire');
    this.bagButton.style.backgroundImage = iconUrl('backpack');
    this.bagButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.toggleInventory();
    });
    this.root.appendChild(this.bagButton);
  }

  /// The lamp: a button with its battery running along the bottom edge.
  buildLampButton() {
    this.onLamp = null;
    this.lampOn = false;

    this.lampButton = el('button', 'hud-lamp');
    this.lampButton.type = 'button';
    this.lampButton.setAttribute('aria-label', 'Lampe');
    this.lampButton.style.backgroundImage = iconUrl('lamp');

    this.lampBar = el('span', 'lamp-bar');
    this.lampFill = el('span', 'lamp-fill');
    this.lampBar.appendChild(this.lampFill);
    this.lampButton.appendChild(this.lampBar);

    this.lampButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.onLamp?.();
    });

    this.lampButton.style.display = 'none';
    this.root.appendChild(this.lampButton);
  }

  /// No lamp in the bag, no button on the screen.
  setLampAvailable(available) {
    if (!this.lampButton) return;
    this.lampButton.style.display = available ? 'flex' : 'none';
  }

  setLamp(on, battery) {
    this.lampOn = Boolean(on);
    if (this.lampButton) this.lampButton.classList.toggle('on', this.lampOn);
    if (this.lampFill) {
      const percent = Math.max(0, Math.min(1, battery)) * 100;
      this.lampFill.style.width = `${percent}%`;
    }
  }

  /// A small dial with a red dot: where the thing in the woods is, and how far.
  buildRadar() {
    this.radar = el('div', 'hud-radar');
    this.radarRing = el('span', 'radar-ring');
    this.radarDot = el('span', 'radar-dot');
    this.radar.appendChild(this.radarRing);
    this.radar.appendChild(this.radarDot);
    this.radar.style.display = 'none';
    this.root.appendChild(this.radar);
  }

  /// `angle` is 0 straight ahead, positive to the right; null hides the dial.
  setRadar(angle, distance = 0) {
    if (!this.radar) return;

    if (angle === null || angle === undefined) {
      this.radar.style.display = 'none';
      return;
    }

    this.radar.style.display = 'block';
    const radius = Math.min(1, distance / 44) * 32;
    const x = 36 + Math.sin(angle) * radius;
    const y = 36 - Math.cos(angle) * radius;
    this.radarDot.style.left = `${x}px`;
    this.radarDot.style.top = `${y}px`;
    this.radarDot.style.opacity = distance > 36 ? '0.4' : '1';
  }

  /// A red line across the top of the screen, for what cannot wait.
  buildAlert() {
    this.alert = el('div', 'hud-alert');
    this.alert.textContent = '';
    this.alert.style.display = 'none';
    this.root.appendChild(this.alert);
  }

  setAlert(text) {
    if (!this.alert) return;
    if (!text) {
      this.alert.textContent = '';
      this.alert.style.display = 'none';
      return;
    }
    this.alert.textContent = text;
    this.alert.style.display = 'block';
  }

  /// Five stocks, always on screen: what is in the bag, and how much of it.
  buildStocks() {
    this.stockSlots = [];
    this.stocks = el('div', 'hud-stocks');

    for (let i = 0; i < 5; i++) {
      const slot = el('div', 'stock-slot');
      const icon = el('span', 'stock-icon');
      const count = el('span', 'stock-count', '0');
      slot.appendChild(icon);
      slot.appendChild(count);
      this.stocks.appendChild(slot);
      this.stockSlots.push({ slot, icon, count });
    }

    this.root.appendChild(this.stocks);
  }

  /// `items` is five { icon, label, count }, painted in place.
  setStocks(items) {
    if (!this.stockSlots) return;

    for (let i = 0; i < this.stockSlots.length; i++) {
      const cell = this.stockSlots[i];
      const item = items[i];
      if (!item) {
        cell.slot.style.display = 'none';
        continue;
      }

      cell.slot.style.display = 'flex';
      cell.slot.classList.toggle('empty', item.count <= 0);
      cell.slot.setAttribute('aria-label', `${item.label} : ${item.count}`);
      if (cell.icon.style.backgroundImage !== iconUrl(item.icon)) {
        cell.icon.style.backgroundImage = iconUrl(item.icon);
      }
      cell.count.textContent = `×${item.count}`;
    }
  }

  /// The button that puts down whatever the workbench has built.
  buildPlaceButton() {
    this.onPlace = null;

    this.placeButton = el('button', 'hud-place');
    this.placeButton.type = 'button';
    this.placeButton.setAttribute('aria-label', 'Poser');
    this.placeButton.style.backgroundImage = iconUrl('brick-wall');

    this.placeCount = el('span', 'place-count', '0');
    this.placeButton.appendChild(this.placeCount);

    this.placeButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.onPlace?.();
    });

    this.placeButton.style.display = 'none';
    this.root.appendChild(this.placeButton);
  }

  /// How many walls and traps are waiting in the bag; 0 hides the button.
  setPlace(count, icon = 'brick-wall') {
    if (!this.placeButton) return;
    this.placeButton.style.display = count > 0 ? 'flex' : 'none';
    if (this.placeCount) this.placeCount.textContent = String(count);
    if (this.placeButton.dataset.icon !== icon) {
      this.placeButton.dataset.icon = icon;
      this.placeButton.style.backgroundImage = iconUrl(icon);
    }
  }

  /// The eye: first person, or the view from behind your own character.
  buildViewButton() {
    this.onView = null;
    this.thirdPerson = false;

    this.viewButton = el('button', 'hud-view');
    this.viewButton.type = 'button';
    this.viewButton.setAttribute('aria-label', 'Changer de vue');
    this.viewButton.style.backgroundImage = iconUrl('eye');
    this.viewButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.onView?.();
    });

    this.root.appendChild(this.viewButton);
  }

  setView(third) {
    this.thirdPerson = Boolean(third);
    if (this.viewButton) this.viewButton.classList.toggle('third', this.thirdPerson);
  }

  /// The workbench: what it can make, and what the player has to make it with.
  buildCraft() {
    this.craftOpen = false;

    this.craft = el('div', 'hud-craft');
    const card = el('div', 'craft-card');

    const head = el('div', 'craft-head');
    head.appendChild(el('h2', 'craft-title', 'Établi'));
    const close = el('button', 'loot-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fermer');
    close.style.backgroundImage = iconUrl('x');
    close.addEventListener('click', () => this.hideCraft());
    head.appendChild(close);
    card.appendChild(head);

    this.craftStocks = el('p', 'craft-stocks', '');
    card.appendChild(this.craftStocks);

    this.craftList = el('ul', 'craft-list');
    card.appendChild(this.craftList);

    this.craft.appendChild(card);
    this.craft.style.display = 'none';
    this.craft.addEventListener('pointerdown', (event) => {
      if (event.target === this.craft) this.hideCraft();
    });
    this.root.appendChild(this.craft);
  }

  showCraft({ stocks = '', recipes = [] } = {}) {
    if (!this.craft) return;

    this.craftStocks.textContent = stocks;
    this.craftList.replaceChildren();

    for (const recipe of recipes) {
      const row = el('li', 'craft-row');

      const icon = el('span', 'craft-icon');
      icon.style.backgroundImage = iconUrl(recipe.icon);
      row.appendChild(icon);

      const info = el('div', 'craft-info');
      info.appendChild(el('span', 'craft-name', recipe.label));
      info.appendChild(el('span', 'craft-note', recipe.note));
      info.appendChild(el('span', 'craft-cost', recipe.cost));
      row.appendChild(info);

      const button = el('button', 'craft-make', 'Fabriquer');
      button.type = 'button';
      button.disabled = !recipe.canCraft;
      button.addEventListener('click', () => recipe.run());
      row.appendChild(button);

      this.craftList.appendChild(row);
    }

    this.craftOpen = true;
    this.craft.style.display = 'flex';
  }

  hideCraft() {
    this.craftOpen = false;
    if (this.craft) this.craft.style.display = 'none';
  }

  buildInventory() {
    this.inventory = el('div', 'hud-inventory');
    const card = el('div', 'inventory-card');

    const head = el('div', 'inventory-head');
    this.inventoryTitle = el('h2', 'inventory-title', 'Inventaire');

    const close = el('button', 'inventory-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fermer');
    close.style.backgroundImage = iconUrl('x');
    close.addEventListener('click', () => this.setInventoryOpen(false));
    head.appendChild(this.inventoryTitle);
    head.appendChild(close);
    card.appendChild(head);

    const tabs = el('div', 'inventory-tabs');
    this.tabItems = el('button', 'inventory-tab active', 'Objets');
    this.tabItems.type = 'button';
    this.tabItems.addEventListener('click', () => this.setInventoryView('items'));
    this.tabSettings = el('button', 'inventory-tab', 'Réglages');
    this.tabSettings.type = 'button';
    this.tabSettings.addEventListener('click', () => this.setInventoryView('settings'));
    tabs.appendChild(this.tabItems);
    tabs.appendChild(this.tabSettings);
    card.appendChild(tabs);

    // --- what the player carries -------------------------------------------
    this.itemsView = el('div', 'inventory-view');
    this.inventoryList = el('ul', 'inventory-list');
    this.itemsView.appendChild(this.inventoryList);

    this.inventoryEmpty = el(
      'p',
      'inventory-empty',
      "Rien pour le moment. Prenez du poisson au bord de l'étang."
    );
    this.itemsView.appendChild(this.inventoryEmpty);
    this.itemsView.appendChild(el('p', 'inventory-hint', 'Touchez à côté pour fermer · touche I'));
    card.appendChild(this.itemsView);

    // --- settings ----------------------------------------------------------
    card.appendChild(this.buildSettingsView());

    this.inventory.appendChild(card);
    this.inventory.style.display = 'none';
    // A tap on the dark backdrop closes it.
    this.inventory.addEventListener('pointerdown', (event) => {
      if (event.target === this.inventory) this.setInventoryOpen(false);
    });
    this.root.appendChild(this.inventory);
    this.inventoryView = 'items';
  }

  buildSettingsView() {
    const view = el('div', 'inventory-view');
    view.style.display = 'none';
    this.settingsView = view;

    view.appendChild(el('p', 'settings-label', 'Qualité'));

    const qualityRow = el('div', 'settings-row');
    this.qualityButtons = [];
    for (const [value, label] of [
      ['bas', 'Basse'],
      ['moyen', 'Moyenne'],
      ['haut', 'Haute'],
    ]) {
      const button = el('button', 'settings-choice', label);
      button.type = 'button';
      button.dataset.value = value;
      button.addEventListener('click', () => this.onQuality?.(value));
      qualityRow.appendChild(button);
      this.qualityButtons.push(button);
    }
    view.appendChild(qualityRow);

    view.appendChild(el('p', 'settings-label', 'Fréquence'));

    const fpsRow = el('div', 'settings-row');
    this.fpsButtons = [];
    for (const [value, label] of [
      [30, '30'],
      [60, '60'],
      [0, 'Max'],
    ]) {
      const button = el('button', 'settings-choice', label);
      button.type = 'button';
      button.dataset.value = String(value);
      button.addEventListener('click', () => this.onFrameRate?.(value));
      fpsRow.appendChild(button);
      this.fpsButtons.push(button);
    }
    view.appendChild(fpsRow);

    const quit = el('button', 'settings-quit', 'Quitter la partie');
    quit.type = 'button';
    quit.addEventListener('click', () => this.onQuit?.());
    view.appendChild(quit);

    return view;
  }

  setInventoryView(view) {
    if (!this.inventory) return;
    this.inventoryView = view;

    const items = view !== 'settings';
    this.itemsView.style.display = items ? '' : 'none';
    this.settingsView.style.display = items ? 'none' : '';
    this.tabItems.classList.toggle('active', items);
    this.tabSettings.classList.toggle('active', !items);
    this.inventoryTitle.textContent = items ? 'Inventaire' : 'Réglages';
  }

  /// Paints the current quality and frame rate in the menu.
  setSettings(quality, maxFps) {
    for (const button of this.qualityButtons || []) {
      button.classList.toggle('active', button.dataset.value === quality);
    }
    for (const button of this.fpsButtons || []) {
      button.classList.toggle('active', Number(button.dataset.value) === maxFps);
    }
  }

  /// `items` is a list of { icon, label, note, count, actions }; empty stacks
  /// are hidden. An action is { label, disabled, run } — Manger, Cuire.
  setInventory(items) {
    if (!this.inventoryList) return;
    this.inventoryList.replaceChildren();

    let shown = 0;
    for (const item of items) {
      if (!item || item.count <= 0) continue;
      shown += 1;

      const row = el('li', 'inventory-row');

      const main = el('div', 'inventory-main');
      const icon = el('span', 'inventory-icon');
      icon.style.backgroundImage = iconUrl(item.icon);
      main.appendChild(icon);
      main.appendChild(el('span', 'inventory-label', item.label));
      if (item.note) main.appendChild(el('span', 'inventory-note', item.note));
      main.appendChild(el('span', 'inventory-count', `×${item.count}`));
      row.appendChild(main);

      if (item.actions && item.actions.length) {
        const buttons = el('div', 'inventory-buttons');
        for (const action of item.actions) {
          const button = el('button', 'inventory-action', action.label);
          button.type = 'button';
          if (action.disabled) button.disabled = true;
          button.addEventListener('click', () => {
            if (this.inventoryBusy) return;
            // A short bite first, then the inventory itself updates.
            row.classList.add('eating');
            this.inventoryBusy = window.setTimeout(() => {
              this.inventoryBusy = 0;
              action.run();
            }, 220);
          });
          buttons.appendChild(button);
        }
        row.appendChild(buttons);
      }

      this.inventoryList.appendChild(row);
    }

    this.inventoryEmpty.style.display = shown > 0 ? 'none' : 'block';
  }

  setInventoryOpen(open) {
    if (open) {
      this.setInventoryView('items');
      this.onOpenInventory?.();
    }
    this.inventoryOpen = open;
    if (this.inventory) this.inventory.style.display = open ? 'flex' : 'none';
  }

  toggleInventory() {
    this.setInventoryOpen(!this.inventoryOpen);
  }

  buildLoot() {
    this.lootOpen = false;
    this.lootOnTakeAll = null;
    this.lootOnClose = null;

    this.loot = el('div', 'hud-loot');
    const card = el('div', 'loot-card');

    const head = el('div', 'loot-head');
    this.lootTitle = el('h2', 'loot-title', 'Coffre');

    const close = el('button', 'loot-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fermer');
    close.style.backgroundImage = iconUrl('x');
    close.addEventListener('click', () => {
      this.hideLoot();
      this.lootOnClose?.();
    });

    head.appendChild(this.lootTitle);
    head.appendChild(close);
    card.appendChild(head);

    this.lootList = el('ul', 'loot-list');
    card.appendChild(this.lootList);

    this.lootEmpty = el('p', 'loot-empty', 'Ce coffre est vide.');
    card.appendChild(this.lootEmpty);

    this.lootTakeAll = el('button', 'loot-take-all', 'Tout prendre');
    this.lootTakeAll.type = 'button';
    this.lootTakeAll.addEventListener('click', () => this.lootOnTakeAll?.());
    card.appendChild(this.lootTakeAll);

    this.loot.appendChild(card);
    this.loot.style.display = 'none';
    this.loot.addEventListener('pointerdown', (event) => {
      if (event.target !== this.loot) return;
      this.hideLoot();
      this.lootOnClose?.();
    });

    this.root.appendChild(this.loot);
  }

  /// The panel a chest opens. `entries` are { icon, label, note, count, run }.
  showLoot(title, entries, handlers = {}) {
    if (!this.loot) return;

    this.lootTitle.textContent = title;
    this.lootOnTakeAll = handlers.onTakeAll ?? null;
    this.lootOnClose = handlers.onClose ?? null;

    this.lootList.replaceChildren();
    let shown = 0;

    for (const entry of entries) {
      if (!entry) continue;
      shown += 1;

      const row = el('li', 'loot-row');
      const icon = el('span', 'loot-icon');
      icon.style.backgroundImage = iconUrl(entry.icon);
      row.appendChild(icon);
      row.appendChild(el('span', 'loot-label', entry.label));
      if (entry.note) row.appendChild(el('span', 'loot-note', entry.note));
      if (entry.count > 1) row.appendChild(el('span', 'loot-count', `×${entry.count}`));

      const take = el('button', 'loot-take', 'Prendre');
      take.type = 'button';
      take.addEventListener('click', () => entry.run());
      row.appendChild(take);

      this.lootList.appendChild(row);
    }

    this.lootEmpty.style.display = shown > 0 ? 'none' : 'block';
    this.lootTakeAll.style.display = shown > 0 ? 'block' : 'none';

    this.lootOpen = true;
    this.loot.style.display = 'flex';
  }

  hideLoot() {
    this.lootOpen = false;
    if (this.loot) this.loot.style.display = 'none';
  }

  buildHouse() {
    this.house = el('div', 'hud-loot');
    const card = el('div', 'loot-card');

    const head = el('div', 'loot-head');
    head.appendChild(el('h2', 'loot-title', 'La maison'));

    const close = el('button', 'loot-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fermer');
    close.style.backgroundImage = iconUrl('x');
    close.addEventListener('click', () => {
      this.hideHouse();
      this.houseOnClose?.();
    });
    head.appendChild(close);
    card.appendChild(head);

    card.appendChild(el('p', 'house-label', 'Dans la maison'));
    this.houseStored = el('ul', 'loot-list house-list');
    card.appendChild(this.houseStored);
    this.houseEmpty = el('p', 'loot-empty', "La maison est vide pour l'instant.");
    card.appendChild(this.houseEmpty);

    card.appendChild(el('p', 'house-label', 'Dans votre sac'));
    this.houseCarried = el('ul', 'loot-list house-list');
    card.appendChild(this.houseCarried);
    this.houseBagEmpty = el('p', 'loot-empty', 'Votre sac est vide.');
    card.appendChild(this.houseBagEmpty);

    this.house.appendChild(card);
    this.house.style.display = 'none';
    this.house.addEventListener('pointerdown', (event) => {
      if (event.target !== this.house) return;
      this.hideHouse();
      this.houseOnClose?.();
    });

    this.root.appendChild(this.house);
  }

  houseRow(entry, label, run) {
    const row = el('li', 'loot-row');
    const icon = el('span', 'loot-icon');
    icon.style.backgroundImage = iconUrl(entry.icon);
    row.appendChild(icon);
    row.appendChild(el('span', 'loot-label', entry.label));
    row.appendChild(el('span', 'loot-count', `×${entry.count}`));

    const button = el('button', 'loot-take', label);
    button.type = 'button';
    button.addEventListener('click', () => run());
    row.appendChild(button);
    return row;
  }

  /// The cabin's storage: what it holds, and what the player is carrying.
  showHouse({ stored = [], carried = [], onTake, onStore, onClose } = {}) {
    if (!this.house) return;

    this.houseOnClose = onClose ?? null;
    this.houseStored.replaceChildren();
    this.houseCarried.replaceChildren();

    let storedCount = 0;
    for (const entry of stored) {
      if (!entry || entry.count <= 0) continue;
      storedCount += 1;
      this.houseStored.appendChild(this.houseRow(entry, 'Prendre', () => onTake?.(entry.key)));
    }
    this.houseEmpty.style.display = storedCount > 0 ? 'none' : 'block';

    let carriedCount = 0;
    for (const entry of carried) {
      if (!entry || entry.count <= 0) continue;
      carriedCount += 1;
      this.houseCarried.appendChild(this.houseRow(entry, 'Déposer', () => onStore?.(entry.key)));
    }
    this.houseBagEmpty.style.display = carriedCount > 0 ? 'none' : 'block';

    this.houseOpen = true;
    this.house.style.display = 'flex';
  }

  hideHouse() {
    this.houseOpen = false;
    if (this.house) this.house.style.display = 'none';
  }

  /// The room's chat button: only useful in a room.
  buildPartyTools() {
    this.partyEnabled = false;

    this.chatButton = el('button', 'hud-chat-toggle');
    this.chatButton.type = 'button';
    this.chatButton.setAttribute('aria-label', 'Chat du salon');
    this.chatButton.style.backgroundImage = iconUrl('message-circle');
    this.chatButton.style.display = 'none';
    this.chatButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.toggleChat();
    });
    this.root.appendChild(this.chatButton);
  }

  buildChat() {
    this.chatOpen = false;
    this.chatMessages = [];

    this.chat = el('div', 'hud-chat');
    const card = el('div', 'chat-card');

    const head = el('div', 'chat-head');
    head.appendChild(el('h2', 'chat-title', 'Chat du salon'));
    const close = el('button', 'loot-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fermer');
    close.style.backgroundImage = iconUrl('x');
    close.addEventListener('click', () => this.hideChat());
    head.appendChild(close);
    card.appendChild(head);

    this.chatList = el('ul', 'chat-list');
    card.appendChild(this.chatList);

    this.chatEmpty = el('p', 'loot-empty', 'Aucun message pour le moment.');
    card.appendChild(this.chatEmpty);

    const row = el('div', 'chat-row');
    this.chatInput = el('input', 'chat-input');
    this.chatInput.type = 'text';
    this.chatInput.maxLength = 200;
    this.chatInput.placeholder = 'Votre message';
    row.appendChild(this.chatInput);

    const send = el('button', 'chat-send', 'Envoyer');
    send.type = 'button';
    row.appendChild(send);

    const submit = () => {
      const text = this.chatInput.value.trim();
      if (!text) return;
      this.onChatSend?.(text);
      this.chatInput.value = '';
    };
    send.addEventListener('click', submit);
    this.chatInput.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      submit();
    });

    card.appendChild(row);
    this.chat.appendChild(card);
    this.chat.style.display = 'none';
    this.chat.addEventListener('pointerdown', (event) => {
      if (event.target === this.chat) this.hideChat();
    });

    this.root.appendChild(this.chat);
  }

  setPartyTools(enabled) {
    this.partyEnabled = Boolean(enabled);
    if (this.chatButton) this.chatButton.style.display = enabled ? '' : 'none';
    if (!enabled) this.hideChat();
  }

  showChat() {
    if (!this.partyEnabled) return;
    this.chatOpen = true;
    if (this.chat) this.chat.style.display = 'flex';
  }

  hideChat() {
    this.chatOpen = false;
    if (this.chat) this.chat.style.display = 'none';
  }

  toggleChat() {
    if (this.chatOpen) this.hideChat();
    else this.showChat();
  }

  setChatMessages(messages) {
    this.chatMessages = Array.isArray(messages) ? messages : [];
    if (!this.chatList) return;

    this.chatList.replaceChildren();
    for (const message of this.chatMessages) {
      const row = el('li', 'chat-message');
      row.appendChild(el('span', 'chat-author', message.name || 'Joueur'));
      row.appendChild(el('span', 'chat-text', message.text || ''));
      this.chatList.appendChild(row);
    }

    if (this.chatEmpty) {
      this.chatEmpty.style.display = this.chatMessages.length ? 'none' : 'block';
    }
    this.chatList.scrollTop = this.chatList.scrollHeight;
  }

  dispose() {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = 0;
    if (this.inventoryBusy) clearTimeout(this.inventoryBusy);
    this.inventoryBusy = 0;
    for (const id of this.xpTimers) clearTimeout(id);
    this.xpTimers.clear();
    const host = document.getElementById('hud');
    if (host) host.replaceChildren();
  }
}
