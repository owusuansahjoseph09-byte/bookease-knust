# BookEase for KNUST

## Deploy on Vercel (free demo setup)

BookEase uses a Node.js/Express backend and PostgreSQL. Vercel can host the Express app as a Function. Keep BookEase connected to its existing PostgreSQL database.

1. In Vercel, choose **Add New → Project** and import the private GitHub repo `owusuansahjoseph09-byte/bookease-knust`. If Vercel asks for access, allow it to see that repository.
2. Keep using the PostgreSQL database already connected to BookEase. Do not create or switch to another database.
3. In Vercel, open the BookEase project → **Settings → Environment Variables**. Keep `DATABASE_URL` pointed at the existing PostgreSQL database and keep `ADMIN_SIGNUP_CODE` set to the private administrator security key. No email, SMS, or other recovery-service variables are used. Apply the existing variables to **Production** (and Preview if you test preview deployments) and save. Administrators sign in using the existing Admin page; they do not use recovery codes.
4. Run the migration once against the same PostgreSQL database used by `DATABASE_URL`: open the existing database in its SQL editor and run the file contents, or from PowerShell run `psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/20261230_recovery_codes.sql`. If the old email-reset migration was applied, this removes its unused reset-token table; it does not change users or passwords. The backend also creates the new tables at startup.
5. Push the BookEase changes to the project’s connected Git repository, then open Vercel → **Deployments** and redeploy the latest commit. No recovery-service environment variables are needed.
6. Open the deployment URL. Students use **Sign up → Student**, business owners use **Business**, and administrators use **Admin** with the security key.

Keep `DATABASE_URL` and `ADMIN_SIGNUP_CODE` out of GitHub. If the page reports that `DATABASE_URL` is missing, add it under the Vercel project's Production environment variables and redeploy. Server-side sessions expire after seven days. New and reset passwords use bcrypt. Existing scrypt password hashes remain valid and upgrade to bcrypt after a successful sign-in. Student and business accounts receive eight random one-time recovery codes at sign-up. Only SHA-256 hashes are stored in PostgreSQL. Codes are shown once; generating a replacement set cancels every previous code. A successful recovery uses one code and signs out all sessions. Recovery attempts are rate-limited in PostgreSQL using hashed email and IP keys. Signed-in student and business accounts without unused codes are sent to Account to create a set. Administrator accounts do not have password recovery.

Vercel Hobby and Neon Free have usage limits. Neon Free databases pause after inactivity and resume on the next request. See the current [Vercel Hobby limits](https://vercel.com/docs/plans/hobby) and [Neon Free plan details](https://neon.com/docs/introduction/plans).

## Local development

Set `DATABASE_URL` to the existing PostgreSQL database and set `ADMIN_SIGNUP_CODE`, run `npm install`, then `npm start`. Run the migration above against the existing database before deployment. `schema.sql` includes the account recovery code tables. Run `npm run test:recovery-codes` for the local recovery checks.
