import fs from "fs"
import path from "path"

const STATS_FILE = path.resolve(process.cwd(), ".medusa/sync-stats.json")

export interface SyncStats {
    last_run: string | null
    status: "idle" | "running" | "success" | "error"
    created: number
    updated: number
    progress?: number // Progress percentage (0-100)
    error?: string
}

const DEFAULT_STATS: SyncStats = {
    last_run: null,
    status: "idle",
    created: 0,
    updated: 0
}

function ensureDir() {
    const dir = path.dirname(STATS_FILE)
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
    }
}

export function getSyncStats(): SyncStats {
    try {
        if (!fs.existsSync(STATS_FILE)) {
            return DEFAULT_STATS
        }
        const data = fs.readFileSync(STATS_FILE, "utf-8")
        return JSON.parse(data)
    } catch (e) {
        return DEFAULT_STATS
    }
}

export function updateSyncStats(stats: Partial<SyncStats>) {
    ensureDir()
    const current = getSyncStats()
    const newStats = { ...current, ...stats }
    fs.writeFileSync(STATS_FILE, JSON.stringify(newStats, null, 2))
}
