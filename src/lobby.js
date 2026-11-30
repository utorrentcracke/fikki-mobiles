// The lobby: the screen the game opens on, and the one it comes back to after a
// run. It is plain DOM, laid over the 3D scene, and it owns nothing but what it
// displays.

import { iconDataURI } from './icons.js';
import { RADAR_PRICE } from './progress.js';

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

/// The wood of the player's gear, by skin. Shared with the scene that paints it.
export const SKIN_STYLES = {
  naturel: { wood: 0x6b4a2c, rod: 0x5d3b22, css: '#6b4a2c' },
  noir: { wood: 0x2a2a30, rod: 0x1f1f24, css: '#2a2a30' },
  rouge: { wood: 0x8c2f26, rod: 0x6e2019, css: '#8c2f26' },
};

const SKINS = [
  { id: 'naturel', label: 'Bois naturel', locked: false, level: 0 },
  { id: 'noir', label: 'Bois noir', locked: false, level: 0 },
  { id: 'rouge', label: 'Bois rouge', locked: true, level: 5, requirement: 'Niveau 5' },
];

const SHOP = [
  { label: 'Torche', note: 'Éclaire la forêt', price: 50 },
  { label: 'Cape de loup', note: 'Tenue du camp', price: 120 },
  { label: 'Lanterne dorée', note: 'Une lumière plus large', price: 200 },
];

export class LobbyUI {
  constructor({
    onPlay,
    onSkin,
    onCreateParty,
    onJoinParty,
    onLeaveParty,
    onCopyParty,
    onAddFriend,
    onFriendAnswer,
    onFriendRemove,
    onFriendInvite,
    onFriendJoin,
    onPrivateToggle,
    onKick,
    onCopyFriendCode,
    onBuyRadar,
  } = {}) {
    this.onPlay = onPlay;
    this.onSkin = onSkin;
    this.onCreateParty = onCreateParty;
    this.onJoinParty = onJoinParty;
    this.onLeaveParty = onLeaveParty;
    this.onCopyParty = onCopyParty;
    this.onAddFriend = onAddFriend;
    this.onFriendAnswer = onFriendAnswer;
    this.onFriendRemove = onFriendRemove;
    this.onFriendInvite = onFriendInvite;
    this.onFriendJoin = onFriendJoin;
    this.onPrivateToggle = onPrivateToggle;
    this.onKick = onKick;
    this.onCopyFriendCode = onCopyFriendCode;
    this.onBuyRadar = onBuyRadar;

    this.coins = 0;
    this.radar = false;

    this.partyCode = '';
    this.partyStatusText = '';
    this.myId = '';
    this.roomInfo = { owner: '', private: false, players: [] };
    this.friendState = { code: '', name: '', friends: [], requests: [], invite: null, online: false };
    this.skin = 'naturel';

    this.root = el('div', 'lobby');
    this.build();
    this.selectSkin(this.skin);

    const host = document.getElementById('hud');
    host.appendChild(this.root);
  }

  stat(iconName, value) {
    const wrap = el('div', 'lobby-stat');
    const mark = el('span', 'lobby-icon');
    mark.style.backgroundImage = iconUrl(iconName);
    wrap.appendChild(mark);
    wrap.appendChild(el('span', '', value));
    return wrap;
  }

