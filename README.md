# BookEase for KNUST

## Deploy

This is a Node.js web service with a PostgreSQL database. A static-only upload (including Netlify Drop) cannot run the API.

1. Push this folder to a private GitHub repository.
2. Create a managed PostgreSQL database with your host and copy its connection URL.
3. Create a Node web service from the repository. Build command: `npm install`. Start command: `npm start`.
4. Set `DATABASE_URL` to the database connection URL and set `ADMIN_SIGNUP_CODE` to a long, private invite value. Set `PGSSL=true` if your database provider requires TLS.
5. Deploy and open the public web service URL. The app creates the tables and seeds sample providers at startup.
6. Sign up as administrator with the invite code. Share the site URL with students; they sign up as students without the code.

Never commit the database URL or admin invite code. Server-side sessions expire after seven days. Passwords are derived with scrypt, admin endpoints enforce roles, and students can only view or cancel their own bookings.

For Render, connect a PostgreSQL database and a Node web service; add the database URL and invite code in the service's Environment page. The web service listens on the injected `PORT`. Render's default filesystem is ephemeral, but this app stores the authoritative records in PostgreSQL.

## Local development

Set `DATABASE_URL` to a PostgreSQL database, set `ADMIN_SIGNUP_CODE`, run `npm install`, then `npm start`. `schema.sql` contains the database schema for manual setup if needed.
