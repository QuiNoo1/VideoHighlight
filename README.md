# Ssemble AI — No-Timeline AI Video Clipping & Social Scheduling SaaS

Full-stack SaaS web application modeled after **Ssemble.com**, built with Next.js 15 (App Router), TypeScript, Tailwind CSS, Framer Motion, Prisma ORM (PostgreSQL), and a non-blocking async AI + FFmpeg media pipeline.

## Quick Start

```bash
npm install
npx prisma generate
npm run dev
```

Open `http://localhost:3000`. All core workflows (YouTube/Twitch URL ingest, local file upload, async background job polling, Virality Score ranking, word-by-word caption editing & translation, AI Hook regeneration, Split-Screen Gameplay mode, Brand Kit, HD MP4 export, Social Calendar, and Credit Billing) work out-of-the-box in Interactive Demo Mode without requiring API keys.

## Production Environment Variables

Copy `.env.example` to `.env` and fill in your credentials to switch any subsystem from Demo Mode to Live Mode:

- `DATABASE_URL` — PostgreSQL / Supabase connection string (run `npx prisma db push`)
- `OPENAI_API_KEY` / `GEMINI_API_KEY` — Whisper transcription, viral scoring, hooks, translation & social copy
- `REDIS_URL` — BullMQ distributed job worker queue
- `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` — Cloudflare R2 / AWS S3 storage
- `STRIPE_SECRET_KEY` — Live Stripe subscription & credit top-up checkout
- `FFMPEG_PATH` / `YTDLP_PATH` — Local or worker media rendering binaries
