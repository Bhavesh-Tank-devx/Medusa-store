import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { REVIEW_MODULE } from "../../../modules/review"

/**
 * Admin API: Get all reviews (including pending and rejected)
 */
export async function GET(
    req: MedusaRequest,
    res: MedusaResponse
) {
    const reviewModuleService = req.scope.resolve(REVIEW_MODULE)

    try {
        const { product_id, status, limit = 20, offset = 0 } = req.query

        const filters: any = {}

        if (status) {
            filters.status = status
        }

        if (product_id) {
            filters.product_id = product_id
        }

        const [reviews, count] = await reviewModuleService.listAndCountReviews(
            filters,
            {
                take: Number(limit),
                skip: Number(offset),
                order: { created_at: "DESC" }
            }
        )

        res.json({
            reviews,
            count,
            limit: Number(limit),
            offset: Number(offset)
        })
    } catch (error) {
        res.status(500).json({
            error: "Failed to fetch reviews",
            message: error.message
        })
    }
}
