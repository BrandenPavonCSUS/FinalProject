// Blackjack Rooms - One Table Players Join with a Code (SCRUM-29)

import { BlackjackGame } from '../game/BlackjackGame.js';
import { Player } from '../players/Player.js';

// a room wraps one BlackjackGame; whoever creates it is the host
export class GameRoom {
  #code;
  #game;

  constructor({ code, host, game = new BlackjackGame({ hostId: host?.getId?.() }) }) {
    if (typeof code !== 'string' || code.length === 0) throw new TypeError('A room needs a code.');
    if (!(host instanceof Player)) throw new TypeError('A room needs a host Player.');
    this.#code = code;
    this.#game = game;
    this.#game.seatPlayer(host);
  }

  getRoomCode() { return this.#code; }

  getGame() { return this.#game; }

  getHostId() { return this.#game.getHostId(); }

  getMaxPlayers() { return this.#game.getSeats().length; }

  getPlayers() { return this.#game.getPlayers(); }

  isFull() { return this.getPlayers().length >= this.getMaxPlayers(); }

  isEmpty() { return this.getPlayers().length === 0; }

  // seat a player in the next empty seat; returns false when the room is full
  // someone who arrives during a round waits for the next deal
  join(player) {
    if (this.isFull()) return false;
    if (this.#game.seatPlayer(player) === -1) return false;
    player.setWaitingForNextRound(this.#game.isRoundInProgress());
    return true;
  }

  // free the seat; if the host leaves, the next seated player becomes host
  leave(playerId) {
    const wasHost = this.#game.isHost(playerId);
    if (!this.#game.removePlayer(playerId)) return false;
    const [next] = this.getPlayers();
    if (wasHost && next) this.#game.transferHost(next.getId());
    return true;
  }

  // the host starts a round by dealing (SCRUM-6)
  startGame(playerId) {
    return this.#game.dealInitialCards(playerId);
  }

  // everything one player's screen needs, as plain data; hidden cards are never sent
  getStateFor(viewerId) {
    const game = this.#game;
    const dealerHand = game.getDealer().getHand();
    const viewer = game.getPlayer(viewerId);
    return {
      code: this.#code,
      state: game.getState(),
      maxPlayers: this.getMaxPlayers(),
      hostName: game.getPlayer(game.getHostId())?.getName() ?? null,
      you: viewer ? { playerId: viewer.getId(), seat: viewer.getSeatNumber(), isHost: game.isHost(viewerId) } : null,
      canDeal: game.canDeal(viewerId),
      dealer: {
        cards: dealerHand.getCards().map(cardView),
        total: dealerHand.size() === 0 || dealerHand.hasHiddenCard() ? null : dealerHand.getValue(),
      },
      seats: game.getSeats().map((player) => (player === null ? null : {
        name: player.getName(),
        isHost: game.isHost(player.getId()),
        isYou: player.getId() === viewerId,
        waiting: player.isWaitingForNextRound(),
        cards: player.getHand().getCards().map(cardView),
        total: player.getHand().size() === 0 ? null : player.getHand().getValue(),
      })),
    };
  }
}

function cardView(card) {
  if (!card.isFaceUp()) return { faceUp: false };
  const { column, row } = card.getSpritePosition();
  return { faceUp: true, text: card.toString(), name: card.getName(), column, row };
}