  build() {
    // --- top bar: brand, sections, wallet ---------------------------------
    const top = el('div', 'lobby-top');

    const brand = el('div', 'lobby-brand');
    brand.appendChild(el('span', 'brand-mark', 'FIKKI'));
    brand.appendChild(el('span', 'brand-word', 'HORREUR'));
    top.appendChild(brand);

    const tabs = el('div', 'lobby-tabs');
    this.tabs = {};
    for (const [id, label] of [
      ['play', 'Jouer'],
      ['party', 'Multi'],
      ['skins', 'Skins'],
      ['shop', 'Boutique'],
    ]) {
      const button = el('button', 'lobby-tab', label);
      button.type = 'button';
      button.addEventListener('click', () => this.showTab(id));
      this.tabs[id] = button;
      tabs.appendChild(button);
    }
    top.appendChild(tabs);

    const stats = el('div', 'lobby-stats');
    const coins = this.stat('coins', '0');
    this.coinsValue = coins.lastElementChild;
    stats.appendChild(coins);
    stats.appendChild(this.stat('package', '0'));
    this.levelStat = el('div', 'lobby-stat lobby-level', 'NIVEAU 0/100');
    stats.appendChild(this.levelStat);
    top.appendChild(stats);

    this.root.appendChild(top);

    // Friend requests wait in the top right corner, where they are seen at once.
    this.requestBar = el('div', 'lobby-requests');
    this.requestBar.style.display = 'none';
    this.root.appendChild(this.requestBar);

    const levelBar = el('div', 'lobby-level-bar');
    this.levelFill = el('div', 'lobby-level-fill');
    levelBar.appendChild(this.levelFill);
    this.root.appendChild(levelBar);

    this.levelXp = el('p', 'lobby-xp', '');
    this.root.appendChild(this.levelXp);

    // --- the stage: the character, the mode card, the side buttons --------
    // The band at the top belongs to the character; the mode card goes below
    // it, centred, so both are on screen at once.
    this.stage = el('div', 'lobby-stage');
    this.root.appendChild(this.stage);

    this.stage.appendChild(this.buildSide());

    this.modePanel = this.buildPlay();
    this.modePanel.classList.add('lobby-modes');
    this.root.appendChild(this.modePanel);

    // --- the cosmetic strip along the bottom ------------------------------
    this.strip = this.buildStrip();
    this.root.appendChild(this.strip);

    // --- the panels the sections open -------------------------------------
    this.panels = {
      party: this.buildParty(),
      skins: this.buildSkins(),
      shop: this.buildShop(),
    };

    this.panelsWrap = el('div', 'lobby-panels');
    for (const panel of Object.values(this.panels)) this.panelsWrap.appendChild(panel);
    this.root.appendChild(this.panelsWrap);

    this.showTab('play');
  }

  buildSide() {
    const side = el('div', 'lobby-side');

    const multi = el('button', 'lobby-round');
    multi.type = 'button';
    multi.setAttribute('aria-label', 'Multijoueur');
    multi.style.backgroundImage = iconUrl('users');
    multi.addEventListener('click', () => this.showTab('party'));
    side.appendChild(multi);

    const shop = el('button', 'lobby-round');
    shop.type = 'button';
    shop.setAttribute('aria-label', 'Boutique');
    shop.style.backgroundImage = iconUrl('package');
    shop.addEventListener('click', () => this.showTab('shop'));
    side.appendChild(shop);

    return side;
  }

  buildStrip() {
    const strip = el('div', 'lobby-strip');
    this.stripCards = {};

    for (const skin of SKINS) {
      const card = el('button', 'strip-card');
      card.type = 'button';

      const swatch = el('span', 'strip-swatch');
      swatch.style.background = SKIN_STYLES[skin.id].css;
      card.appendChild(swatch);
      card.appendChild(el('span', 'strip-label', skin.label));

      if (skin.locked) {
        card.classList.add('locked');
        card.disabled = true;
      } else {
        card.addEventListener('click', () => this.selectSkin(skin.id));
      }

      strip.appendChild(card);
      this.stripCards[skin.id] = card;
    }

    return strip;
  }

  buildPlay() {
    const panel = el('section', 'lobby-panel');

    panel.appendChild(el('p', 'mode-title', 'LA FORÊT'));

    const rows = el('div', 'mode-rows');

    const rowMode = el('div', 'mode-row');
    rowMode.appendChild(el('span', 'mode-key', 'MODE'));
    rowMode.appendChild(el('span', 'mode-value', 'Survie'));
    rows.appendChild(rowMode);

    const rowRoom = el('div', 'mode-row');
    rowRoom.appendChild(el('span', 'mode-key', 'SALON'));
    this.modeRoomValue = el('span', 'mode-value', 'Solo');
    rowRoom.appendChild(this.modeRoomValue);
    rows.appendChild(rowRoom);

    panel.appendChild(rows);

    const play = el('button', 'mode-play', 'JOUER');
    play.type = 'button';
    play.addEventListener('click', () => this.onPlay?.());
    panel.appendChild(play);

    this.message = el('p', 'lobby-last', 'Prêt à survivre ?');
    panel.appendChild(this.message);
    this.summary = el('p', 'lobby-last lobby-summary', '');
    panel.appendChild(this.summary);

    return panel;
  }

  buildSkins() {
    const panel = el('section', 'lobby-panel');
    panel.appendChild(el('p', 'lobby-section-label', 'Skins'));

    const grid = el('div', 'skin-grid');
    this.skinCards = {};
    this.skinNotes = {};

    for (const skin of SKINS) {
      const card = el('button', 'skin-card');
      card.type = 'button';

      const swatch = el('span', 'skin-swatch');
      swatch.style.background = SKIN_STYLES[skin.id].css;
      card.appendChild(swatch);
      card.appendChild(el('span', 'skin-name', skin.label));

      const note = el('span', 'skin-note', skin.locked ? skin.requirement : 'Disponible');
      card.appendChild(note);
      this.skinNotes[skin.id] = note;

      if (skin.locked) {
        card.classList.add('locked');
        card.disabled = true;
      } else {
        card.addEventListener('click', () => this.selectSkin(skin.id));
      }

      grid.appendChild(card);
      this.skinCards[skin.id] = card;
    }

    panel.appendChild(grid);
    panel.appendChild(el('p', 'lobby-note', 'La peau du bois de vos outils et de votre canne.'));
    return panel;
  }

