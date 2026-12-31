# Rep Quest

Rep Quest is a playful, mobile-first workout log for tracking your best set and seeing your strength improve over time.

## What it does

- Opens on the day's planned session, with coach's sets and reps for the current program week.
- **Start workout** deals the session as a deck of cards: one exercise at a time, with weight and rep steppers, set tracking, a rest timer, and supersets that alternate by themselves. Swipe to skip or go back.
- On a flip phone's cover screen the whole app becomes a card deck.
- Shows what you lifted last time and suggests more weight when you hit the target reps.
- Saves every change by itself. Sets logged without signal sync later.
- Switches between Phase 1 and Phase 2, for any date.
- Progress shows overall strength change, which lifts are going up or stuck, the next weight to try, and sets per muscle against the plan.
- Has 100 trophies. Most stay face down until you win enough others; tap one to see which workout won it.
- Installs to the Home Screen and opens offline.

Workout data is stored in Cloud Firestore and separated by an anonymous Firebase user ID. Dates with no saved workout are treated as rest days automatically.

## Run locally

Requirements: Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open the local address printed in the terminal. By default, it is usually `http://localhost:3000`.

## Useful commands

```bash
npm run dev     # Start the development server
npm run build   # Create and validate a production build
npm run start   # Run the production build locally
npm run lint    # Check the source code
```

## Tech stack

- React 19
- TypeScript
- Vite
- Firebase Hosting, Google/anonymous Authentication, and Cloud Firestore

## Project structure

- `app/page.tsx` — main screen and progress
- `src/Deck.tsx` — swipe cards and the guided workout
- `src/Progress.tsx` — progress page
- `src/trophyRules.ts`, `src/TrophyCabinet.tsx` — trophy rules, cabinet and pop-up
- `src/plans.ts` — the training plans, phase dates and target parsing
- `app/globals.css` — responsive visual design
- `src/firebase.ts` — Firebase Authentication and Firestore persistence
- `public/icons/` — custom workout icons
- `firebase.json` — Firebase Hosting and Firestore configuration

## Privacy

Workout records are private to the current Firebase identity. Signing in with Google links any existing anonymous workout history to that account so it can be accessed on other devices. If Google sign-in is skipped, clearing browser data creates a new anonymous identity and its earlier records will no longer be visible.
