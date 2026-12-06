// SCRUM-51: fixed hands and a controllable clock exercise real turn/payout code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BlackjackGame, BotPlayer, Card, GameRoom, GameState, Hand, Player,
  RoomManager, StandOn17Strategy, Suit, Wallet,
} from '../src/index.js';

function clock() {
  let now = 0;
  let nextId = 0;
  const pending = new Map();
  return {
    schedule(fn, delay) { const id = ++nextId; pending.set(id, { fn, at: now + delay }); return id; },
    cancel(id) { pending.delete(id); },
    tick(ms) {
      now += ms;
      for (const [id, task] of [...pending]) {
        if (task.at <= now) { pending.delete(id); task.fn(); }
      }
    },
    count() { return pending.size; },
  };
}

function table(ranks, humanChips = 1000, botChips = 1000) {
  const time = clock();
  const cards = ranks.map(rank => new Card(rank, Suit.HEARTS));
  const host = new Player({ id: 'human', name: 'Sam', wallet: new Wallet(humanChips) });
  const bot = new BotPlayer({ id: 'bot', wallet: new Wallet(botChips) });
  const game = new BlackjackGame({ hostId: host.getId(), deckFactory: () => ({ draw: () => cards.shift() }) });
  const room = new GameRoom({ code: 'SOLO22', host, game, solo: true, schedule: time.schedule, cancel: time.cancel });
  game.seatPlayer(bot);
  room.prepareBots();
  assert.equal(room.placeBet('human', 10).ok, true);
  return { time, host, bot, game, room };
}

for (const [ranks, move] of [
  [['7', '7'], 'hit'], [['10', '6'], 'hit'], [['A', '5'], 'hit'],
  [['10', '7'], 'stand'], [['A', '6'], 'stand'], [['10', '10'], 'stand'],
]) {
  test(`strategy ${ranks.join('+')} chooses ${move}`, () => {
    const hand = new Hand();
    ranks.forEach(rank => hand.addCard(new Card(rank, Suit.CLUBS)));
    assert.equal(new StandOn17Strategy().decide(hand), move);
    assert.equal(new BotPlayer({ id: 'bot', hand }).decide(), move);
  });
}

test('solo creation seats a human host and exactly one bot; code cannot be joined', () => {
  const rooms = new RoomManager();
  assert.equal(rooms.createRoom('', { solo: true }).ok, false);
  const { room, player } = rooms.createRoom(' Sam ', { solo: true });
  const view = room.getStateFor(player.getId());
  assert.equal(view.solo, true);
  assert.equal(view.you.isHost, true);
  assert.equal(view.seats.length, 2);
  assert.deepEqual(view.seats.map(seat => seat.isBot), [false, true]);
  assert.equal(view.seats[1].bet, view.minBet);
  assert.equal(view.seats[1].balance, 1000 - view.minBet);
  assert.equal(rooms.joinRoom(view.code, 'Guest').ok, false);
  assert.equal(room.join(new Player({ id: 'intruder', name: 'Guest' })), false);
  assert.equal(rooms.leaveRoom(view.code, player.getId()), true);
  assert.equal(rooms.roomCount(), 0, 'bot does not keep abandoned rooms alive');
});

test('automatic turns wait 1000ms per decision, including repeated hits, without reads or clicks', () => {
  // human 18, bot 14, dealer 17; bot hits to 16 then 18, then stands.
  const { room, game, bot, time } = table(['10', '7', '10', '8', '7', '7', '2', '2']);
  room.startGame('human');
  time.tick(1000);
  assert.equal(bot.getHand().size(), 2, 'waits for human turn');
  room.act('human', 'stand');
  assert.equal(time.count(), 1);
  assert.equal(room.act('human', 'stand'), false);
  room.getStateFor('human');
  assert.equal(time.count(), 1, 'polling and rejected actions do not duplicate timers');
  time.tick(999);
  assert.equal(bot.getHand().getValue(), 14);
  time.tick(1);
  assert.equal(bot.getHand().getValue(), 16);
  time.tick(1000);
  assert.equal(bot.getHand().getValue(), 18);
  assert.equal(game.getState(), GameState.PLAYER_TURNS);
  time.tick(1000);
  assert.equal(game.getState(), GameState.ROUND_OVER);
  assert.equal(time.count(), 0);
});

for (const [ranks, result] of [
  [['10', '10', '10', '8', '8', '7'], 'WIN'],
  [['10', '10', '10', '8', '7', '8'], 'LOSE'],
  [['10', '10', '10', '8', '7', '7'], 'PUSH'],
  [['10', 'A', '10', '8', 'K', '7'], 'BLACKJACK'],
  [['10', '10', '10', '8', '6', '7', '10'], 'BUST'],
]) {
  test(`bot gets normal ${result} result and payout`, () => {
    const { room, bot, time } = table(ranks);
    room.startGame('human');
    room.act('human', 'stand');
    time.tick(1000);
    const seat = room.getStateFor('human').seats[1];
    assert.equal(seat.hands[0].result, result);
    const paid = { WIN: 20, LOSE: 0, PUSH: 10, BLACKJACK: 25, BUST: 0 }[result];
    assert.equal(bot.getWallet().getBalance(), 990 + paid);
    assert.equal(seat.hands[0].bet, 10);
  });
}

test('bot wagers the minimum once each round; human cannot control bot', () => {
  const { room, bot, time } = table(['10', '10', '10', '8', '7', '7']);
  assert.equal(room.placeBet('bot', 100).ok, false);
  assert.equal(room.cancelBet('bot'), false);
  room.prepareBots();
  assert.equal(bot.getWallet().getBalance(), 990);
  room.startGame('human');
  room.act('human', 'stand');
  assert.equal(room.act('bot', 'double'), false);
  assert.equal(room.act('bot', 'split'), false);
  assert.equal(room.act('bot', 'stand'), false);
  time.tick(1000);
  assert.equal(room.nextRound('human'), true);
  assert.equal(bot.getWallet().getBalance(), 990);
  assert.equal(room.getStateFor('human').seats[1].bet, 10);
});

test('ending and replaying keeps the bot and resets its wallet before betting', () => {
  const { room, bot, time } = table(['10', '10', '10', '8', '7', '7']);
  room.startGame('human');
  room.act('human', 'stand');
  time.tick(1000);
  assert.equal(room.endGame('human'), true);
  assert.equal(room.playAgain('human'), true);
  assert.equal(bot.getWallet().getBalance(), 990);
  assert.equal(room.getStateFor('human').seats[1].bet, 10);
});

test('disposing a solo table cancels pending bot work', () => {
  const { room, bot, time } = table(['10', '7', '10', '8', '7', '7', '2']);
  room.startGame('human');
  room.act('human', 'stand');
  room.dispose();
  time.tick(1000);
  assert.equal(bot.getHand().size(), 2);
  assert.equal(time.count(), 0);
});

test('human bankruptcy ends a game even when its real bot has chips', () => {
  const { room, game, bot, time } = table(['10', '10', '10', '6', '8', '9'], 10);
  room.startGame('human');
  room.act('human', 'stand');
  time.tick(1000);
  assert.equal(game.getState(), GameState.GAME_OVER);
  assert.ok(bot.getWallet().getBalance() > 0);
});

test('a bot below the minimum sits out without overdrawing its wallet', () => {
  const { room, bot, time } = table(['10', '10', '8', '7'], 1000, 0);
  assert.equal(room.getStateFor('human').seats[1].bet, 0);
  room.startGame('human');
  room.act('human', 'stand');
  assert.equal(bot.getWallet().getBalance(), 0);
  assert.equal(time.count(), 0);
});
