// Blackjack Rooms - One Table Players Join with a Code (SCRUM-29)

import { BlackjackGame } from '../game/BlackjackGame.js';
import { Player } from '../players/Player.js';
import { GameState } from '../game/GameState.js';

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
  if (this.#game.getState() === GameState.GAME_OVER) return false;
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

  // the host deals to begin a round (SCRUM-6) after a wager is placed
  startGame(playerId) {
    return this.#game.dealInitialCards(playerId);
  }

  // place a pre-deal wager; returns { ok } or { ok: false, error }
  placeBet(playerId, amount) {
    return this.#game.placeBet(playerId, amount);
  }

  cancelBet(playerId) {
    return this.#game.cancelBet(playerId);
  }

  // hit, stand, double or split the active hand
  act(playerId, action) {
    return this.#game.act(playerId, action);
  }

  // after results, the host clears the table and players retain their chips
  nextRound(playerId) {
    return this.#game.startNextRound(playerId);
  }
  endGame(playerId) {
  return this.#game.endGame(playerId);
  }

  playAgain(playerId) {
  return this.#game.playAgain(playerId);
  }

  // everything one player's screen needs, as plain data; hidden cards are never sent
  getStateFor(viewerId) {
    const game = this.#game;
    const cashier = game.getCashier();
    const dealerHand = game.getDealer().getHand();
    const viewer = game.getPlayer(viewerId);
    const turn = game.getTurn();
    return {
      code: this.#code,
      state: game.getState(),
      maxPlayers: this.getMaxPlayers(),
      minBet: cashier.getMinBet(),
      maxBet: cashier.getMaxBet(),
      hostName: game.getPlayer(game.getHostId())?.getName() ?? null,
      you: viewer ? {
        playerId: viewer.getId(),
        seat: viewer.getSeatNumber(),
        isHost: game.isHost(viewerId),
        balance: viewer.getWallet().getBalance(),
        bet: game.getBet(viewerId),
        canBet: game.canBet(viewerId),
        inRound: game.isInRound(viewerId),
        actions: game.getActions(viewerId),
        canNextRound: game.canStartNextRound(viewerId),
      } : null,
      canDeal: game.canDeal(viewerId),
      canEndGame: game.canEndGame(viewerId),
      canPlayAgain: game.canPlayAgain(viewerId),
      finalStandings: game.getFinalStandings(),
      turn: turn ? { seat: game.getPlayer(turn.playerId).getSeatNumber(), hand: turn.handIndex } : null,
      dealer: {
        cards: dealerHand.getCards().map(cardView),
        total: dealerHand.size() === 0 || dealerHand.hasHiddenCard() ? null : dealerHand.getValue(),
      },
      seats: game.getSeats().map((player) => (player === null ? null : {
        name: player.getName(),
        isHost: game.isHost(player.getId()),
        isYou: player.getId() === viewerId,
        waiting: player.isWaitingForNextRound(),
        inRound: game.isInRound(player.getId()),
        balance: player.getWallet().getBalance(),
        bet: game.getBet(player.getId()),
        cards: player.getHand().getCards().map(cardView),
        total: handTotal(player.getHand()),
        hands: player.getHands().map((hand) => ({
          cards: hand.getCards().map(cardView),
          total: handTotal(hand),
          ...game.getHandInfo(hand),
        })),
      })),
    };
  }
}

function handTotal(hand) {
  return hand.size() === 0 ? null : hand.getValue();
}

function cardView(card) {
  if (!card.isFaceUp()) return { faceUp: false };
  const { column, row } = card.getSpritePosition();
  return { faceUp: true, text: card.toString(), name: card.getName(), column, row };
}

