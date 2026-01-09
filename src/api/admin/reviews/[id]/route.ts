import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { REVIEW_MODULE } from "../../../../modules/review"

/**
 * Admin API: Approve or disapprove a review
 */
export async function PATCH(
    req: MedusaRequest,
    res: MedusaResponse
) {
    const reviewModuleService = req.scope.resolve(REVIEW_MODULE)
    const { id } = req.params

    try {
        const { status } = req.body as { status?: string }

        // Validation
        if (!status) {
            return res.status(400).json({
                error: "Missing required field: status"
            })
        }

        const validStatuses = ["approved", "rejected", "pending"]
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                error: "Invalid status",
                message: `Status must be one of: ${validStatuses.join(", ")}`
            })
        }

        // Update the review status
        const updatedReview = await reviewModuleService.updateReviews({
            id,
            status: status as "approved" | "rejected" | "pending"
        })

        res.json({ review: updatedReview })
    } catch (error: any) {
        res.status(500).json({
            error: "Failed to update review",
            message: error.message
        })
    }
}

/**
 * Admin API: Get a single review by ID
 */
export async function GET(
    req: MedusaRequest,
    res: MedusaResponse
) {
    const reviewModuleService = req.scope.resolve(REVIEW_MODULE)
    const { id } = req.params

    try {
        const review = await reviewModuleService.retrieveReview(id)

        if (!review) {
            return res.status(404).json({
                error: "Review not found"
            })
        }

        res.json({ review })
    } catch (error) {
        res.status(500).json({
            error: "Failed to fetch review",
            message: error.message
        })
    }
}

/**
 * Admin API: Delete a review
 */
export async function DELETE(
    req: MedusaRequest,
    res: MedusaResponse
) {
    const reviewModuleService = req.scope.resolve(REVIEW_MODULE)
    const { id } = req.params

    try {
        await reviewModuleService.deleteReviews(id)

        res.json({
            id,
            deleted: true
        })
    } catch (error) {
        res.status(500).json({
            error: "Failed to delete review",
            message: error.message
        })
    }
}
