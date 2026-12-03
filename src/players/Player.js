// Blackjack Players - Seated Player

import { Participant } from '../dealer/Participant.js';
import { Hand } from '../cards/Hand.js';
import { Wallet } from '../money/Wallet.js';

export const STARTING_CHIPS = 1000;

// a person at the table: a name, a seat, a chip Wallet and a Hand
// BotPlayer (SCRUM-51) can extend this class
export class Player extends Participant {
  #id;
  #wallet;
  #seatNumber = null;
  #waitingForNextRound = false;

  constructor({ id, name, wallet = new Wallet(STARTING_CHIPS), hand = new Hand() }) {
    super(name, hand);
    if (typeof id !== 'string' || id.trim().length === 0) {
      throw new TypeError('Give each player a non-empty id.');
    }
    if (!(wallet instanceof Wallet)) throw new TypeError('A Player needs a Wallet.');
    this.#id = id;
    this.#wallet = wallet;
  }

  getId() { return this.#id; }

  getWallet() { return this.#wallet; }

  // 0-based seat index, or null when not seated; BlackjackGame sets this
  getSeatNumber() { return this.#seatNumber; }

  sitAt(seatNumber) { this.#seatNumber = seatNumber; }

  leaveSeat() { this.#seatNumber = null; }

  // true for someone who joined during a round; they sit out until the next deal (SCRUM-29)
  isWaitingForNextRound() { return this.#waitingForNextRound; }

  setWaitingForNextRound(waiting) { this.#waitingForNextRound = waiting === true; }

  // a bust or 21 ends the turn; Stand is added with turn order in SCRUM-30
  isTurnOver() {
    const hand = this.getHand();
    return hand.isBust() || hand.getValue() === 21;
  }
}
