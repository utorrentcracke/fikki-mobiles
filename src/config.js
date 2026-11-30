// Every number the forest survival is tuned with, in one place.

export const WORLD = {
  // The clearing: the walkable area and the camp at its centre.
  radius: 46,
  eye: 1.7,
  walkSpeed: 4.4,
  playerRadius: 0.36,

  // The fire: five levels, each a bigger circle — and a faster burn.
  maxFireLevel: 5,
  safeRadii: [0, 6, 8, 10, 12.5, 15],
  burnMultipliers: [0, 1, 1.2, 1.45, 1.75, 2.1],
  burnSeconds: 70,
  woodFuel: 0.3,
  fireAimRadius: 1.15,

  // How close the player has to be to interact.
  fireReach: 3.4,
  pickupReach: 1.9,
  treeReach: 2.5,

  // A full day: it starts in the morning, dusk falls in the evening and the
  // night lasts until dawn. One in-game hour is cycleSeconds / 24.
  cycleSeconds: 180,
  startHour: 8,
  dawnStart: 5,
  dawnEnd: 6.5,
  duskStart: 19,
  duskEnd: 20.5,

  // Survival.
  maxHealth: 100,
  damagePerSecond: 3.4,
  healPerSecond: 5,

  // Hunger and food.
  startHunger: 65,
  hungerRate: 0.55,
  starveDamage: 4,
  cookSeconds: 4,

  // The lamp: a battery that runs down while it burns and refills in the bag.
  lampDrainSeconds: 110,
  lampRechargeSeconds: 45,

  // The pond, as an ellipse so it is not a perfect circle to walk around.
  pond: { x: 16, z: -14, rx: 8, rz: 6 },
};

/// The fire sits in the middle of the clearing.
export const FIRE = { x: 0, z: 0 };

/// Keeps a level inside the 0..5 range the fire understands.
export function fireLevelClamp(level) {
  return Math.max(0, Math.min(WORLD.maxFireLevel, Math.round(level)));
}

/// How far the light of the camp reaches at this level; 0 when it is out.
export function safeRadiusFor(level) {
  const radius = WORLD.safeRadii[fireLevelClamp(level)];
  return radius === undefined ? 0 : radius;
}

/// A taller fire eats its wood faster.
export function burnMultiplierFor(level) {
  const multiplier = WORLD.burnMultipliers[Math.max(1, fireLevelClamp(level))];
  return multiplier === undefined ? 1 : multiplier;
}

/// Seconds of fire still left, from the 0..1 reserve and the level.
export function fireSeconds(reserve, level = 1) {
  return (Math.max(0, reserve) * WORLD.burnSeconds) / burnMultiplierFor(level);
}


/// The in-game hour, 0..24, at a given moment of the survival.
export function hourAt(elapsed) {
  const hour = (WORLD.startHour + (elapsed / WORLD.cycleSeconds) * 24) % 24;
  return hour < 0 ? hour + 24 : hour;
}

/// How dark it is: 0 in full day, 1 in the middle of the night, with the dawn
/// and the dusk as ramps between the two.
export function nightAmountAt(hour) {
  if (hour < WORLD.dawnStart) return 1;
  if (hour < WORLD.dawnEnd) {
    return 1 - (hour - WORLD.dawnStart) / (WORLD.dawnEnd - WORLD.dawnStart);
  }
  if (hour < WORLD.duskStart) return 0;
  if (hour < WORLD.duskEnd) {
    return (hour - WORLD.duskStart) / (WORLD.duskEnd - WORLD.duskStart);
  }
  return 1;
}

/// "08:24" from an hour of the day.
export function clockText(hour) {
  const whole = Math.floor(hour) % 24;
  const minutes = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(whole).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
