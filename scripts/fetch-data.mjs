/**
 * Fetches guild data from the Blizzard API and writes the JSON files the site's pages load
 * (public/data/). Without API credentials it writes demo data. See src/server/snapshot.ts.
 *
 *   npm run fetch-data
 *
 * Runs the TypeScript server code through Vite's module runner, so no extra tooling is needed.
 */
import { loadEnv, runnerImport } from 'vite'

Object.assign(process.env, { ...loadEnv('production', process.cwd(), ''), ...process.env })

const { module } = await runnerImport('./src/server/snapshot.ts', { configFile: false })
await module.writeSnapshot('public/data')
