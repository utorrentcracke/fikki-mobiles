// The link between this device and a room on the game's server.
//
// Every few tenths of a second the client posts where the player is and reads
// back everyone else in the room, who owns it and whether it is private.
// Nothing here throws: if the server is not there, the game plays alone.

import { playerId, playerName } from './identity.js';

export class PartyNet {
  constructor() {
    this.id = playerId();
    this.room = '';
    this.players = [];
    this.owner = '';
    this.private = false;
    this.online = false;
    this.failed = false;
    this.kicked = false;
    this.cooldown = 0;
    this.pending = false;
  }

  setRoom(code) {
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (clean === this.room) return;

    this.room = clean;
    this.players = [];
    this.owner = '';
    this.private = false;
    this.online = false;
    this.failed = false;
    this.kicked = false;
    this.cooldown = 0;
  }

  leave() {
    this.setRoom('');
  }

  isOwner() {
    return Boolean(this.room) && this.owner === this.id;
  }

  /// Sends our state and collects the others, a few times a second.
  update(dt, state) {
    if (!this.room) return;

    this.cooldown -= dt;
    if (this.pending || this.cooldown > 0) return;
    this.cooldown = 0.3;

    const body = JSON.stringify({ id: this.id, name: playerName(), ...state });
    this.pending = true;

    fetch(`/api/room?code=${encodeURIComponent(this.room)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      cache: 'no-store',
    })
      .then((response) =>
        response
          .json()
          .catch(() => ({}))
          .then((data) => ({ ok: response.ok, status: response.status, data }))
      )
      .then(({ ok, status, data }) => {
        if (!ok) {
          this.online = false;
          this.failed = true;
          this.players = [];

          if (status === 403 && data && data.error === 'banned') {
            this.kicked = true;
            this.room = '';
          }
          return;
        }

        const players = data && Array.isArray(data.players) ? data.players : [];
        this.online = true;
        this.failed = false;
        this.owner = data.owner || '';
        this.private = Boolean(data.private);
        this.players = players.filter((player) => player && player.id !== this.id);
      })
      .catch(() => {
        this.online = false;
        this.failed = true;
        this.players = [];
      })
      .finally(() => {
        this.pending = false;
      });
  }
}
