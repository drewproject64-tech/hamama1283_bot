import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { games, play, start } from './games.js';

export const USERNAME = 'hamama1283_bot';
export const NAME = 'Hamama1283';
export const ABOUT = 'Play Word Scramble, Quick Math and Guess the Number in Telegram. Choose a game and type your answers.';
export const DESCRIPTION = 'Play three short games with Hamama1283. Unscramble words with clues, solve three math puzzles or find a hidden number in six guesses. Tap Start, choose a game and type your answers here in the chat.';

const welcome = 'Welcome to ' + NAME + '!\n\nWord Scramble — solve three words with clues.\nQuick Math — answer three math questions.\nGuess the Number — find my number in six guesses.\n\nChoose a game below, then type your answers.';
const commands = [
  { command: 'start', description: 'Choose a game' },
  ...Object.entries(games).map(([command, name]) => ({ command, description: 'Play ' + name })),
  { command: 'help', description: 'Read the rules and controls' },
  { command: 'stop', description: 'End this round' },
  { command: 'privacy', description: 'How game data is handled' },
];
export const keyboard = {
  keyboard: Object.values(games).map(text => [{ text }]),
  resize_keyboard: true,
  is_persistent: true,
  input_field_placeholder: 'Choose a game or type an answer',
};

export function respond(state, message) {
  const input = message?.trim() || '';
  const [first, parameter] = input.toLowerCase().split(/\s+/, 2);
  const command = first.startsWith('/') ? first.split('@')[0].slice(1) : '';
  const selection = command === 'start' ? parameter : command;
  if (Object.hasOwn(games, selection)) return start(selection);
  const label = Object.keys(games).find(key => games[key].toLowerCase() === input.toLowerCase());
  if (label) return start(label);
  if (command === 'start') return { text: welcome };
  if (command === 'stop') return { text: 'Round closed. Pick a game whenever you’re ready.' };
  if (command === 'privacy') {
    return { state, text: 'The bot keeps your chat ID and current game progress in memory while you play. It clears them when the game ends, on /stop or after 30 minutes of inactivity. It does not save your messages to a database. Telegram handles chat history.' };
  }
  if (command === 'help') {
    return { state, text: welcome + '\n\nEach word has two tries. Each math question has one. Guess a whole number from 1 to 50 and follow the hints.\n\nUse /words, /math or /guess to start over, or /stop to end a game.' };
  }
  if (first.startsWith('/')) return { state, text: 'Use /words, /math or /guess to play. See /help for the rules.' };
  if (!state) return { text: welcome };
  if (!input) return { state, text: 'Type your answer as a text message. Your turn is still open.' };
  return play(state, input);
}

const lifetime = 30 * 60 * 1000;
export function createHandler(api) {
  const sessions = new Map();
  function expire(now = Date.now()) {
    for (const [id, entry] of sessions) if (entry.until <= now) sessions.delete(id);
  }
  async function handle(update) {
    const m = update.message;
    if (m?.chat?.type !== 'private' || m.from?.is_bot) return;
    const id = m.chat.id;
    const session = sessions.get(id);
    const current = session?.until > Date.now() ? session.state : undefined;
    const result = respond(current, m.text);
    await api('sendMessage', { chat_id: id, text: result.text, reply_markup: keyboard });
    if (result.state) sessions.set(id, { state: result.state, until: Date.now() + lifetime });
    else sessions.delete(id);
  }
  return { handle, expire };
}

export function telegram(token, signal) {
  return async (method, params = {}) => {
    const multipart = params instanceof FormData;
    const timeout = AbortSignal.timeout(method === 'getUpdates' ? 45000 : 12000);
    const response = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'POST',
      redirect: 'error',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: multipart ? {} : { 'Content-Type': 'application/json' },
      body: multipart ? params : JSON.stringify(params),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      const error = new Error(method + ' failed');
      error.status = data.error_code || response.status;
      error.retryAfter = data.parameters?.retry_after;
      throw error;
    }
    return data.result;
  };
}

export async function verify(api) {
  const me = await api('getMe');
  if (me.username?.toLowerCase() !== USERNAME) throw new Error('BOT_TOKEN belongs to a different bot. Check @' + USERNAME + ' in BotFather.');
  if ((await api('getWebhookInfo')).url) throw new Error('A webhook is active. Stop the existing integration before using polling.');
  return me;
}

export async function syncProfile(api, me) {
  const fields = [
    ['Name', 'name', NAME],
    ['ShortDescription', 'short_description', ABOUT],
    ['Description', 'description', DESCRIPTION],
    ['Commands', 'commands', commands],
  ];
  const synchronize = async (field, task) => {
    try {
      await task();
    } catch (e) {
      console.warn('Profile sync skipped for ' + field + ' (' + (e.status || 'connection or file error') + '). Check the profile before advertising.');
    }
  };
  for (const [method, key, value] of fields) {
    await synchronize(method, async () => {
      const data = await api('getMy' + method);
      const current = key === 'commands' ? data : data[key];
      if (JSON.stringify(current) !== JSON.stringify(value)) await api('setMy' + method, { [key]: value });
    });
  }
  await synchronize('photo', async () => {
    const photos = await api('getUserProfilePhotos', { user_id: me.id, limit: 1 });
    if (photos.total_count !== 0) return;
    const form = new FormData();
    form.set('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
    const bytes = await readFile(new URL('./avatar.jpg', import.meta.url));
    form.set('avatar', new Blob([bytes], { type: 'image/jpeg' }), 'avatar.jpg');
    await api('setMyProfilePhoto', form);
  });
}

async function main() {
  const token = process.env.BOT_TOKEN?.trim();
  if (!token) throw new Error('Set BOT_TOKEN privately in your hosting environment.');
  const controller = new AbortController();
  const { signal } = controller;
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => controller.abort());
  const api = telegram(token, signal);
  const me = await verify(api);
  await syncProfile(api, me);
  const { handle, expire } = createHandler(api);
  const cleanup = setInterval(expire, 60000);
  cleanup.unref();
  let offset = 0;
  let delay = 1;
  console.log('Polling @' + USERNAME);
  while (!signal.aborted) {
    try {
      const updates = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
      for (const update of updates) {
        try {
          await handle(update);
        } catch (e) {
          // A blocked bot or an unavailable chat should not stall other games.
          if (![400, 403].includes(e.status)) throw e;
          console.warn('Could not deliver one reply (' + e.status + ').');
        }
        offset = update.update_id + 1;
      }
      delay = 1;
    } catch (e) {
      if (signal.aborted) break;
      if (e.status === 401) throw new Error('Telegram rejected BOT_TOKEN.');
      if (e.status === 409) throw new Error('Polling conflict. Run only one worker for this bot.');
      const seconds = e.retryAfter || delay;
      console.warn('Telegram connection interrupted. Retrying in ' + seconds + 's.');
      await sleep(seconds * 1000, undefined, { signal }).catch(() => {});
      delay = Math.min(delay * 2, 30);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(e => {
    // Keep request URLs and secret tokens out of logs.
    const safe = ['BOT_TOKEN ', 'Set BOT_TOKEN ', 'A webhook ', 'Telegram rejected ', 'Polling conflict.'];
    console.error(safe.some(prefix => e.message.startsWith(prefix)) ? e.message : 'Startup failed. Check the connection and BOT_TOKEN for @' + USERNAME + '.');
    process.exitCode = 1;
  });
}