  buildShop() {
    this.shopPanel = el('section', 'lobby-panel');
    this.renderShop();
    return this.shopPanel;
  }

  renderShop() {
    if (!this.shopPanel) return;
    this.shopPanel.replaceChildren();
    this.shopPanel.appendChild(el('p', 'lobby-section-label', 'Boutique'));

    // The one thing that is really for sale: the monster detector.
    const row = el('div', 'shop-row');
    const text = el('div', 'shop-text');
    text.appendChild(el('span', 'shop-name', 'Détecteur du monstre'));
    text.appendChild(el('span', 'shop-note', 'Un point rouge montre sa direction'));
    row.appendChild(text);

    if (this.radar) {
      row.appendChild(el('span', 'shop-owned', 'Acheté'));
    } else {
      row.appendChild(el('span', 'shop-price', `${RADAR_PRICE} pièces`));
      const buy = el('button', 'friend-action', 'Acheter');
      buy.type = 'button';
      buy.disabled = this.coins < RADAR_PRICE;
      buy.addEventListener('click', () => this.onBuyRadar?.());
      row.appendChild(buy);
    }
    this.shopPanel.appendChild(row);

    for (const item of SHOP) {
      const line = el('div', 'shop-row');
      const info = el('div', 'shop-text');
      info.appendChild(el('span', 'shop-name', item.label));
      info.appendChild(el('span', 'shop-note', item.note));
      line.appendChild(info);
      line.appendChild(el('span', 'shop-price', `${item.price} pièces`));
      line.appendChild(el('span', 'shop-soon', 'Bientôt'));
      this.shopPanel.appendChild(line);
    }

    this.shopPanel.appendChild(
      el('p', 'lobby-note', `${this.coins} pièces · les coffres de la forêt en donnent.`)
    );
  }

  setCoins(coins, radar = this.radar) {
    this.coins = Math.max(0, Math.floor(coins));
    this.radar = Boolean(radar);
    if (this.coinsValue) this.coinsValue.textContent = String(this.coins);
    this.renderShop();
  }

  selectSkin(id) {
    if (!SKIN_STYLES[id]) return;
    this.skin = id;

    for (const [key, card] of Object.entries(this.skinCards)) {
      card.classList.toggle('selected', key === id);
      if (this.skinNotes[key] && !card.disabled) {
        this.skinNotes[key].textContent = key === id ? 'Choisi' : 'Disponible';
      }
    }
    for (const [key, card] of Object.entries(this.stripCards || {})) {
      card.classList.toggle('selected', key === id);
    }

    this.onSkin?.(id);
  }

  /// The saved level, its bar and how far the next one is.
  setProgress(level, xp, needed) {
    this.levelStat.textContent = `NIVEAU ${level}/100`;
    const percent = needed > 0 ? Math.min(100, (xp / needed) * 100) : 100;
    this.levelFill.style.width = `${percent}%`;
    this.levelXp.textContent = needed > 0 ? `${Math.round(xp)} XP / ${needed}` : 'Niveau maximum';
    this.setLevel(level);
  }

  /// Anything the level unlocks is unlocked here.
  setLevel(level) {
    this.level = level;

    for (const skin of SKINS) {
      if (!skin.locked || level < (skin.level || 0)) continue;

      skin.locked = false;
      const card = this.skinCards[skin.id];
      if (!card) continue;

      card.disabled = false;
      card.classList.remove('locked');
      if (this.skinNotes[skin.id]) this.skinNotes[skin.id].textContent = 'Disponible';
      card.addEventListener('click', () => this.selectSkin(skin.id));
    }
  }

  // --- the room ----------------------------------------------------------

  buildParty() {
    this.partyPanel = el('section', 'lobby-panel');
    this.renderParty();
    return this.partyPanel;
  }

