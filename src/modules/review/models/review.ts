import { model } from "@medusajs/framework/utils"

export const Review = model.define("review", {
    id: model.id().primaryKey(),
    product_id: model.text(),
    customer_id: model.text().nullable(),
    rating: model.number(),
    title: model.text(),
    content: model.text(),
    status: model.enum(["pending", "approved", "rejected"]).default("pending"),
    customer_name: model.text(),
    customer_email: model.text(),
    is_verified_purchase: model.boolean().default(false),
})
    .indexes([
        {
            on: ["product_id"],
        },
        {
            on: ["status"],
        },
        {
            on: ["created_at"],
        },
    ])

