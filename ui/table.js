// Blackjack UI - Game Table (SCRUM-6: See a Dealt Hand)
// Shows the dealer, five seats and the Deal button, using the real game classes.
// Rooms arrive with SCRUM-29; until then the table is filled with sample players.
// Add ?as=jay to the address to view the table as a player who is not the host.

import { BlackjackGame, Player } from '../src/index.js';

const SAMPLE_PLAYERS = [
  { id: 'jay', name: 'Jay', seat: 0 },
  { id: 'sam', name: 'Sam', seat: 2 },
  { id: 'taylor', name: 'Taylor', seat: 4 },
];
const HOST_ID = 'sam';

const viewerId = new URLSearchParams(window.location.search).get('as') ?? HOST_ID;

const game = new BlackjackGame({ hostId: HOST_ID });
for (const { id, name, seat } of SAMPLE_PLAYERS) {
  game.seatPlayer(new Player({ id, name }), seat);
}

const els = {
  dealerCards: document.querySelector('#dealer-cards'),
  dealerText: document.querySelector('#dealer-text'),
  seats: document.querySelector('#seats'),
  deal: document.querySelector('[data-action="deal"]'),
  status: document.querySelector('#table-status'),
};

// one card sprite from ui/assets/cards.png; face-down cards show the blue back
function cardElement(card) {
  const el = document.createElement('span');
  el.className = 'card';
  el.setAttribute('role', 'img');
  if (card.isFaceUp()) {
    const { column, row } = card.getSpritePosition();
    el.style.setProperty('--col', column);
    el.style.setProperty('--row', row);
    el.setAttribute('aria-label', card.getName());
    el.title = card.toString();
  } else {
    el.style.setProperty('--col', 0);
    el.style.setProperty('--row', 4);
    el.setAttribute('aria-label', 'Face-down card');
    el.classList.add('is-face-down');
  }
  return el;
}

// text line under a hand, such as "K♠ 7♦ · Total 17"; hidden totals show "?"
function handText(hand, hideTotal) {
  if (hand.size() === 0) return 'Waiting for the deal';
  return `${hand.toString()} · Total ${hideTotal ? '?' : hand.getValue()}`;
}

function badge(src, alt) {
  const img = document.createElement('img');
  img.className = 'badge';
  img.src = src;
  img.alt = alt;
  return img;
}

function renderSeat(player, index) {
  const li = document.createElement('li');
  li.className = 'seat';
  li.dataset.seat = index;

  if (player === null) {
    li.classList.add('is-empty');
    li.innerHTML = '<p class="seat-name">Empty</p>';
    return li;
  }

  const isViewer = player.getId() === viewerId;
  li.classList.toggle('is-you', isViewer);

  const header = document.createElement('div');
  header.className = 'seat-header';
  const name = document.createElement('p');
  name.className = 'seat-name';
  name.textContent = player.getName();
  header.append(name);
  if (isViewer) header.append(badge('./assets/badge-you.png', 'You'));
  if (game.isHost(player.getId())) header.append(badge('./assets/badge-host.png', 'Host'));

  const cards = document.createElement('div');
  cards.className = 'cards';
  cards.setAttribute('aria-label', `${player.getName()}'s cards`);
  for (const card of player.getHand().getCards()) cards.append(cardElement(card));

  const text = document.createElement('p');
  text.className = 'hand-text';
  text.textContent = handText(player.getHand(), false);

  li.append(header, cards, text);
  return li;
}

function render() {
  const dealerHand = game.getDealer().getHand();
  els.dealerCards.replaceChildren(...dealerHand.getCards().map(cardElement));
  els.dealerText.textContent = handText(dealerHand, dealerHand.hasHiddenCard());

  els.seats.replaceChildren(...game.getSeats().map(renderSeat));

  const canDeal = game.canDeal(viewerId);
  els.deal.disabled = !canDeal;
  if (canDeal) {
    els.status.textContent = 'You are the host. Click Deal to start the round.';
  } else if (dealerHand.size() > 0) {
    els.status.textContent = 'Cards are dealt.';
  } else {
    const host = game.getPlayer(game.getHostId());
    els.status.textContent = `Waiting for ${host ? host.getName() : 'the host'} to deal.`;
  }
}

els.deal.addEventListener('click', () => {
  if (game.dealInitialCards(viewerId)) render();
});

render();
