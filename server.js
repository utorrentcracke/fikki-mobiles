// The game's server.
//
// It serves the files in this folder, and it keeps the online side of the game:
// the rooms players share by code, their profiles and friend codes, friend
// requests, invitations, private rooms and a room owner's right to exclude
// someone.
//
//   POST /api/me               {"id","name","level","room"}  -> profile
//   POST /api/room?code=ABC12  {...}                         -> players
//   GET  /api/room?code=ABC12                                -> players
//   GET  /api/friends?id=X                                   -> friends, requests, invite
//   POST /api/friends/add      {"id","code"}
//   POST /api/friends/answer   {"id","target","accept"}
//   POST /api/friends/remove   {"id","target"}
//   POST /api/invite           {"id","target","room"}
//   POST /api/room/settings    {"id","code","private"}
//   POST /api/room/kick        {"id","code","target"}
//
// No dependencies: only the Node standard library.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;

const PLAYER_TTL = 7000;
const ONLINE_TTL = 20000;
const ROOM_TTL = 120000;
const INVITE_TTL = 60000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
};

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const rooms = new Map(); // code -> { code, owner, private, banned:Set, players:Map, touched }
const profiles = new Map(); // id -> { id, code, name, level, room, seen }
const byFriendCode = new Map(); // friend code -> id
const friends = new Map(); // id -> Set(id)
const requests = new Map(); // id -> Set(fromId)
const invites = new Map(); // id -> { room, from, fromName, at }
const chats = new Map(); // room code -> { seq, items: [] }
const voices = new Map(); // room code -> { seq, items: [] }

/* ---------------------------------------------------------------- helpers */

function randomCode(length = 5) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

function cleanId(value) {
  return String(value || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 24);
}

