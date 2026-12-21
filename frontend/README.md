# Goonj Frontend (React + JSX)

The frontend uses React, Vite, Tailwind CSS and plain JavaScript/JSX.

## Run locally

```bash
npm install
npm run dev
```

Create `.env` from `.env.example` and set `VITE_API_URL` to the backend API.

## Source organization

- `src/app/App.jsx` — routes and global layout
- `src/app/components/` — reusable public-site sections and navigation
- `src/pages/` — full pages such as Join, Announcements and Admin
- `src/services/api.js` — one shared helper for backend requests

Important files contain comments explaining why the logic exists and where future changes should be made.
