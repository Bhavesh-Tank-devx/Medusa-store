// src/workflows/create-brand.ts
import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { z } from "zod";
import { PostAdminCreateBrand } from "../api/admin/brands/validators";


type PostAdminCreateBrandType = z.infer<typeof PostAdminCreateBrand>;

// Step: Create brand
const createBrandStep = createStep(
  "create-brand",
  async (input: { name: string }, { container }) => {
    const service = container.resolve("brand")
    const brand = await service.createBrands(input)
    return new StepResponse(brand, brand.id)
  },
  // Compensation function (rollback)
  async (brandId, { container }) => {
    const service = container.resolve("brand")
    await service.deleteBrands([brandId])
  }
)

// Workflow: Orchestrate steps
export const createBrandWorkflow = createWorkflow(
  "create-brand",
  (input: PostAdminCreateBrandType) => {
    const brand = createBrandStep(input)


    return new WorkflowResponse({ brand })
  },

)