import { PrismaClient } from '@prisma/client'
import { PrismaNeon } from '@prisma/adapter-neon'
import { neonConfig } from '@neondatabase/serverless'
import ws from 'ws'

/**
 * Neon's Postgres wire protocol is not reachable from every network, but its
 * WebSocket proxy runs over HTTPS (port 443). The Prisma driver adapter uses
 * that path, so the app can reach Neon from local machines and serverless
 * environments alike without changing the database or the schema.
 */
neonConfig.webSocketConstructor = ws

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL is not configured')
}

// Producción y cualquier base remota (Neon) siguen usando el adaptador de Neon.
// Solo una base Postgres local (desarrollo y pruebas) usa la conexión estándar de Prisma.
const isLocalDb = /@(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//i.test(connectionString)
const adapter = isLocalDb ? undefined : new PrismaNeon({ connectionString })
const createClient = () => (adapter ? new PrismaClient({ adapter }) : new PrismaClient())

declare global {
  var cachedPrisma: PrismaClient
}

let prisma: PrismaClient

if (process.env.NODE_ENV === 'production') {
  prisma = createClient()
} else {
  if (!global.cachedPrisma) {
    global.cachedPrisma = createClient()
  }

  prisma = global.cachedPrisma
}

export const db = prisma
