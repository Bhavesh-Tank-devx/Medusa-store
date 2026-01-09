import { MedusaContainer } from "@medusajs/framework/types"

export default async function run({ container }: { container: MedusaContainer }) {
    try {
        const query = container.resolve("query")

        console.log("\n--- STARTING DATA RETRIEVAL ---\n")

        // 1. Get Publishable Keys
        const { data: keys } = await query.graph({
            entity: "publishable_api_key",
            fields: ["id", "title"],
        })

        console.log("📌 PUBLISHABLE API KEYS:")
        if (keys && keys.length > 0) {
            keys.forEach((key: any) => console.log(`  - Title: ${key.title} | Key: ${key.id}`))
        } else {
            console.log("  ⚠️ No keys found! You may need to create one in the dashboard.")
        }

        // 2. Get Sample Product IDs
        const { data: products } = await query.graph({
            entity: "product",
            fields: ["id", "title", "handle"],
            filters: {
                status: ["published", "draft"]
            } as any,
            pagination: {
                take: 5
            }
        })

        console.log("\n📌 SAMPLE PRODUCT IDS:")
        if (products && products.length > 0) {
            products.forEach((p: any) => console.log(`  - Title: ${p.title} | ID: ${p.id}`))
        } else {
            console.log("  ⚠️ No products found! Run the sync job first.")
        }

        console.log("\n--- DATA RETRIEVAL COMPLETE ---\n")
    } catch (error: any) {
        console.error("❌ Error:", error.message)
    }
}