  renderParty() {
    if (!this.partyPanel) return;
    this.partyPanel.replaceChildren();
    this.partyPanel.appendChild(el('p', 'lobby-section-label', 'Multijoueur'));

    if (this.partyCode) {
      this.partyPanel.appendChild(el('p', 'party-code', this.partyCode));
      this.partyPanel.appendChild(
        el('p', 'lobby-note', "Donnez ce code à vos amis : ils l'entrent dans l'onglet Multi.")
      );

      const copy = el('button', 'lobby-play', 'Copier le lien du salon');
      copy.type = 'button';
      copy.addEventListener('click', () => this.onCopyParty?.(this.partyCode));
      this.partyPanel.appendChild(copy);

      const leave = el('button', 'party-leave', 'Quitter le salon');
      leave.type = 'button';
      leave.addEventListener('click', () => this.onLeaveParty?.());
      this.partyPanel.appendChild(leave);
    } else {
      this.partyPanel.appendChild(
        el('p', 'lobby-note', "Créez un salon, ou entrez le code d'un ami pour le rejoindre.")
      );

      const create = el('button', 'lobby-play', 'Créer un salon');
      create.type = 'button';
      create.addEventListener('click', () => this.onCreateParty?.());
      this.partyPanel.appendChild(create);

      this.partyInput = el('input', 'party-field');
      this.partyInput.type = 'text';
      this.partyInput.maxLength = 6;
      this.partyInput.autocapitalize = 'characters';
      this.partyInput.placeholder = 'Code du salon';
      this.partyPanel.appendChild(this.partyInput);

      const join = el('button', 'lobby-play', 'Rejoindre');
      join.type = 'button';
      join.addEventListener('click', () => this.onJoinParty?.(this.partyInput.value));
      this.partyPanel.appendChild(join);
    }

    if (this.partyStatusText) {
      this.partyPanel.appendChild(el('p', 'lobby-note party-status', this.partyStatusText));
    }

    this.renderFriends(this.partyPanel);
  }

  /// Friend requests live in the top right corner, not buried in a tab.
  renderRequests() {
    if (!this.requestBar) return;
    this.requestBar.replaceChildren();

    const requests = this.friendState.requests;
    if (!requests.length) {
      this.requestBar.style.display = 'none';
      return;
    }

    this.requestBar.style.display = 'flex';
    this.requestBar.appendChild(el('span', 'requests-label', 'Demande'));

    for (const request of requests.slice(0, 2)) {
      const row = el('div', 'request-row');
      row.appendChild(el('span', 'request-name', request.name));

      const accept = el('button', 'request-action', 'Oui');
      accept.type = 'button';
      accept.addEventListener('click', () => this.onFriendAnswer?.(request.id, true));
      row.appendChild(accept);

      const decline = el('button', 'request-action ghost', 'Non');
      decline.type = 'button';
      decline.addEventListener('click', () => this.onFriendAnswer?.(request.id, false));
      row.appendChild(decline);

      this.requestBar.appendChild(row);
    }
  }

