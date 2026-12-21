# Goonj Society Website — Full-stack project

This is the existing Goonj Society website, updated in place. It retains the React/Vite frontend, Express API, MongoDB data model, existing Admin Panel and original landing-page image assets.

## Project layout

- `frontend/` — React 19 + Vite public website and Admin Panel.
- `backend/` — Express API, MongoDB/Mongoose models, authentication, CMS and uploads.

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Set these values in `backend/.env`:

- `MONGO_URI`: MongoDB connection string.
- `JWT_SECRET`: long, random secret.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: initial owner account (used only to bootstrap an empty admin collection).
- `FRONTEND_URL`: comma-separated allowed frontend origins.
- `BREVO_API_KEY`: private Brevo API key for transactional email.
- `MAIL_FROM_EMAIL`: sender address verified in Brevo.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: recommended persistent image storage for production.

Contact recipient email is deliberately **not** an environment variable. An authenticated administrator saves it in Admin Panel → Messages → Contact Email Settings, and the API reads the latest MongoDB value for every new contact inquiry.

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Set `VITE_API_URL` to the backend API origin, for example `http://localhost:5000/api`.

### 3. Production deployment notes

Deploy the frontend and backend separately if desired. Set `FRONTEND_URL` to the exact deployed frontend origin(s). Configure the same backend environment variables in the hosting provider.

Configure Cloudinary for durable gallery and other CMS image uploads. The existing image-upload utilities use a local `uploads/` directory only as a development fallback; ephemeral hosting filesystems can be cleared on restart/redeploy. In production, image uploads requiring persistence should use Cloudinary.

For actual Contact Us delivery, configure Brevo:
1. Create/verify a Brevo account and generate an API key.
2. Verify the sender address configured as `MAIL_FROM_EMAIL`.
3. Add `BREVO_API_KEY` and `MAIL_FROM_EMAIL` to the backend environment.
4. Log in to the Goonj Admin Panel and save the destination Gmail under Messages → Contact Email Settings.

A contact form success response is returned only after the email provider accepts the message for delivery (provider acceptance is not a guarantee that the recipient mailbox has received it). Provider/configuration failures are returned to the visitor as errors. The endpoint also applies request rate limiting and a hidden honeypot field.

## Admin Panel and contact inquiries

- **Contact Email Settings**: saves a valid `@gmail.com` recipient to MongoDB. Only authenticated admins can update it.
- **Contact Us**: validates visitor details server-side and submits inquiries through Brevo using the saved recipient and visitor email as Reply-To.
- **Landing-page slideshow**: uses the original bundled image assets directly in the frontend. There is no landing-photo upload, management tab, or landing-photo API request. To change a slideshow image, update the corresponding import in `frontend/src/app/components/Hero.jsx` and redeploy the frontend.

## Checks

From `backend/`, run `npm test`. From `frontend/`, run `npm run build` and `npm run lint`.

