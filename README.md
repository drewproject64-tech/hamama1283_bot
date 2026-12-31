# Hamama1283

[Open @hamama1283_bot](https://t.me/hamama1283_bot) in a private Telegram chat after deployment. Tap Start and choose one of three games. Type answers directly into the chat.

| Game | How to play | Command |
| --- | --- | --- |
| Word Scramble | Solve three clues, with two attempts per word and a first-letter hint. | /words |
| Quick Math | Answer one addition, one subtraction and one multiplication question. | /math |
| Guess the Number | Find an integer from 1 to 50 in six guesses using higher and lower hints. | /guess |

Use /help for instructions, /stop to clear a game, /privacy for data handling or /start for the menu. The three buttons stay available between turns. Selecting another game replaces the current round.

## Run one copy

1. In [BotFather](https://t.me/BotFather), select @hamama1283_bot under /mybots or register it with /newbot if available. Keep its API token private.
2. Use Node.js 24. No external packages are required. Run `npm test` without a token.
3. Set `BOT_TOKEN` in your host's secret environment settings. Never add the token to GitHub. For local use in Bash, enter it at the hidden prompt below.
4. Start a single process with `npm start`. Stop any local copy before starting a hosted worker. An existing webhook must be disconnected deliberately by its owner before polling.

```bash
read -rs -p 'Bot token > ' BOT_TOKEN
export BOT_TOKEN
npm start
unset BOT_TOKEN
```

### Render

The optional [Blueprint](https://dashboard.render.com/blueprints) in this repository defines one paid background worker. Review the displayed cost before provisioning it. Select the repository and main branch, enter BOT_TOKEN privately when prompted and deploy. For manual setup, select Background Worker, Node, build command `npm test`, start command `npm start` and set NODE_VERSION to 24. Use only one of these methods.

## Profile and game data

The bot checks its username and webhook before updating the default name, About, Description and command list. Edit NAME, ABOUT and DESCRIPTION in bot.js. Existing language-specific overrides can be reviewed in BotFather. The bot uploads avatar.jpg only if Telegram reports no profile photo. Profile errors produce warnings so players can still use the bot. If synchronization is rate limited, check the fields in BotFather and retry after the cooldown.

Each private chat has its own in-memory game. Games expire after 30 minutes of inactivity and are discarded on restart. The program has no database and does not log answers or tokens. Telegram manages its own chat history.

## Before submitting a search ad

- Verify the profile image, About and Description on the live bot. Check for startup warnings.
- On Telegram mobile and desktop, open the destination, press Start, play each game through its final result, then try /help and /stop.
- Use a relevant search term such as **word scramble**, **math quiz** or **guess the number**. For a game-specific entry point, test [words](https://t.me/hamama1283_bot?start=words), [math](https://t.me/hamama1283_bot?start=math) or [guess](https://t.me/hamama1283_bot?start=guess).
- Suggested copy if the placement offers a text field — Play Word Scramble, Quick Math and Guess the Number with Hamama1283. Choose a game and type your answers in Telegram.
- Review [Telegram’s ad guidelines](https://ads.telegram.org/guidelines). Keep the advertised games available and consistent with the profile. Telegram makes the approval decision.
