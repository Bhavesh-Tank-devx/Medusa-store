import { MedusaContainer } from "@medusajs/framework/types"
import { updateSyncStats } from "../utils/sync-stats"
import { batchProductsWorkflow, createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows"



/**
 * PRODUCTION-GRADE PRODUCT SYNC ENGINE
 * Parts 3 & 4: Batching & Medusa Integration
 */

const DUMMY_JSON_URL = "https://dummyjson.com/products"
const CATEGORIES_URL = "https://dummyjson.com/products/categories"
const BATCH_SIZE = 30


/**
 * Utility: Fetch with retry logic
 */
async function fetchWithRetry(url: string, retries = 3, delay = 1000): Promise<Response> {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url)
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
            return response
        } catch (error) {
            if (i === retries - 1) throw error
            await new Promise(res => setTimeout(res, delay))
        }
    }
    throw new Error("Failed to fetch after retries")
}

/**
 * Async Generator: Stream products from API
 */
/**
 * Async Generator: Stream products from API with Pagination
 */
async function* streamProductsFromApi() {
    let skip = 0
    const limit = 30 // Fetch 30 at a time as requested

    while (true) {
        const url = `${DUMMY_JSON_URL}?limit=${limit}&skip=${skip}`
        const response = await fetchWithRetry(url)
        const data = await response.json()
        const products = data.products

        if (!products || products.length === 0) {
            break
        }

        for (const product of products) {
            yield product
        }

        skip += limit
        if (skip >= data.total) {
            break
        }
    }
}

/**
 * Async Generator: Batch items from another async generator
 */
async function* batchProducts(iterable: AsyncIterable<any>, size: number) {
    let batch: any[] = []
    for await (const item of iterable) {
        batch.push(item)
        if (batch.length === size) {
            yield batch
            batch = []
        }
    }
    if (batch.length > 0) {
        yield batch
    }
}

/**
 * Helper: Sync Categories
 */
async function syncCategories(container: MedusaContainer) {
    const logger = container.resolve("logger")
    const query = container.resolve("query")
    logger.info("Syncing categories...")

    const response = await fetchWithRetry(CATEGORIES_URL)
    const categories = await response.json() // Array of objects or strings? API docs say array of objects { slug, name, url }

    const toCreate: any[] = []

    for (const cat of categories) {
        // DummyJSON categories are typically objects: { slug, name, url }
        // We use 'slug' as handle
        const handle = cat.slug
        const name = cat.name

        // Check availability
        const { data: existing } = await query.graph({
            entity: "product_category",
            fields: ["id"],
            filters: { handle }
        })

        if (existing.length === 0) {
            toCreate.push({
                name,
                handle,
                is_active: true,
                is_internal: false
            })
        }
    }

    if (toCreate.length > 0) {
        logger.info(`Creating ${toCreate.length} new categories...`)
        await createProductCategoriesWorkflow(container).run({
            input: { product_categories: toCreate }
        })
    } else {
        logger.info("All categories already exist.")
    }
}


export default async function syncProductsJob(container: MedusaContainer) {
    const logger = container.resolve("logger")
    const query = container.resolve("query")

    logger.info("Starting product sync engine...")
    updateSyncStats({ status: "running", error: undefined })

    try {
        await syncCategories(container)

        // Fetch all categories to map handle -> ID
        const { data: allCategories } = await query.graph({
            entity: "product_category",
            fields: ["id", "handle"],
        })
        const categoryMap = new Map(allCategories.map((c: any) => [c.handle, c.id]))

        // Get total count for progress tracking
        const initialResponse = await fetchWithRetry(`${DUMMY_JSON_URL}?limit=1`)
        const { total: totalProducts } = await initialResponse.json()
        logger.info(`Total products to sync: ${totalProducts}`)

        let totalCreated = 0
        let totalUpdated = 0
        let totalProcessed = 0

        for await (const batch of batchProducts(streamProductsFromApi(), BATCH_SIZE)) {
            logger.info(`Processing batch of ${batch.length} products...`)

            const externalIds = batch.map((p: any) => p.id.toString())
            // 1. Check which products exist using query.graph
            const { data: existingProducts } = await query.graph({
                entity: "product",
                fields: ["id", "metadata"],
                filters: {
                    metadata: {
                        external_id: externalIds
                    }
                } as any
            })

            const existingMap = new Map(
                existingProducts.map((p: any) => [p.metadata.external_id, p.id])
            )

            const toCreate: any[] = []
            const toUpdate: any[] = []

            for (const product of batch) {
                const externalId = product.id.toString()

                // Resolve category ID
                const catId = product.category ? categoryMap.get(product.category) : undefined

                const medusaProduct = {
                    title: product.title,
                    description: product.description,
                    handle: product.title
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-") // Replace non-alphanumeric characters with hyphens
                        .replace(/(^-|-$)/g, "") // Remove leading/trailing hyphens
                        + "-" + externalId, // Ensure unique handle
                    status: "draft",
                    metadata: {
                        external_id: externalId,
                        external_stock: product.stock || 0 // Track inventory
                    },
                    thumbnail: product.thumbnail,
                    images: product.images.map((url: string) => ({ url })),
                    category_ids: catId ? [catId] : [],
                    options: [{ title: "Default", values: ["Default"] }],
                    variants: [{
                        title: "Default",
                        options: { Default: "Default" },
                        manage_inventory: false, // Set to true if you want inventory management
                        prices: [{
                            amount: Math.round(product.price * 100),
                            currency_code: "usd"
                        }]
                    }]
                }

                if (existingMap.has(externalId)) {
                    toUpdate.push({
                        ...medusaProduct,
                        id: existingMap.get(externalId)
                    })
                } else {
                    toCreate.push(medusaProduct)
                }
            }

            // 2. Run the Workflow
            if (toCreate.length > 0 || toUpdate.length > 0) {
                await batchProductsWorkflow(container).run({
                    input: {
                        create: toCreate,
                        update: toUpdate
                    }
                })
                totalCreated += toCreate.length
                totalUpdated += toUpdate.length
                totalProcessed += batch.length

                // Calculate progress percentage
                const progressPercent = Math.round((totalProcessed / totalProducts) * 100)

                // Update stats incrementally with progress
                updateSyncStats({
                    created: totalCreated,
                    updated: totalUpdated,
                    progress: progressPercent
                })

                logger.info(`Progress: ${progressPercent}% (${totalProcessed}/${totalProducts}) - Created: ${toCreate.length}, Updated: ${toUpdate.length}`)

                // Rate limiting: Add delay between batches to avoid overwhelming the API
                if (totalProcessed < totalProducts) {
                    await new Promise(resolve => setTimeout(resolve, 500)) // 500ms delay between batches
                }
            }
        }

        logger.info(`Sync complete. Created: ${totalCreated}, Updated: ${totalUpdated}`)
        updateSyncStats({
            status: "success",
            last_run: new Date().toISOString(),
            created: totalCreated,
            updated: totalUpdated
        })

    } catch (error) {
        logger.error(`Product sync engine failed: ${error.message}`)
        console.error(error)
        updateSyncStats({
            status: "error",
            error: error.message,
            last_run: new Date().toISOString()
        })
    }
}

export const config = {
    name: "sync-products",
    schedule: " * * * * * 1",
}