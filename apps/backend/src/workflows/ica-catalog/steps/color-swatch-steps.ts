import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { ICA_CATALOG_MODULE } from "../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../modules/ica-catalog/service"
import {
  ColorSwatchValidationInput,
  validateColorSwatchInput,
} from "../../../lib/ica-catalog-rules"
import { IcaColorFamily } from "../../../modules/ica-catalog/models/color-swatch"

export type CreateColorSwatchStepInput = ColorSwatchValidationInput

export type UpdateColorSwatchStepInput = {
  id: string
  slug?: string
  name?: string
  name_ar?: string | null
  family?: IcaColorFamily
  hex?: string | null
  swatch_image_url?: string | null
  fallback_hex?: string | null
  finish?: string | null
  finish_ar?: string | null
  is_archived?: boolean
}

export type DeleteColorSwatchStepInput = {
  id: string
}

export const createColorSwatchStepId = "create-color-swatch"
export const createColorSwatchStep = createStep(
  createColorSwatchStepId,
  async (input: CreateColorSwatchStepInput, { container }) => {
    validateColorSwatchInput(input)

    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

    const normalizedSlug = input.slug.trim()
    const existing = await icaCatalogService.listIcaColorSwatches({
      slug: normalizedSlug,
    })

    if (existing.length > 0) {
      throw new MedusaError(
        MedusaError.Types.DUPLICATE_ERROR,
        `Color swatch with slug '${normalizedSlug}' already exists.`
      )
    }

    const created = await icaCatalogService.createIcaColorSwatches({
      slug: normalizedSlug,
      name: input.name.trim(),
      name_ar: input.name_ar?.trim() || null,
      family: input.family as IcaColorFamily,
      hex: input.hex?.trim() || null,
      swatch_image_url: input.swatch_image_url?.trim() || null,
      fallback_hex: input.fallback_hex?.trim() || null,
      finish: input.finish?.trim() || null,
      finish_ar: input.finish_ar?.trim() || null,
      is_archived: Boolean(input.is_archived),
    })

    return new StepResponse(created, created.id)
  },
  async (createdId, { container }) => {
    if (!createdId) {
      return
    }
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
    await icaCatalogService.deleteIcaColorSwatches(createdId)
  }
)

export const updateColorSwatchStepId = "update-color-swatch"
export const updateColorSwatchStep = createStep(
  updateColorSwatchStepId,
  async (input: UpdateColorSwatchStepInput, { container }) => {
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

    const existingList = await icaCatalogService.listIcaColorSwatches({
      id: input.id,
    })
    const existing = existingList[0]

    if (!existing) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Color swatch '${input.id}' not found.`
      )
    }

    const merged: ColorSwatchValidationInput = {
      slug: input.slug !== undefined ? input.slug.trim() : existing.slug,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      name_ar:
        input.name_ar !== undefined
          ? input.name_ar?.trim() || null
          : existing.name_ar,
      family: input.family !== undefined ? input.family : existing.family,
      hex: input.hex !== undefined ? input.hex?.trim() || null : existing.hex,
      swatch_image_url:
        input.swatch_image_url !== undefined
          ? input.swatch_image_url?.trim() || null
          : existing.swatch_image_url,
      fallback_hex:
        input.fallback_hex !== undefined
          ? input.fallback_hex?.trim() || null
          : existing.fallback_hex,
      finish:
        input.finish !== undefined
          ? input.finish?.trim() || null
          : existing.finish,
      finish_ar:
        input.finish_ar !== undefined
          ? input.finish_ar?.trim() || null
          : existing.finish_ar,
      is_archived:
        input.is_archived !== undefined
          ? input.is_archived
          : existing.is_archived,
    }

    validateColorSwatchInput(merged)

    if (merged.slug !== existing.slug) {
      const collisions = await icaCatalogService.listIcaColorSwatches({
        slug: merged.slug,
      })
      if (collisions.some((c) => c.id !== existing.id)) {
        throw new MedusaError(
          MedusaError.Types.DUPLICATE_ERROR,
          `Color swatch with slug '${merged.slug}' already exists.`
        )
      }
    }

    const previous = {
      id: existing.id,
      slug: existing.slug,
      name: existing.name,
      name_ar: existing.name_ar,
      family: existing.family,
      hex: existing.hex,
      swatch_image_url: existing.swatch_image_url,
      fallback_hex: existing.fallback_hex,
      finish: existing.finish,
      finish_ar: existing.finish_ar,
      is_archived: existing.is_archived,
    }

    const updated = await icaCatalogService.updateIcaColorSwatches({
      id: existing.id,
      slug: merged.slug,
      name: merged.name,
      name_ar: merged.name_ar ?? null,
      family: merged.family as IcaColorFamily,
      hex: merged.hex ?? null,
      swatch_image_url: merged.swatch_image_url ?? null,
      fallback_hex: merged.fallback_hex ?? null,
      finish: merged.finish ?? null,
      finish_ar: merged.finish_ar ?? null,
      is_archived: Boolean(merged.is_archived),
    })

    return new StepResponse(updated, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
    await icaCatalogService.updateIcaColorSwatches(previous)
  }
)

export const deleteColorSwatchStepId = "delete-color-swatch"
export const deleteColorSwatchStep = createStep(
  deleteColorSwatchStepId,
  async ({ id }: DeleteColorSwatchStepInput, { container }) => {
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

    const existingList = await icaCatalogService.listIcaColorSwatches(
      { id },
      { relations: ["region_assignments"] }
    )
    const existing = existingList[0]

    if (!existing) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Color swatch '${id}' not found.`
      )
    }

    const references = existing.region_assignments ?? []

    if (references.length > 0) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Cannot delete color '${existing.name}' because it is referenced by ${references.length} region assignment(s). Archive it instead.`
      )
    }

    await icaCatalogService.softDeleteIcaColorSwatches(id)

    return new StepResponse({ id, deleted: true }, id)
  },
  async (deletedId, { container }) => {
    if (!deletedId) {
      return
    }
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
    await icaCatalogService.restoreIcaColorSwatches(deletedId)
  }
)
