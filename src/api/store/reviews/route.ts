import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { REVIEW_MODULE } from "../../../modules/review"

/**
 * Store API: Create a new review
 */
export async function POST(
    req: MedusaRequest,
    res: MedusaResponse
) {
    const reviewModuleService = req.scope.resolve(REVIEW_MODULE)

    try {
        const { product_id, rating, title, content, customer_name, customer_email } = req.body as any

        // Validation
        if (!product_id || !rating || !title || !content || !customer_name || !customer_email) {
            return res.status(400).json({
                error: "Missing required fields",
                required: ["product_id", "rating", "title", "content", "customer_name", "customer_email"]
            })
        }

        if (rating < 1 || rating > 5) {
            return res.status(400).json({
                error: "Rating must be between 1 and 5"
            })
        }

        // Basic email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(customer_email)) {
            return res.status(400).json({
                error: "Invalid email format"
            })
        }

        // Create review with pending status
        const review = await reviewModuleService.createReviews({
            product_id,
            rating: Number(rating),
            title,
            content,
            customer_name,
            customer_email,
            status: "pending",
            is_verified_purchase: false
        })

        res.status(201).json({ review })
    } catch (error) {
        res.status(500).json({
            error: "Failed to create review",
            message: error.message
        })
    }
}

/**
 * Store API: Get list of reviews (only approved by default)
 * Admin can see all by adding authenticated admin context
 */
export async function GET(
    req: MedusaRequest,
    res: MedusaResponse
) {
    const reviewModuleService = req.scope.resolve(REVIEW_MODULE)

    try {
        const { product_id, status, limit = 20, offset = 0 } = req.query

        const filters: any = {}

        // For store API, only show approved reviews by default
        if (status) {
            filters.status = status
        } else {
            filters.status = "approved"
        }

        if (product_id) {
            filters.product_id = product_id
        }

        const reviews = await reviewModuleService.listReviews(
            filters,
            {
                take: Number(limit),
                skip: Number(offset),
                order: { created_at: "DESC" }
            }
        )

        const [data, count] = await Promise.all([
            reviews,
            reviewModuleService.listAndCountReviews(filters)
        ])

        res.json({
            reviews: data,
            count: count[1],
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
