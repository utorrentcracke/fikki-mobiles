// Experience, levels, coins and what has been bought, kept across runs in
// local storage.
//
// A chest is worth a handful of points and a handful of coins the first time it
// is opened, a landed fish a couple more. Levels run from 0 to 100 and each one
// asks a little more than the last.

const STORAGE_KEY = 'fy-mobile-progress';

export const MAX_LEVEL = 100;
export const XP_CHEST_MIN = 5;
export const XP_FISH = 2;

/// What the monster detector costs, once and for good.
export const RADAR_PRICE = 159;

export class Progress {
  constructor() {
    this.level = 0;
    this.xp = 0;
    this.coins = 0;
    this.radar = false;
    this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (Number.isFinite(saved.level)) {
        this.level = Math.max(0, Math.min(MAX_LEVEL, Math.floor(saved.level)));
      }
      if (Number.isFinite(saved.xp)) this.xp = Math.max(0, saved.xp);
      if (Number.isFinite(saved.coins)) this.coins = Math.max(0, Math.floor(saved.coins));
      this.radar = Boolean(saved.radar);
    } catch (error) {
      // No profile yet, or storage refused: start fresh.
    }
  }

  save() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          level: this.level,
          xp: this.xp,
          coins: this.coins,
          radar: this.radar,
        })
      );
    } catch (error) {
      // A private window may refuse; the level still holds for this session.
    }
  }

  /// What the next level costs. Each one asks a little more.
  xpForLevel(level) {
    return 20 + level * 5;
  }

  needed() {
    if (this.level >= MAX_LEVEL) return 0;
    return this.xpForLevel(this.level);
  }

  /// Adds experience and returns how many levels were gained.
  addXp(amount) {
    if (this.level >= MAX_LEVEL) return 0;

    this.xp += Math.max(0, amount);
    let levels = 0;

    while (this.level < MAX_LEVEL && this.xp >= this.xpForLevel(this.level)) {
      this.xp -= this.xpForLevel(this.level);
      this.level += 1;
      levels += 1;
    }

    if (this.level >= MAX_LEVEL) this.xp = 0;

    this.save();
    return levels;
  }

  addCoins(amount) {
    const gain = Math.max(0, Math.floor(amount));
    if (gain <= 0) return this.coins;
    this.coins += gain;
    this.save();
    return this.coins;
  }

  hasRadar() {
    return Boolean(this.radar);
  }

  /// The detector is bought once and stays bought.
  buyRadar() {
    if (this.radar) return false;
    if (this.coins < RADAR_PRICE) return false;
    this.coins -= RADAR_PRICE;
    this.radar = true;
    this.save();
    return true;
  }
}
