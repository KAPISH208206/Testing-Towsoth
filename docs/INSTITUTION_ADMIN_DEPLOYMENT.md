# Institution administrator deployment

## Render backend

Set these environment variables on the backend service:

- `NODE_ENV=production`
- `APP_URL=https://<your-vercel-domain>`
- `CLIENT_ORIGIN=https://<your-vercel-domain>`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
- `SMTP_FROM_NAME`
- Strong, distinct `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`

The backend refuses to start in production when `APP_URL` or SMTP settings are
missing. Invitation and password-reset links are generated from `APP_URL`.

## Vercel frontend

The existing [vercel.json](../frontend/vercel.json) rewrites all browser routes
to `index.html`, including:

- `/login/<institution-slug>`
- `/activate/<token>`
- `/forgot-password`
- `/reset-password/<token>`

Set `VITE_API_BASE_URL` to the deployed Render API URL, including `/api`.

## Institution URLs

The implemented supported architecture is route-based and needs no wildcard DNS:

`https://<frontend-domain>/login/<institution-slug>`

The institution slug is generated from the institution name and persisted in
MongoDB. Custom subdomains such as `abc.example.com` require wildcard DNS,
Vercel domain configuration, and host-to-slug resolution; they are not claimed
as operational by this implementation.

## Email security

Activation and password-reset tokens are hashed in MongoDB, expire, and are
single-use. Development mode redacts invitation and reset links from logs.
