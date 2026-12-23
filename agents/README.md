# ULTRON — first agent: Opportunity Scout

This first agent runs once daily at 08:00 IST (and can be run manually). It gathers public signals from Google News RSS and Hacker News, asks Gemini to turn them into a short opportunity memo, saves the memo as a GitHub Actions artifact, and optionally sends it to Telegram.

## What it does / does not do

- Does: research public signals, score ideas, propose free validation experiments, cite source URLs, send a private report.
- Does not: guarantee income, buy anything, spend money, publish content, contact leads, or make account changes.
- It is a research assistant, not a money-making guarantee. Validate willingness to pay before building.

## One-time setup

1. Create a free Gemini API key at https://aistudio.google.com/app/apikey.
2. In this repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `GEMINI_API_KEY` = your Gemini API key.
3. Optional Telegram delivery:
   - Open https://t.me/BotFather, send `/newbot`, follow the prompts, and copy the bot token.
   - Open your new bot and press **Start** (a bot cannot initiate a private chat before you contact it).
   - Open `https://api.telegram.org/botYOUR_TOKEN/getUpdates` in your browser and find `message.chat.id` in the response. Keep the token private.
   - Add repository secrets `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
4. Optional model override: under **Settings → Secrets and variables → Actions → Variables**, add `GEMINI_MODEL` (default: `gemini-2.5-flash`).
5. Merge the pull request containing this workflow into the default branch. Scheduled workflows run from the default branch.
6. Open **Actions → ULTRON Opportunity Scout → Run workflow** for the first test. Check the run and download the `latest.md` artifact if Telegram is not configured.

## Cost and privacy

- GitHub Actions usage is free for standard runners in public repositories, subject to GitHub's usage policies.
- Gemini API has a free tier with lower limits; availability and limits can change. Check current Google AI Studio terms before relying on it.
- Telegram Bot API is free to use.
- Do not put API keys in source files, commits, logs, or chat. Store them only as GitHub Actions secrets.
- The repository is public, so never store personal/private business data in reports or source files.
