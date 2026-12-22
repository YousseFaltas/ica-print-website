import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  ICA_MANUFACTURING_MODULE,
} from "../../modules/ica-manufacturing"
import IcaManufacturingModuleService from "../../modules/ica-manufacturing/service"
import {
  ManufacturingFilament,
  ManufacturingRevisionRecord,
  buildStlObjectKey,
  nextRevisionNumber,
  sanitizeStlFileName,
  sumFilamentCost,
  validateStlUpload,
} from "../../lib/ica-manufacturing"
import { getManufacturingStorage } from "../../lib/ica-manufacturing-storage"

export type CreateManufacturingRevisionInput = {
  product_id: string
  variant_id?: string | null
  design_version: string
  print_duration_minutes?: number | null
  filaments: ManufacturingFilament[]
  total_production_cost_egp?: number | null
  notes?: string | null
  file: {
    originalname: string
    content_base64: string
    size: number
  }
  stl_object_key?: string
}

export const createManufacturingRevisionStep = createStep(
  "create-manufacturing-revision",
  async (input: CreateManufacturingRevisionInput, { container }) => {
    if (input.stl_object_key) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Storage keys are assigned by the server"
      )
    }

    const content = Buffer.from(input.file.content_base64, "base64")
    validateStlUpload({
      originalname: input.file.originalname,
      buffer: content,
      size: input.file.size,
    })

    if (!input.design_version?.trim()) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A design version is required"
      )
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "variants.id"],
      filters: { id: input.product_id },
    })
    const product = products[0] as
      | { id: string; variants?: Array<{ id: string }> }
      | undefined
    if (!product) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product ${input.product_id} was not found`
      )
    }

    const variantId = input.variant_id || null
    if (
      variantId &&
      !(product.variants ?? []).some((variant) => variant.id === variantId)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The selected combination does not belong to this product"
      )
    }

    const service = container.resolve<IcaManufacturingModuleService>(
      ICA_MANUFACTURING_MODULE
    )
    const existing = (await service.listIcaManufacturingRevisions({
      product_id: input.product_id,
    })) as unknown as ManufacturingRevisionRecord[]

    const previousCurrent = existing.filter(
      (revision) =>
        revision.is_current &&
        (revision.variant_id ?? null) === variantId
    )

    const objectKey = buildStlObjectKey(input.product_id)
    const storage = getManufacturingStorage()
    await storage.put(objectKey, content)

    let created: ManufacturingRevisionRecord
    try {
      created = (await service.createIcaManufacturingRevisions({
        product_id: input.product_id,
        variant_id: variantId,
        design_version: input.design_version.trim(),
        revision_number: nextRevisionNumber(existing, variantId),
        stl_object_key: objectKey,
        stl_file_name: sanitizeStlFileName(input.file.originalname),
        stl_size_bytes: content.length,
        print_duration_minutes: input.print_duration_minutes ?? null,
        filaments: input.filaments as unknown as Record<string, unknown>,
        total_production_cost_egp:
          input.total_production_cost_egp ?? sumFilamentCost(input.filaments),
        notes: input.notes?.trim() || null,
        is_current: true,
      })) as unknown as ManufacturingRevisionRecord

      if (previousCurrent.length) {
        await service.updateIcaManufacturingRevisions(
          previousCurrent.map((revision) => ({
            id: revision.id,
            is_current: false,
          }))
        )
      }
    } catch (error) {
      await storage.remove(objectKey)
      throw error
    }

    return new StepResponse(created, {
      createdId: created.id,
      objectKey,
      previousCurrentIds: previousCurrent.map((revision) => revision.id),
    })
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return
    }
    const service = container.resolve<IcaManufacturingModuleService>(
      ICA_MANUFACTURING_MODULE
    )
    await service.deleteIcaManufacturingRevisions(compensation.createdId)
    if (compensation.previousCurrentIds.length) {
      await service.updateIcaManufacturingRevisions(
        compensation.previousCurrentIds.map((id) => ({
          id,
          is_current: true,
        }))
      )
    }
    await getManufacturingStorage().remove(compensation.objectKey)
  }
)

export const createManufacturingRevisionWorkflow = createWorkflow(
  "create-manufacturing-revision",
  function (input: CreateManufacturingRevisionInput) {
    const revision = createManufacturingRevisionStep(input)
    return new WorkflowResponse(revision)
  }
)
