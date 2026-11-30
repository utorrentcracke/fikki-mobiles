// Calls to the game's server for everything friends-related.
//
// Every call resolves, never throws: an unreachable server reads as a failed
// answer, so the interface can say so instead of breaking.

import { playerId, playerName, friendCode, rememberFriendCode } from './identity.js';

async function call(path, body) {
  try {
    const options = body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: playerId(), ...body }),
          cache: 'no-store',
        }
      : { method: 'GET', cache: 'no-store' };

    const response = await fetch(path, options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { ok: false, error: data.error || String(response.status) };
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: 'offline' };
  }
}

export class Friends {
  constructor() {
    this.code = friendCode();
    this.friends = [];
    this.requests = [];
    this.invite = null;
    this.online = false;
    this.name = playerName();
  }

  /// Refreshes the whole picture: code, friends, requests and invitations.
  async refresh(room = '') {
    await call('/api/me', { name: playerName(), level: 0, room });

    const result = await call(`/api/friends?id=${encodeURIComponent(playerId())}`);
    if (!result.ok) {
      this.online = false;
      return false;
    }

    const data = result.data || {};
    this.online = true;
    this.code = data.code || this.code;
    rememberFriendCode(this.code);
    this.name = data.name || this.name;
    this.friends = Array.isArray(data.friends) ? data.friends : [];
    this.requests = Array.isArray(data.requests) ? data.requests : [];
    this.invite = data.invite || null;
    return true;
  }

  async add(code) {
    return call('/api/friends/add', { code });
  }

  async answer(target, accept) {
    return call('/api/friends/answer', { target, accept });
  }

  async remove(target) {
    return call('/api/friends/remove', { target });
  }

  async invite(target, room) {
    return call('/api/invite', { target, room });
  }

  async setPrivate(room, isPrivate) {
    return call('/api/room/settings', { code: room, private: isPrivate });
  }

  async kick(room, target) {
    return call('/api/room/kick', { code: room, target });
  }
}
