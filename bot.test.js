import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ABOUT, DESCRIPTION, NAME, USERNAME, keyboard, respond, verify, syncProfile, createHandler, telegram } from './bot.js';

const begin = text => respond(undefined, text);
const me = { username: USERNAME, id: 42 };

test('profile text fits Telegram and matches exactly three working buttons', () => {
  assert.ok(ABOUT.length <= 120 && DESCRIPTION.length <= 512);
  const labels = keyboard.keyboard.flat().map(b => b.text);
  assert.deepEqual(labels, ['Word Scramble', 'Quick Math', 'Guess the Number']);
  for (const label of labels) {
    assert.ok(ABOUT.includes(label));
    assert.ok(begin('/start').text.includes(label));
    assert.ok(begin(label).state);
  }
});

test('start links and direct commands open the intended game', () => {
  for (const game of ['words', 'math', 'guess']) {
    for (const cmd of ['/start ' + game, '/' + game, '/' + game + '@' + USERNAME]) {
      assert.equal(begin(cmd).state.kind, game);
    }
  }
  assert.ok(begin('/start campaign').text.includes(NAME));
});

test('word clues, shuffled letters, retries and scoring', () => {
  for (let i = 0; i < 80; i++) {
    let result = begin('/words');
    for (let n = 0; n < 3; n++) {
      const s = result.state;
      assert.notEqual(s.answer.toUpperCase(), s.prompt);
      assert.deepEqual([...s.answer.toUpperCase()].sort(), [...s.prompt].sort());
      assert.equal(respond(s, '123').state, s);
      const retry = respond(s, 'oops');
      assert.equal(retry.state.tries, 1);
      assert.ok(retry.text.includes(s.clue));
      result = respond(retry.state, n === 1 ? 'oops' : s.answer.toUpperCase());
    }
    assert.match(result.text, /score · 2\/3/);
    assert.equal(result.state, undefined);
  }
});

test('math answers solve the displayed problems without consuming invalid attempts', () => {
  let result = begin('/math');
  for (const op of ['+', '−', '×']) {
    const [a, symbol, b] = result.state.prompt.split(' ');
    assert.equal(symbol, op);
    assert.equal(respond(result.state, '9.6').state, result.state);
    const answer = { '+': +a + +b, '−': a - b, '×': a * b }[op];
    result = respond(result.state, String(answer));
  }
  assert.ok(!result.state);
  assert.match(result.text, /score · 3\/3/);
});

test('all 50 targets can be solved within six guesses', () => {
  for (let answer = 1; answer <= 50; answer++) {
    let s = { ...begin('/guess').state, answer };
    for (let n = 0; n < 6; n++) {
      const mid = Math.floor((s.low + s.high) / 2);
      const result = respond(s, String(mid));
      s = result.state;
      if (!s) {
        assert.match(result.text, /You found/);
        break;
      }
      assert.ok(s.low <= answer && s.high >= answer);
    }
    assert.ok(!s);
  }
});

test('out-of-range and repeated guesses cost nothing, sixth miss ends play', () => {
  let s = { ...begin('/guess').state, answer: 50 };
  for (let i = 1; i <= 5; i++) {
    assert.equal(respond(s, String(i - 1)).state, s);
    s = respond(s, String(i)).state;
  }
  assert.equal(s.tries, 1);
  assert.match(respond(s, '6').text, /was 50/);
});

test('help, non-text, privacy and unknown commands preserve progress, stop clears it', () => {
  const s = begin('/words').state;
  for (const cmd of ['/help', undefined, '/privacy', '/unknown']) assert.equal(respond(s, cmd).state, s);
  assert.equal(respond(s, '/stop').state, undefined);
  assert.equal(respond(s, '/start').state, undefined);
  assert.equal(respond(s, 'Quick Math').state.kind, 'math');
});

test('private chat sessions are isolated, expire, and ignore group updates', async () => {
  const replies = [];
  const { handle, expire } = createHandler(async (method, params) => {
    assert.equal(method, 'sendMessage');
    assert.deepEqual(params.reply_markup, keyboard);
    replies.push(params.text);
  });
  const send = (id, text, type = 'private') => handle({ message: { chat: { id, type }, text } });
  await send(1, '/words');
  await send(2, '/math');
  await send(3, '/guess', 'group');
  assert.equal(replies.length, 2);
  await send(1, 'nope');
  assert.match(replies.at(-1), /One more/);
  await send(2, '1');
  assert.match(replies.at(-1), /Quick Math · 2/);
  expire(Date.now() + 31 * 60000);
  await send(2, '1');
  assert.match(replies.at(-1), /Welcome/);
});

test('reject the wrong bot and protect existing webhooks', async () => {
  await assert.rejects(verify(async () => ({ username: 'other' })), /different bot/);
  await assert.rejects(verify(async method => method === 'getMe' ? me : { url: 'busy' }), /webhook/);
  assert.equal(await verify(async method => method === 'getMe' ? me : { url: '' }), me);
});

test('first launch sets profile and JPEG, next launch needs no writes', async () => {
  const fields = new Map();
  const api = async (method, params) => {
    if (method === 'getUserProfilePhotos') return { total_count: Number(fields.has('ProfilePhoto')) };
    const key = method.slice(5);
    if (method.startsWith('getMy')) return fields.get(key) ?? {};
    assert.ok(!fields.has(key), 'unexpected duplicate profile update');
    fields.set(key, key === 'Commands' ? params.commands : params);
  };
  await syncProfile(api, me);
  assert.equal(fields.get('Name').name, NAME);
  assert.equal(fields.get('ShortDescription').short_description, ABOUT);
  assert.equal(fields.get('Description').description, DESCRIPTION);
  assert.equal(fields.get('Commands').length, 7);
  const form = fields.get('ProfilePhoto');
  assert.equal(JSON.parse(form.get('photo')).photo, 'attach://avatar');
  assert.equal(form.get('avatar').type, 'image/jpeg');
  assert.equal((await form.get('avatar').bytes())[0], 255);
  const writes = [];
  await syncProfile(async (m, p) => {
    if (m.startsWith('set')) writes.push(m);
    return api(m, p);
  }, me);
  assert.deepEqual(writes, []);
});

test('rate limit metadata is preserved without exposing the token', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    ok: false, error_code: 429, parameters: { retry_after: 50 },
  }, { status: 429 }));
  await assert.rejects(telegram('dummy')('getUpdates'), e =>
    e.status === 429 && e.retryAfter === 50 && !e.message.includes('dummy'));
});
