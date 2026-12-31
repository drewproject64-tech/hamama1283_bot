// Local conversation fixture. No Telegram client, credentials or outgoing links.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NAME, USERNAME } from '../bot.js';

const intro = [
  'אם הגעתם לכאן תהיו בטוחים שהגעתם לתחנה האחרונה שלכם לעולמי עולמים ❤️‍🔥',
  'תכירו את הקבוע החדש שלכם 💚!',
];
const action = { text: 'להזמנות ומענה', callback_data: 'preview_only' };

function preview(event) {
  if (event.message?.chat?.type === 'private' && event.message.text === '/start') {
    return {
      title: NAME,
      direction: 'rtl',
      text: [...intro, 'זוהי תצוגה מקדימה בלבד.', 'לבדיקת הכפתור לחצו 👇'].join('\n\n'),
      reply_markup: { inline_keyboard: [[action]] },
    };
  }
  if (event.callback_query?.data === action.callback_data) {
    return { notice: 'הבדיקה הצליחה. לא נשלחה הזמנה.' };
  }
  return null;
}

const welcome = preview({ message: { chat: { type: 'private' }, text: '/start' } });
test('Hebrew private /start preview uses the existing bot name', () => {
  assert.equal(welcome.title, 'Hamama1283');
  assert.equal(USERNAME, 'hamama1283_bot');
  assert.equal(welcome.direction, 'rtl');
  assert.match(welcome.text, /^אם הגעתם לכאן/);
  assert.ok(welcome.text.includes('💚'));
});
test('exactly one button, with no external URL or game menu', () => {
  assert.deepEqual(welcome.reply_markup, { inline_keyboard: [[{
    text: 'להזמנות ומענה', callback_data: 'preview_only',
  }]] });
  assert.doesNotMatch(JSON.stringify(welcome), /https?:|t\.me|Word Scramble|Quick Math|Guess the Number/);
});
test('tapping the preview button only returns a Hebrew acknowledgement', () => {
  const button = welcome.reply_markup.inline_keyboard[0][0];
  assert.deepEqual(preview({ callback_query: { data: button.callback_data } }),
    { notice: 'הבדיקה הצליחה. לא נשלחה הזמנה.' });
});
test('no group replies or game commands in the preview', () => {
  for (const text of ['/math', '/words', '/guess', 'hello']) {
    assert.equal(preview({ message: { chat: { type: 'private' }, text } }), null);
  }
  assert.equal(preview({ message: { chat: { type: 'group' }, text: '/start' } }), null);
  assert.equal(preview({ callback_query: { data: 'unknown' } }), null);
});
