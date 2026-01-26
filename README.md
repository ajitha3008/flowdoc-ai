# FlowDoc AI

A web application that generates documentation from screen recordings using AI.

## Features

- **Screen Recording**: Record your screen directly in the browser
- **Video Upload**: Upload existing MP4, WebM, or MOV files
- **AI-Powered**: Uses Claude AI to analyze frames and generate documentation
- **Markdown Editor**: Edit and preview generated documentation
- **Export**: Download documentation as markdown files
- **Project Management**: Organize documentation in projects

## Tech Stack

- **Frontend**: Next.js 14 (App Router), Tailwind CSS, shadcn/ui
- **Backend**: Next.js API Routes
- **Database/Auth/Storage**: Supabase
- **AI**: Claude API (Anthropic)

## Getting Started

### Prerequisites

- Node.js 18+
- npm
- Supabase account
- Anthropic API key

### 1. Clone and Install

```bash
cd flowdoc-ai
npm install
```

### 2. Set up Supabase

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Enable Email auth in Authentication > Providers
3. Run the migrations in `supabase/migrations/` in your Supabase SQL editor:
   - `001_initial_schema.sql` - Creates tables and RLS policies
   - `002_storage_setup.sql` - Creates storage bucket for videos

### 3. Configure Environment Variables

Copy `.env.local.example` to `.env.local` and fill in your credentials:

```bash
cp .env.local.example .env.local
```

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Your Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` - Your Supabase service role key
- `ANTHROPIC_API_KEY` - Your Anthropic API key

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

## Video Demonstration

<div style="position: relative; width: 100%; height: 0; padding-bottom: 56.25%;"><iframe src="https://us06web.zoom.us/clips/embed/UF0tnaBfQFiDAPw8xR4jCA" frameborder="0" allowfullscreen="allowfullscreen" style="position: absolute; width: 100%; height: 100%; top: 0; left: 0;"></iframe></div>

## Usage

1. **Sign up/Login**: Create an account or sign in
2. **Create Project**: Click "New Project" and provide a name and intent
3. **Add Video**: Either record your screen or upload a video file
4. **Extract Frames**: Click "Extract Frames" to capture key moments
5. **Generate Documentation**: Click "Generate Documentation" to create AI-powered docs
6. **Edit & Export**: Edit the markdown and export as a file

## Project Structure

```
flowdoc-ai/
├── app/
│   ├── (auth)/           # Auth pages (login, signup)
│   ├── (dashboard)/      # Dashboard and project pages
│   ├── api/              # API routes
│   └── page.tsx          # Landing page
├── components/
│   ├── ui/               # shadcn/ui components
│   └── *.tsx             # Feature components
├── lib/
│   ├── supabase/         # Supabase clients
│   ├── claude.ts         # Claude API wrapper
│   └── utils.ts          # Utilities
├── types/                # TypeScript types
└── supabase/
    └── migrations/       # Database migrations
```

## API Routes

- `POST /api/generate` - Generate documentation from frames
- `POST /api/upload` - Upload video to Supabase storage

## Development

```bash
# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint
```

## License

MIT