  /// The friends menu: your code, requests, invitations, the list, and the
  /// owner's controls on the room.
  renderFriends(parent) {
    const friends = this.friendState;
    parent.appendChild(el('p', 'lobby-section-label', 'Amis'));

    if (!friends.online) {
      parent.appendChild(el('p', 'lobby-note', 'Serveur injoignable : les amis ne sont pas disponibles.'));
      return;
    }

    const codeRow = el('div', 'friend-code-row');
    codeRow.appendChild(el('span', 'friend-code', friends.code || '—'));
    const copy = el('button', 'friend-action', 'Copier');
    copy.type = 'button';
    copy.addEventListener('click', () => this.onCopyFriendCode?.(friends.code));
    codeRow.appendChild(copy);
    parent.appendChild(codeRow);
    parent.appendChild(el('p', 'lobby-note', "Donnez ce code à un ami pour qu'il vous ajoute."));

    if (friends.invite) {
      const row = el('div', 'friend-row invite');
      row.appendChild(
        el('span', 'friend-name', `${friends.invite.fromName} vous invite au salon ${friends.invite.room}`)
      );
      const join = el('button', 'friend-action', 'Rejoindre');
      join.type = 'button';
      join.addEventListener('click', () => this.onFriendJoin?.(friends.invite.room));
      row.appendChild(join);
      parent.appendChild(row);
    }

    const addRow = el('div', 'friend-add');
    this.friendInput = el('input', 'friend-field');
    this.friendInput.type = 'text';
    this.friendInput.maxLength = 6;
    this.friendInput.autocapitalize = 'characters';
    this.friendInput.placeholder = "Code d'un ami";
    addRow.appendChild(this.friendInput);
    const add = el('button', 'friend-action', 'Ajouter');
    add.type = 'button';
    add.addEventListener('click', () => this.onAddFriend?.(this.friendInput.value));
    addRow.appendChild(add);
    parent.appendChild(addRow);

    parent.appendChild(el('p', 'lobby-section-label', 'Vos amis'));
    if (!friends.friends.length) {
      parent.appendChild(el('p', 'lobby-note', "Personne pour l'instant."));
    } else {
      for (const friend of friends.friends) {
        const row = el('div', 'friend-row');
        const info = el('div', 'friend-info');
        info.appendChild(el('span', 'friend-name', friend.name));
        const status = friend.online ? (friend.room ? `Salon ${friend.room}` : 'En ligne') : 'Hors ligne';
        info.appendChild(el('span', 'friend-status', `Niv. ${friend.level} · ${status}`));
        row.appendChild(info);

        if (friend.online) {
          if (friend.room) {
            const join = el('button', 'friend-action', 'Rejoindre');
            join.type = 'button';
            join.addEventListener('click', () => this.onFriendJoin?.(friend.room));
            row.appendChild(join);
          } else if (this.partyCode) {
            const invite = el('button', 'friend-action', 'Inviter');
            invite.type = 'button';
            invite.addEventListener('click', () => this.onFriendInvite?.(friend.id));
            row.appendChild(invite);
          }
        }

        const remove = el('button', 'friend-action ghost', 'Retirer');
        remove.type = 'button';
        remove.addEventListener('click', () => this.onFriendRemove?.(friend.id));
        row.appendChild(remove);
        parent.appendChild(row);
      }
    }

    const room = this.roomInfo;
    if (this.partyCode && room.owner && this.myId && room.owner === this.myId) {
      parent.appendChild(el('p', 'lobby-section-label', 'Votre salon'));

      const row = el('div', 'friend-row');
      row.appendChild(el('span', 'friend-name', room.private ? 'Salon privé' : 'Salon ouvert'));
      const toggle = el('button', 'friend-action', room.private ? 'Ouvrir' : 'Rendre privé');
      toggle.type = 'button';
      toggle.addEventListener('click', () => this.onPrivateToggle?.(!room.private));
      row.appendChild(toggle);
      parent.appendChild(row);

      if (room.private) {
        parent.appendChild(el('p', 'lobby-note', 'Seuls vos amis peuvent entrer dans ce salon.'));
      }

      for (const player of room.players || []) {
        if (player.id === this.myId) continue;
        const prow = el('div', 'friend-row');
        prow.appendChild(el('span', 'friend-name', player.name));
        const kick = el('button', 'friend-action ghost', 'Exclure');
        kick.type = 'button';
        kick.addEventListener('click', () => this.onKick?.(player.id));
        prow.appendChild(kick);
        parent.appendChild(prow);
      }
    }
  }

  /// Everything the friends menu needs, refreshed by the scene.
  setFriends(state) {
    // Keep whatever the player is typing: the panel is rebuilt below them.
    const typed = this.friendInput ? this.friendInput.value : '';
    const focused = this.friendInput && document.activeElement === this.friendInput;

    this.friendState = {
      code: state.code || this.friendState.code,
      name: state.name || this.friendState.name,
      friends: Array.isArray(state.friends) ? state.friends : [],
      requests: Array.isArray(state.requests) ? state.requests : [],
      invite: state.invite || null,
      online: Boolean(state.online),
    };
    this.renderParty();
    this.renderRequests();

    if (typed && this.friendInput && !this.friendInput.value) {
      this.friendInput.value = typed;
      if (focused) this.friendInput.focus();
    }
  }

  setRoomInfo({ myId, owner, private: isPrivate, players }) {
    this.roomInfo = { owner: owner || '', private: Boolean(isPrivate), players: players || [] };
    if (myId) this.myId = myId;
  }

  setParty(code, status = '') {
    this.partyCode = code || '';
    if (status) this.partyStatusText = status;
    if (this.modeRoomValue) this.modeRoomValue.textContent = this.partyCode || 'Solo';
    this.renderParty();
  }

  showTab(id) {
    if (id !== 'play' && !this.panels[id]) return;
    this.tab = id;

    const choosing = id === 'play';
    this.modePanel.hidden = !choosing;
    this.panelsWrap.hidden = choosing;
    if (this.strip) this.strip.hidden = !choosing;

    for (const [key, panel] of Object.entries(this.panels)) panel.hidden = key !== id;
    for (const [key, button] of Object.entries(this.tabs)) {
      button.classList.toggle('active', key === id);
    }
  }

  show({ message = null, summary = '' } = {}) {
    this.message.textContent = message || 'Prêt à survivre ?';
    this.summary.textContent = summary || '';
    this.showTab('play');
    this.root.style.display = 'flex';
  }

  hide() {
    this.root.style.display = 'none';
  }

  dispose() {
    this.root.remove();
  }
}