function normalizeRoom(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJson(req, limit = 8192) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > limit) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch (error) {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function areFriends(a, b) {
  return Boolean(a && b && friends.get(a) && friends.get(a).has(b));
}

function link(a, b) {
  if (!friends.has(a)) friends.set(a, new Set());
  if (!friends.has(b)) friends.set(b, new Set());
  friends.get(a).add(b);
  friends.get(b).add(a);
}

/// Creates or refreshes a player's profile, keeping their friend code.
function touchProfile(data) {
  const id = cleanId(data.id);
  if (!id) return null;

  let profile = profiles.get(id);
  if (!profile) {
    let code = randomCode();
    while (byFriendCode.has(code)) code = randomCode();

    profile = { id, code, name: 'Survivant', level: 0, room: '', seen: Date.now() };
    profiles.set(id, profile);
    byFriendCode.set(code, id);
  }

  if (data.name) profile.name = String(data.name).slice(0, 16);
  if (data.level !== undefined) {
    profile.level = Math.max(0, Math.min(100, Math.round(number(data.level))));
  }
  if (data.room !== undefined) profile.room = normalizeRoom(data.room);
  profile.seen = Date.now();

  return profile;
}

function publicProfile(id) {
  const profile = profiles.get(id);
  if (!profile) return null;
  return {
    id: profile.id,
    code: profile.code,
    name: profile.name,
    level: profile.level,
    room: profile.room,
    online: Date.now() - profile.seen < ONLINE_TTL,
  };
}

/* ------------------------------------------------------------------ rooms */

function roomState(code) {
  const entry = rooms.get(code);
  if (!entry) return null;

  const now = Date.now();
  for (const [id, player] of entry.players) {
    if (now - player.seen > PLAYER_TTL) entry.players.delete(id);
  }

  if (entry.players.size === 0 && now - entry.touched > ROOM_TTL) {
    rooms.delete(code);
    return null;
  }

  return entry;
}

async function handleRoom(req, res, url) {
  const code = normalizeRoom(url.searchParams.get('code'));
  if (code.length < 3) {
    sendJson(res, 400, { error: 'code' });
    return;
  }

  if (req.method === 'POST') {
    const data = await readJson(req);
    const id = cleanId(data.id);
    if (!id) {
      sendJson(res, 400, { error: 'id' });
      return;
    }

    let entry = rooms.get(code);
    if (!entry) {
      entry = {
        code,
        owner: id,
        private: false,
        banned: new Set(),
        players: new Map(),
        touched: Date.now(),
      };
      rooms.set(code, entry);
    }
    entry.touched = Date.now();

    if (entry.owner !== id) {
      if (entry.banned.has(id)) {
        sendJson(res, 403, { error: 'banned' });
        return;
      }
      if (entry.private && !areFriends(entry.owner, id)) {
        sendJson(res, 403, { error: 'private' });
        return;
      }
    }

    entry.players.set(id, {
      id,
      name: String(data.name || 'Survivant').slice(0, 16),
      skin: String(data.skin || 'naturel').slice(0, 12),
      level: Math.max(0, Math.min(100, Math.round(number(data.level)))),
      x: number(data.x),
      y: number(data.y),
      z: number(data.z),
      yaw: number(data.yaw),
      seen: Date.now(),
    });

    touchProfile({ id, room: code, level: data.level, name: data.name });
  }

  const entry = roomState(code);
  if (!entry) {
    sendJson(res, 200, { players: [], owner: '', private: false });
    return;
  }

  const players = [];
  for (const player of entry.players.values()) {
    players.push({
      id: player.id,
      name: player.name,
      skin: player.skin,
      level: player.level,
      x: player.x,
      y: player.y,
      z: player.z,
      yaw: player.yaw,
    });
  }

  sendJson(res, 200, { players, owner: entry.owner, private: entry.private });
}

async function handleRoomSettings(req, res) {
  const data = await readJson(req);
  const id = cleanId(data.id);
  const code = normalizeRoom(data.code);
  const entry = rooms.get(code);

  if (!entry || entry.owner !== id) {
    sendJson(res, 403, { error: 'owner' });
    return;
  }

  entry.private = Boolean(data.private);
  entry.touched = Date.now();
  sendJson(res, 200, { room: code, private: entry.private });
}

async function handleRoomKick(req, res) {
  const data = await readJson(req);
  const id = cleanId(data.id);
  const target = cleanId(data.target);
  const code = normalizeRoom(data.code);
  const entry = rooms.get(code);

  if (!entry || entry.owner !== id) {
    sendJson(res, 403, { error: 'owner' });
    return;
  }

  entry.players.delete(target);
  entry.banned.add(target);
  entry.touched = Date.now();
  sendJson(res, 200, { room: code, kicked: target });
}

/* --------------------------------------------------------------- profiles */

async function handleMe(req, res) {
  const data = await readJson(req);
  const profile = touchProfile(data);
  if (!profile) {
    sendJson(res, 400, { error: 'id' });
    return;
  }

  sendJson(res, 200, {
    id: profile.id,
    code: profile.code,
    name: profile.name,
    level: profile.level,
    room: profile.room,
  });
}

function handleFriendsGet(req, res, url) {
  const id = cleanId(url.searchParams.get('id'));
  const profile = profiles.get(id);
  if (!profile) {
    sendJson(res, 400, { error: 'id' });
    return;
  }
  profile.seen = Date.now();

  const list = [];
  for (const friendId of friends.get(id) || []) {
    const friend = publicProfile(friendId);
    if (friend) list.push(friend);
  }

  const incoming = [];
  for (const fromId of requests.get(id) || []) {
    const from = publicProfile(fromId);
    if (from) incoming.push({ id: from.id, name: from.name, level: from.level });
  }

  const invite = invites.get(id);
  const invitation =
    invite && Date.now() - invite.at < INVITE_TTL
      ? { room: invite.room, from: invite.from, fromName: invite.fromName }
      : null;

  sendJson(res, 200, {
    code: profile.code,
    name: profile.name,
    friends: list,
    requests: incoming,
    invite: invitation,
  });
}

async function handleFriendAdd(req, res) {
  const data = await readJson(req);
  const id = cleanId(data.id);
  const code = String(data.code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);

  if (!profiles.has(id)) {
    sendJson(res, 400, { error: 'id' });
    return;
  }

  const target = byFriendCode.get(code);
  if (!target) {
    sendJson(res, 404, { error: 'unknown' });
    return;
  }
  if (target === id) {
    sendJson(res, 400, { error: 'self' });
    return;
  }
  if (areFriends(id, target)) {
    sendJson(res, 200, { status: 'friend' });
    return;
  }

  if (!requests.has(target)) requests.set(target, new Set());
  requests.get(target).add(id);

  const profile = profiles.get(target);
  sendJson(res, 200, { status: 'sent', name: profile ? profile.name : '' });
}

async function handleFriendAnswer(req, res) {
  const data = await readJson(req);
  const id = cleanId(data.id);
  const target = cleanId(data.target);
  const accept = Boolean(data.accept);

  const pending = requests.get(id);
  if (!pending || !pending.has(target)) {
    sendJson(res, 404, { error: 'request' });
    return;
  }

  pending.delete(target);
  if (accept) link(id, target);

  sendJson(res, 200, { status: accept ? 'accepted' : 'declined' });
}

async function handleFriendRemove(req, res) {
  const data = await readJson(req);
  const id = cleanId(data.id);
  const target = cleanId(data.target);

  if (friends.has(id)) friends.get(id).delete(target);
  if (friends.has(target)) friends.get(target).delete(id);

  sendJson(res, 200, { status: 'removed' });
}

async function handleInvite(req, res) {
  const data = await readJson(req);
  const id = cleanId(data.id);
  const target = cleanId(data.target);
  const room = normalizeRoom(data.room);

  if (!areFriends(id, target) || !room) {
    sendJson(res, 403, { error: 'friend' });
    return;
  }

  const from = profiles.get(id);
  invites.set(target, { room, from: id, fromName: from ? from.name : 'Un ami', at: Date.now() });
  sendJson(res, 200, { status: 'invited', room });
}

/* ------------------------------------------------------- chat and voice */

function chatRoom(code) {
  let entry = chats.get(code);
  if (!entry) {
    entry = { seq: 0, items: [] };
    chats.set(code, entry);
  }
  return entry;
}

function voiceRoom(code) {
  let entry = voices.get(code);
  if (!entry) {
    entry = { seq: 0, items: [] };
    voices.set(code, entry);
  }
  return entry;
}

function handleChat(req, res, url) {
  const code = normalizeRoom(url.searchParams.get('code'));
  if (!code) {
    sendJson(res, 400, { error: 'code' });
    return;
  }

  const entry = chatRoom(code);

  if (req.method === 'GET') {
    const after = Math.round(number(url.searchParams.get('after')));
    sendJson(res, 200, {
      seq: entry.seq,
      messages: entry.items.filter((message) => message.seq > after),
    });
    return;
  }

  readJson(req, 4096).then((data) => {
    const text = String(data.text || '').trim().slice(0, 200);
    if (!text) {
      sendJson(res, 400, { error: 'text' });
      return;
    }

    entry.seq += 1;
    entry.items.push({
      seq: entry.seq,
      id: cleanId(data.id),
      name: String(data.name || 'Joueur').slice(0, 16),
      text,
      at: Date.now(),
    });
    if (entry.items.length > 60) entry.items.shift();

    sendJson(res, 200, { seq: entry.seq });
  });
}

function handleVoice(req, res, url) {
  const code = normalizeRoom(url.searchParams.get('code'));
  if (!code) {
    sendJson(res, 400, { error: 'code' });
    return;
  }

  const entry = voiceRoom(code);

  if (req.method === 'GET') {
    const after = Math.round(number(url.searchParams.get('after')));
    sendJson(res, 200, {
      seq: entry.seq,
      clips: entry.items.filter((clip) => clip.seq > after),
    });
    return;
  }

  readJson(req, 512 * 1024).then((data) => {
    const payload = String(data.data || '');
    if (!payload || payload.length > 400000) {
      sendJson(res, 400, { error: 'data' });
      return;
    }

    entry.seq += 1;
    entry.items.push({
      seq: entry.seq,
      id: cleanId(data.id),
      name: String(data.name || 'Joueur').slice(0, 16),
      mime: String(data.mime || 'audio/webm').slice(0, 32),
      data: payload,
      at: Date.now(),
    });
    if (entry.items.length > 6) entry.items.shift();

    sendJson(res, 200, { seq: entry.seq });
  });
}

/* ----------------------------------------------------------------- files */

function serveStatic(req, res, pathname) {
  let relative = decodeURIComponent(pathname);
  if (relative.endsWith('/')) relative += 'index.html';

  const file = path.join(ROOT, path.normalize(relative));
  if (!file.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const routes = {
  '/api/me': handleMe,
  '/api/room/settings': handleRoomSettings,
  '/api/room/kick': handleRoomKick,
  '/api/friends/add': handleFriendAdd,
  '/api/friends/answer': handleFriendAnswer,
  '/api/friends/remove': handleFriendRemove,
  '/api/invite': handleInvite,
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/room') {
    handleRoom(req, res, url).catch(() => sendJson(res, 500, { error: 'server' }));
    return;
  }

  if (url.pathname === '/api/friends' && req.method === 'GET') {
    try {
      handleFriendsGet(req, res, url);
    } catch (error) {
      sendJson(res, 500, { error: 'server' });
    }
    return;
  }

  if (url.pathname === '/api/chat') {
    handleChat(req, res, url);
    return;
  }

  if (url.pathname === '/api/voice') {
    handleVoice(req, res, url);
    return;
  }

  const handler = routes[url.pathname];
  if (handler) {
    handler(req, res, url).catch(() => sendJson(res, 500, { error: 'server' }));
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    res.end('Method not allowed');
    return;
  }

  serveStatic(req, res, url.pathname);
});

// Forgets rooms, profiles and invitations nobody has touched for a while.
setInterval(() => {
  const now = Date.now();

  for (const [code, entry] of rooms) {
    if (now - entry.touched > ROOM_TTL) rooms.delete(code);
  }

  for (const [id, profile] of profiles) {
    if (now - profile.seen > 600000) {
      profiles.delete(id);
      byFriendCode.delete(profile.code);
    }
  }

  for (const [id, invite] of invites) {
    if (now - invite.at > INVITE_TTL) invites.delete(id);
  }

  for (const [code, entry] of chats) {
    const last = entry.items.length ? entry.items[entry.items.length - 1].at : 0;
    if (last && now - last > 600000) chats.delete(code);
  }

  for (const [code, entry] of voices) {
    const last = entry.items.length ? entry.items[entry.items.length - 1].at : 0;
    if (last && now - last > 600000) voices.delete(code);
  }
}, 30000).unref();

server.listen(PORT, () => {
  console.log(`Fy Mobile listens on ${PORT}`);
});
