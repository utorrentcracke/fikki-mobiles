// Room codes for playing with friends.
//
// A room is a short code: one player creates it, the others type it or open a
// shared link that carries it. The lobby keeps the code on the device, so the
// room is remembered between sessions. Nothing here talks to a server — the
// relay that would carry the players between phones is not part of this game
// yet.

const STORAGE_KEY = 'fy-mobile-party';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(length = 5) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

export function normalizeCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

/// A link that opens the game with the code already in place.
export function shareLink(code) {
  const url = new URL(window.location.href);
  url.hash = `code=${normalizeCode(code)}`;
  return url.toString();
}

export function codeFromLocation() {
  const match = window.location.hash.match(/code=([A-Za-z0-9]{4,10})/);
  return match ? normalizeCode(match[1]) : '';
}

export function loadPartyCode() {
  try {
    return normalizeCode(window.localStorage.getItem(STORAGE_KEY));
  } catch (error) {
    return '';
  }
}

export function savePartyCode(code) {
  try {
    window.localStorage.setItem(STORAGE_KEY, normalizeCode(code));
  } catch (error) {
    // Without storage the room only lasts for this session.
  }
}
