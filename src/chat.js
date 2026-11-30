// The room's written chat. Messages travel through the game's server and are
// picked up by the other players of the room.
//
// There is no voice here: a web view cannot open the microphone without closing
// the app behind it, so the room talks in writing.

import { playerId, playerName } from './identity.js';

export class RoomChat {
  constructor() {
    this.room = '';
    this.chatSeq = 0;
    this.messages = [];
    this.onMessages = null;
    this.cooldown = 0;
    this.pending = false;
  }

  setRoom(code) {
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (clean === this.room) return;

    this.room = clean;
    this.chatSeq = 0;
    this.messages = [];
    this.onMessages?.(this.messages);
  }

  update(dt) {
    if (!this.room) return;

    this.cooldown -= dt;
    if (this.pending || this.cooldown > 0) return;
    this.cooldown = 1.5;
    this.pull();
  }

  async pull() {
    this.pending = true;
    const room = this.room;

    try {
      const response = await fetch(`/api/chat?code=${room}&after=${this.chatSeq}`, {
        cache: 'no-store',
      }).catch(() => null);
      if (!response || !response.ok) return;

      const data = await response.json().catch(() => null);
      if (!data || this.room !== room) return;

      if (Array.isArray(data.messages) && data.messages.length) {
        for (const message of data.messages) this.messages.push(message);
        if (this.messages.length > 60) this.messages.splice(0, this.messages.length - 60);
        this.onMessages?.(this.messages);
      }
      if (Number.isFinite(data.seq)) this.chatSeq = Math.max(this.chatSeq, data.seq);
    } finally {
      this.pending = false;
    }
  }

  async send(text) {
    const body = String(text || '').trim().slice(0, 200);
    if (!body || !this.room) return false;

    try {
      const response = await fetch(`/api/chat?code=${this.room}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: playerId(), name: playerName(), text: body }),
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  }
}
