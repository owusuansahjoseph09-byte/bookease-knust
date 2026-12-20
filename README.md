# BookEase for KNUST

## Deploy on Vercel (free demo setup)

BookEase uses a Node.js/Express backend and PostgreSQL. Vercel can host the Express app as a Function. Neon provides a separate free PostgreSQL database; each Neon Free project currently includes 1 GB storage and 100 compute hours per month, subject to its limits.

1. In Vercel, choose **Add New → Project** and import the private GitHub repo `owusuansahjoseph09-byte/bookease-knust`. If Vercel asks for access, allow it to see that repository.
2. Create a PostgreSQL project on Neon. Choose Frankfurt to match BookEase's Vercel Function region (`fra1`). In Neon, open **Connect** and copy the pooled connection string.
3. In Vercel, open the BookEase project → **Settings → Environment Variables**. Add `DATABASE_URL` and paste the Neon pooled connection string. Add `ADMIN_SIGNUP_CODE` with a private invite phrase. Apply these to **Production** and save.
4. In Vercel, open **Deployments** and redeploy the latest commit. The backend creates its tables and starter service listings on its first database connection.
5. Open the deployment URL, choose **Sign up → Administrator**, and enter the invite phrase. Share the URL with classmates; they sign up as students without the invite phrase.

Keep `DATABASE_URL` and `ADMIN_SIGNUP_CODE` out of GitHub. If the page reports that `DATABASE_URL` is missing, add it under the Vercel project's production environment variables and redeploy. Server-side sessions expire after seven days. Passwords are derived with scrypt, admin endpoints enforce roles, and students can only view or cancel their own bookings.

Vercel Hobby and Neon Free have usage limits. Neon Free databases pause after inactivity and resume on the next request. See the current [Vercel Hobby limits](https://vercel.com/docs/plans/hobby) and [Neon Free plan details](https://neon.com/docs/introduction/plans).

## Local development

Set `DATABASE_URL` to a PostgreSQL database, set `ADMIN_SIGNUP_CODE`, run `npm install`, then `npm start`. `schema.sql` contains the database schema for manual setup if needed.
