# Local Docker Setup: Database, Admin, and Storefront Key

This guide covers the local development setup using `compose.dev.yaml`: applying database migrations, creating the first Medusa admin user, and creating the publishable API key used by the storefront.

Docker publishes the backend on host port `9001` and the storefront on host port `8001`. The containers still listen on `9000` and `8000` internally. This keeps Docker from colliding with host `pnpm` servers on `9000` and `8000`.

## Prepare environment files

If the local env files do not exist, copy the examples:

```bash
cp .env.example .env
cp apps/backend/.env.template apps/backend/.env
cp apps/storefront/.env.template apps/storefront/.env
```

The root `.env` configures PostgreSQL. The backend and storefront each load their own `.env`; their `.env.docker` files provide Docker-only service addresses. Set the publishable key in `apps/storefront/.env` after creating it below.

## Run database migrations

Start PostgreSQL, then run the migration command in a one-off backend container:

```bash
docker compose -f compose.dev.yaml up -d postgres
docker compose -f compose.dev.yaml run --rm backend pnpm exec medusa db:migrate
```

`db:migrate` applies pending migrations, syncs module links, and runs data migration scripts, including the initial store data seed. It can prompt for confirmation when a link change may affect data; review those prompts before accepting. [Medusa CLI: database commands](https://docs.medusajs.com/resources/medusa-cli/commands/db)

To apply later migrations, rebuild the backend image first so it contains the latest source, then run the migration command again:

```bash
docker compose -f compose.dev.yaml build backend
docker compose -f compose.dev.yaml run --rm backend pnpm exec medusa db:migrate
```

### Generate a migration for a custom module

After changing a custom module's data model, generate its migration on the host so the new migration file is saved in the repository:

```bash
cd apps/backend
pnpm exec medusa db:generate <module-name>
```

Then return to the repository root, rebuild the backend image, and apply the migration using the commands above. The development Dockerfile copies source into the image and does not mount it from the host, so rebuilding is needed to include newly generated migration files.

## Create the first admin user

After migrations have completed, create an admin user with the Medusa CLI:

```bash
docker compose -f compose.dev.yaml run --rm backend pnpm exec medusa user --email admin@example.com --password 'replace-with-a-strong-password'
```

Start the backend service so the Admin UI is available:

```bash
docker compose -f compose.dev.yaml up -d backend
```

Open the Docker admin at [http://localhost:9001/app](http://localhost:9001/app) and sign in with that email and password. The `user` command creates the initial admin account. Host `pnpm` development still uses [http://localhost:9000/app](http://localhost:9000/app). [Medusa CLI: user command](https://docs.medusajs.com/resources/medusa-cli/commands/user)

## Create the storefront publishable API key

1. In Medusa Admin, go to **Settings → Developer Settings → Publishable API Keys** and choose **Create**.
2. Enter a title, such as `ICA Print Storefront`, and save.
3. Open the key, add the sales channel used by the storefront, then click the key value to copy it.
4. Add the copied key to `apps/storefront/.env`:

   ```env
   NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_your_key
   ```

5. Recreate the storefront container so it loads the updated env file:

   ```bash
   docker compose -f compose.dev.yaml up -d --force-recreate storefront
   ```

The key is public by design and scopes Store API requests to its associated sales channel. [Medusa guide: publishable API keys](https://docs.medusajs.com/user-guide/settings/developer/publishable-api-keys)

## Start and check the storefront

After adding the publishable key, check service health:

```bash
docker compose -f compose.dev.yaml ps
```

The `ps` output shows each service's health status. The Docker storefront is at [http://localhost:8001](http://localhost:8001). Host `pnpm` development still uses [http://localhost:8000](http://localhost:8000), so both setups can run at the same time.

## Rebuild after dependency or Docker changes

The development Dockerfiles install dependencies inside the image. After changing `pnpm-lock.yaml`, app `package.json` files, or a `Dockerfile.dev`, rebuild so containers are not left with broken workspace links:

```bash
docker compose -f compose.dev.yaml build --no-cache backend storefront
docker compose -f compose.dev.yaml up -d
```

Do not rely on copying host `node_modules` into the image. A root `.dockerignore` excludes them; each Dockerfile also re-runs `pnpm install --frozen-lockfile` after copying app source.
