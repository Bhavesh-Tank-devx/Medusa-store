import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getSyncStats } from "../../../utils/sync-stats"
import syncProductsJob from "../../../jobs/sync-products"

export async function GET(
    req: MedusaRequest,
    res: MedusaResponse
) {
    const stats = getSyncStats()
    res.json(stats)
}

export async function POST(
    req: MedusaRequest,
    res: MedusaResponse
) {
    // Trigger the job manually
    // Note: We're running the function directly here for simplicity in this demo.
    // In a real scenario, we might want to dispatch it to the job queue, 
    // but running it async here works for the demo.

    syncProductsJob(req.scope as any).catch(err => console.error("Manual sync failed", err))

    res.json({ message: "Sync started" })
}
