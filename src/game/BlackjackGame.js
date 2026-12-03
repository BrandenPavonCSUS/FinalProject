// Blackjack Game - Table Controller

import { Deck } from '../cards/Deck.js';
import { Hand } from '../cards/Hand.js';
import { HouseFactory } from '../HouseFactory.js';
import { Player } from '../players/Player.js';
import { GameState } from './GameState.js';

export const MAX_SEATS = 5;

// one table: five seats, a dealer, a host and the deck for the current round
// invalid game choices return false and change nothing; bad inputs throw
export class BlackjackGame {
  #hostId;
  #seats;
  #dealer;
  #deckFactory;
  #deck = null;
  #state = GameState.WAITING_FOR_PLAYERS;

  // deckFactory builds a fresh shuffled deck for every deal; tests pass a stacked deck
  constructor({
    hostId,
    dealer = new HouseFactory().createDealer(new Hand()),
    deckFactory = () => Deck.shuffled(),
    maxSeats = MAX_SEATS,
  }) {
    if (typeof hostId !== 'string' || hostId.trim().length === 0) {
      throw new TypeError('A game needs the id of its host player.');
    }
    if (!Number.isInteger(maxSeats) || maxSeats < 1) {
      throw new RangeError('maxSeats must be a whole number of at least 1.');
    }
    this.#hostId = hostId;
    this.#dealer = dealer;
    this.#deckFactory = deckFactory;
    this.#seats = Array(maxSeats).fill(null);
  }

  getHostId() { return this.#hostId; }

  isHost(playerId) { return playerId === this.#hostId; }

  // hand the host role to another seated player, for example when the host leaves
  transferHost(playerId) {
    if (!this.getPlayer(playerId)) return false;
    this.#hostId = playerId;
    return true;
  }

  // a round is under way: new arrivals wait and the host cannot deal again yet
  isRoundInProgress() {
    return this.#state === GameState.PLAYER_TURNS || this.#state === GameState.DEALER_TURN;
  }

  getDealer() { return this.#dealer; }

  getState() { return this.#state; }

  // a copy of the seats: a Player or null for each one
  getSeats() { return [...this.#seats]; }

  // seated players in seat order, which is also the dealing order
  getPlayers() { return this.#seats.filter((player) => player !== null); }

  getPlayer(playerId) {
    return this.getPlayers().find((player) => player.getId() === playerId) ?? null;
  }

  // seat a player in the given seat, or the first empty one; returns the seat or -1 if full
  seatPlayer(player, seatNumber = this.#seats.indexOf(null)) {
    if (!(player instanceof Player)) throw new TypeError('Only a Player can take a seat.');
    if (this.getPlayer(player.getId())) throw new Error(`${player.getName()} is already seated.`);
    if (seatNumber === -1) return -1;
    if (!Number.isInteger(seatNumber) || seatNumber < 0 || seatNumber >= this.#seats.length) {
      throw new RangeError(`seatNumber must be from 0 through ${this.#seats.length - 1}.`);
    }
    if (this.#seats[seatNumber] !== null) return -1;
    this.#seats[seatNumber] = player;
    player.sitAt(seatNumber);
    return seatNumber;
  }

  removePlayer(playerId) {
    const player = this.getPlayer(playerId);
    if (!player) return false;
    this.#seats[player.getSeatNumber()] = null;
    player.leaveSeat();
    return true;
  }

  // only the host, with at least one seated player, before a round or after one ends
  canDeal(playerId) {
    return this.isHost(playerId)
      && this.getPlayers().length > 0
      && (this.#state === GameState.WAITING_FOR_PLAYERS || this.#state === GameState.ROUND_OVER);
  }

  // two passes around the table in seat order, then the dealer:
  // pass 1 - one face-up card each, dealer face up; pass 2 - one more each, dealer face down
  dealInitialCards(playerId) {
    if (!this.canDeal(playerId)) return false;

    const players = this.getPlayers();
    for (const player of players) {
      player.resetHand();
      player.setWaitingForNextRound(false);
    }
    this.#dealer.resetHand();
    this.#deck = this.#deckFactory();

    for (let pass = 0; pass < 2; pass++) {
      for (const player of players) player.receiveCard(this.#drawFaceUp());
      if (pass === 0) this.#dealer.receiveCard(this.#drawFaceUp());
      else this.#dealer.receiveHoleCard(this.#draw());
    }
    this.#state = GameState.PLAYER_TURNS;
    return true;
  }

  // the deck for this round (null before the first deal); the dealer draws from it in SCRUM-31
  getDeck() { return this.#deck; }

  #draw() {
    const card = this.#deck.draw();
    if (card == null) throw new Error('The deck ran out of cards while dealing.');
    return card;
  }

  #drawFaceUp() {
    const card = this.#draw();
    if (!card.isFaceUp()) card.flip();
    return card;
  }
}
