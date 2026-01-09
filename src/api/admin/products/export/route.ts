import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

export async function GET(
    req: MedusaRequest,
    res: MedusaResponse
) {
    const query = req.scope.resolve("query")

    try {
        // Fetch all products with their variants, prices, and categories
        const { data: products } = await query.graph({
            entity: "product",
            fields: [
                "id",
                "title",
                "handle",
                "description",
                "status",
                "thumbnail",
                "created_at",
                "updated_at",
                "variants.*",
                "variants.prices.*",
                "categories.*"
            ],
        })

        // Generate CSV content
        const csvRows: string[] = []

        // CSV Header
        const headers = [
            "Product ID",
            "Title",
            "Handle",
            "Description",
            "Status",
            "Thumbnail",
            "Variant ID",
            "Variant Title",
            "SKU",
            "Price",
            "Currency",
            "Inventory Quantity",
            "Categories",
            "Created At",
            "Updated At"
        ]
        csvRows.push(headers.join(","))

        // CSV Data Rows
        for (const product of products) {
            const categories = product.categories?.map((c: any) => c.name).join("; ") || ""
            const description = escapeCsvField(product.description || "")

            if (product.variants && product.variants.length > 0) {
                // Create a row for each variant
                for (const variant of product.variants) {
                    const price = (variant as any).prices?.[0]
                    const row = [
                        escapeCsvField(product.id),
                        escapeCsvField(product.title),
                        escapeCsvField(product.handle),
                        description,
                        escapeCsvField(product.status),
                        escapeCsvField(product.thumbnail || ""),
                        escapeCsvField(variant.id),
                        escapeCsvField(variant.title || ""),
                        escapeCsvField(variant.sku || ""),
                        price ? (price.amount / 100).toFixed(2) : "0.00",
                        price ? escapeCsvField(price.currency_code?.toUpperCase()) : "USD",
                        (variant as any).inventory_quantity || "0",
                        escapeCsvField(categories),
                        escapeCsvField(product.created_at),
                        escapeCsvField(product.updated_at)
                    ]
                    csvRows.push(row.join(","))
                }
            } else {
                // Product without variants
                const row = [
                    escapeCsvField(product.id),
                    escapeCsvField(product.title),
                    escapeCsvField(product.handle),
                    description,
                    escapeCsvField(product.status),
                    escapeCsvField(product.thumbnail || ""),
                    "",
                    "",
                    "",
                    "0.00",
                    "USD",
                    "0",
                    escapeCsvField(categories),
                    escapeCsvField(product.created_at),
                    escapeCsvField(product.updated_at)
                ]
                csvRows.push(row.join(","))
            }
        }

        const csvContent = csvRows.join("\n")
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
        const filename = `products-export-${timestamp}.csv`

        // Set headers for file download
        res.setHeader("Content-Type", "text/csv; charset=utf-8")
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)
        res.setHeader("Cache-Control", "no-cache")

        res.send(csvContent)
    } catch (error) {
        res.status(500).json({
            error: "Failed to export products",
            message: error.message
        })
    }
}

/**
 * Escape CSV field to handle commas, quotes, and newlines
 */
function escapeCsvField(field: any): string {
    if (field === null || field === undefined) {
        return ""
    }

    const str = String(field)

    // If field contains comma, quote, or newline, wrap in quotes and escape existing quotes
    if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
        return `"${str.replace(/"/g, '""')}"`
    }

    return str
}
