// Blackjack Game - Round Phases

export const GameState = Object.freeze({
  WAITING_FOR_PLAYERS: 'WAITING_FOR_PLAYERS', // before the first deal
  PLAYER_TURNS: 'PLAYER_TURNS',               // cards are dealt; players act (SCRUM-30)
  DEALER_TURN: 'DEALER_TURN',                 // the dealer draws (SCRUM-31)
  ROUND_OVER: 'ROUND_OVER',                   // results shown; the host may deal again
});
