import { randomInt } from 'node:crypto';

export const games = {
  words: 'Word Scramble',
  math: 'Quick Math',
  guess: 'Guess the Number',
};

const puzzles = [
  ['piano', 'It has keys and strings.'],
  ['panda', 'A bear with a taste for bamboo.'],
  ['zebra', 'A striped relative of the horse.'],
  ['cloud', 'It can bring rain.'],
  ['lemon', 'A sour yellow fruit.'],
  ['beach', 'Where sand meets waves.'],
  ['clock', 'Its hands tell time.'],
  ['bread', 'Slice it to make toast.'],
  ['honey', 'Bees make it.'],
  ['shark', 'A fish with rows of teeth.'],
  ['bridge', 'A way across a river.'],
  ['candle', 'It gets shorter as it burns.'],
  ['basket', 'A woven container.'],
  ['rocket', 'A ride into space.'],
  ['planet', 'Earth is one.'],
  ['guitar', 'An instrument you strum.'],
  ['pepper', 'A companion to salt.'],
  ['parrot', 'A bird that can copy your voice.'],
  ['turtle', 'A reptile with a shell.'],
  ['pencil', 'A writing tool you can sharpen.'],
  ['compass', 'Its needle points north.'],
  ['popcorn', 'A movie snack made with kernels.'],
  ['rainbow', 'An arc of colors after rain.'],
  ['volcano', 'A mountain that can erupt.'],
  ['penguin', 'A bird that swims but cannot fly.'],
  ['library', 'A place to borrow books.'],
  ['balloon', 'Fill it with air and tie a knot.'],
  ['giraffe', 'A tall animal with a very long neck.'],
  ['lantern', 'A portable light with a handle.'],
  ['blanket', 'A warm cover for a bed.'],
];

function scramble(word) {
  const letters = [...word];
  for (let i = letters.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  const mixed = letters.join('');
  return (mixed === word ? word.slice(1) + word[0] : mixed).toUpperCase();
}

function question(kind, round) {
  if (kind === 'words') {
    const [answer, clue] = puzzles[10 * round + randomInt(10)];
    return { answer, prompt: scramble(answer), clue, tries: 2 };
  }
  const a = randomInt(11, 40);
  const b = randomInt(2, 11);
  if (round === 0) return { answer: a + b, prompt: a + ' + ' + b };
  if (round === 1) return { answer: a - b, prompt: a + ' − ' + b };
  const c = randomInt(3, 13);
  return { answer: c * b, prompt: c + ' × ' + b };
}

function show(s) {
  const heading = games[s.kind] + ' · ' + (s.round + 1) + '/3\n\n';
  if (s.kind === 'words') {
    return heading + s.prompt + '\n' + s.clue + '\n\nUnscramble the letters. You have two tries.';
  }
  return heading + s.prompt + ' = ?\n\nType your answer.';
}

export function start(kind) {
  if (kind === 'guess') {
    const state = { kind, answer: randomInt(1, 51), low: 1, high: 50, tries: 6 };
    return { state, text: 'Guess the Number\n\nI picked a number from 1 to 50. You have six guesses. I’ll tell you whether to go higher or lower.\n\nSend your first guess.' };
  }
  const state = { kind, round: 0, score: 0, ...question(kind, 0) };
  return { state, text: show(state) };
}

function finish(text) {
  return { text: text + '\n\nPick a game to play again.' };
}

function guess(s, number) {
  if (number < s.low || number > s.high) {
    const range = s.low === s.high ? 'Only ' + s.low + ' is left.' : 'Try ' + s.low + ' to ' + s.high + '.';
    return { state: s, text: range + ' This guess didn’t count.' };
  }
  if (number === s.answer) {
    const used = 7 - s.tries;
    return finish('You found ' + number + ' in ' + used + (used === 1 ? ' guess!' : ' guesses!'));
  }
  if (s.tries === 1) return finish('Out of guesses. My number was ' + s.answer + '.');
  const higher = number < s.answer;
  const low = higher ? number + 1 : s.low;
  const high = higher ? s.high : number - 1;
  const tries = s.tries - 1;
  const range = low === high ? 'Only ' + low + ' is left.' : 'Try ' + low + ' to ' + high + '.';
  return {
    state: { ...s, low, high, tries },
    text: (higher ? 'Higher! ' : 'Lower! ') + range + '\n' + tries + (tries === 1 ? ' guess left.' : ' guesses left.'),
  };
}

export function play(s, input) {
  const words = s.kind === 'words';
  const raw = input.trim().toLowerCase();
  if (words && !/^[a-z]+$/.test(raw)) return { state: s, text: 'Send one English word using the scrambled letters.' };
  if (!words && !/^-?\d{1,6}$/.test(raw)) return { state: s, text: 'Send a whole number using digits.' };
  if (s.kind === 'guess') return guess(s, Number(raw));
  const correct = words ? raw === s.answer : Number(raw) === s.answer;
  if (words && !correct && s.tries > 1) {
    return {
      state: { ...s, tries: 1 },
      text: 'One more try. The word starts with ' + s.answer[0].toUpperCase() + '.\n\n' + s.prompt + '\n' + s.clue,
    };
  }
  const score = s.score + Number(correct);
  const result = (correct ? 'Correct! ' : 'The answer was ') + String(s.answer).toUpperCase() + '.';
  const round = s.round + 1;
  if (round === 3) return finish(result + '\n\n' + games[s.kind] + ' score · ' + score + '/3');
  const state = { kind: s.kind, round, score, ...question(s.kind, round) };
  return { state, text: result + '\n\n' + show(state) };
}
