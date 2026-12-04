// Blackjack UI - Game Table (SCRUM-6 dealing, SCRUM-29 rooms)
// Shows the room this tab joined: the dealer, five seats, the room code and the Deal button.
// The server holds the game; this page asks it for the latest table about once a second,
// so every player in the room sees the same seats and cards.

import {
  api, clearSession, getSession, LOBBY_MESSAGE, ROOM_JOINED,
} from './room-session.js';

const POLL_MS = 1000;

const els = {
  dealerCards: document.querySelector('#dealer-cards'),
  dealerText: document.querySelector('#dealer-text'),
  seats: document.querySelector('#seats'),
  deal: document.querySelector('[data-action="deal"]'),
  status: document.querySelector('#table-status'),
  roomCode: document.querySelector('#room-code-label'),
  roomCount: document.querySelector('#room-count'),
  leave: document.querySelector('#table-screen [data-action="home"]'),
};

let pollTimer = null;
let lastViewJson = null; // last view drawn, so an unchanged poll doesn't redraw (and re-animate) the cards

// one card sprite from ui/assets/cards.png; face-down cards show the blue back
function cardElement(card) {
  const el = document.createElement('span');
  el.className = 'card';
  el.setAttribute('role', 'img');
  if (card.faceUp) {
    el.style.setProperty('--col', card.column);
    el.style.setProperty('--row', card.row);
    el.setAttribute('aria-label', card.name);
    el.title = card.text;
  } else {
    el.style.setProperty('--col', 0);
    el.style.setProperty('--row', 4);
    el.setAttribute('aria-label', 'Face-down card');
    el.classList.add('is-face-down');
  }
  return el;
}

// text line under a hand, such as "K♠ 7♦ · Total 17"; hidden totals show "?"
function handText(cards, total, emptyText) {
  if (cards.length === 0) return emptyText;
  const text = cards.map((card) => (card.faceUp ? card.text : '??')).join(' ');
  return `${text} · Total ${total ?? '?'}`;
}

function badge(src, alt) {
  const img = document.createElement('img');
  img.className = 'badge';
  img.src = src;
  img.alt = alt;
  return img;
}

function renderSeat(seat, index) {
  const li = document.createElement('li');
  li.className = 'seat';
  li.dataset.seat = index;

  if (seat === null) {
    li.classList.add('is-empty');
    li.innerHTML = '<p class="seat-name">Empty</p>';
    return li;
  }

  li.classList.toggle('is-you', seat.isYou);

  const header = document.createElement('div');
  header.className = 'seat-header';
  const name = document.createElement('p');
  name.className = 'seat-name';
  name.textContent = seat.name;
  header.append(name);
  if (seat.isYou) header.append(badge('./assets/badge-you.png', 'You'));
  if (seat.isHost) header.append(badge('./assets/badge-host.png', 'Host'));

  const cards = document.createElement('div');
  cards.className = 'cards';
  cards.setAttribute('aria-label', `${seat.name}'s cards`);
  cards.append(...seat.cards.map(cardElement));

  const text = document.createElement('p');
  text.className = 'hand-text';
  text.textContent = seat.waiting
    ? 'Joins next round'
    : handText(seat.cards, seat.total, 'Waiting for the deal');

  li.append(header, cards, text);
  return li;
}

function statusFor(view) {
  const you = view.seats.find((seat) => seat?.isYou);
  if (view.canDeal) return 'You are the host. Click Deal to start the round.';
  if (you?.waiting) return 'A round is under way. You will be dealt in next round.';
  if (view.dealer.cards.length > 0) return 'Cards are dealt.';
  return `Waiting for ${view.hostName ?? 'the host'} to deal.`;
}

function render(view) {
  const json = JSON.stringify(view);
  if (json === lastViewJson) return; // nothing changed since the last poll: keep the cards as they are
  lastViewJson = json;

  els.roomCode.textContent = view.code;
  const seated = view.seats.filter(Boolean).length;
  els.roomCount.textContent = `${seated} / ${view.maxPlayers} players`;

  els.dealerCards.replaceChildren(...view.dealer.cards.map(cardElement));
  els.dealerText.textContent = handText(view.dealer.cards, view.dealer.total, '');
  els.seats.replaceChildren(...view.seats.map(renderSeat));
  els.deal.disabled = !view.canDeal;
  els.status.textContent = statusFor(view);
}

// the room is gone (closed, or the server restarted): go back to the lobby
function roomClosed() {
  stopPolling();
  clearSession();
  window.dispatchEvent(new CustomEvent(LOBBY_MESSAGE, { detail: 'That room has closed. Create or join another.' }));
  window.showScreen?.('lobby');
}

async function refresh() {
  const session = getSession();
  if (!session) return;
  const res = await api('GET', `/api/rooms/${encodeURIComponent(session.code)}?playerId=${encodeURIComponent(session.playerId)}`);
  if (getSession()?.code !== session.code) return; // left while the request was out
  if (res.status === 404 || (res.ok && !res.data.you)) return roomClosed();
  if (res.ok) render(res.data);
}

function startPolling() {
  stopPolling();
  refresh();
  pollTimer = window.setInterval(refresh, POLL_MS);
}

function stopPolling() {
  if (pollTimer !== null) window.clearInterval(pollTimer);
  pollTimer = null;
  lastViewJson = null;
}

els.deal.addEventListener('click', async () => {
  const session = getSession();
  if (!session) return;
  els.deal.disabled = true;
  const res = await api('POST', `/api/rooms/${encodeURIComponent(session.code)}/deal`, { playerId: session.playerId });
  if (res.ok) render(res.data);
  else refresh();
});

// Back to title also leaves the room, freeing the seat for someone else
els.leave.addEventListener('click', () => {
  const session = getSession();
  stopPolling();
  clearSession();
  if (session) {
    api('POST', `/api/rooms/${encodeURIComponent(session.code)}/leave`, { playerId: session.playerId });
  }
});

window.addEventListener(ROOM_JOINED, startPolling);

// after a refresh, go straight back to your seat if you were in a room
if (getSession()) {
  startPolling();
  window.showScreen?.('table');
}
