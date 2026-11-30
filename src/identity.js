// Who this device is online: a stable player id and a nickname, kept so friends
// can find the same player from one session to the next.

const STORAGE_KEY = 'fy-mobile-player';

const NAMES = ['Renard', 'Blaireau', 'Hibou', 'Castor', 'Merle', 'Sanglier', 'Buse', 'Loutre', 'Chevreuil'];

function randomId() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function read() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved.id !== 'string' || !saved.id) return null;
    return { id: saved.id, name: typeof saved.name === 'string' ? saved.name : '', code: saved.code || '' };
  } catch (error) {
    return null;
  }
}

function write(player) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
  } catch (error) {
    // Without storage the player gets a new identity next time.
  }
}

const player = read() || {
  id: randomId(),
  name: `${NAMES[Math.floor(Math.random() * NAMES.length)]} ${10 + Math.floor(Math.random() * 89)}`,
  code: '',
};
write(player);

export function playerId() {
  return player.id;
}

export function playerName() {
  return player.name;
}

export function friendCode() {
  return player.code;
}

export function rememberFriendCode(code) {
  if (!code) return;
  player.code = String(code).toUpperCase().slice(0, 6);
  write(player);
}
