import { localizedText } from "../../../../storefront/src/lib/i18n/dictionaries"

describe("bilingual text fallback", () => {
  it("uses the Arabic text for the Arabic locale when it is present", () => {
    expect(localizedText("ar", "Gold", "ذهبي")).toBe("ذهبي")
  })

  it("falls back to English for the Arabic locale when Arabic is missing", () => {
    expect(localizedText("ar", "Gold", null)).toBe("Gold")
    expect(localizedText("ar", "Gold", undefined)).toBe("Gold")
    expect(localizedText("ar", "Gold")).toBe("Gold")
  })

  it("falls back to English for the Arabic locale when Arabic is empty or blank", () => {
    expect(localizedText("ar", "Gold", "")).toBe("Gold")
    expect(localizedText("ar", "Gold", "   ")).toBe("Gold")
  })

  it("uses English for the English locale even when Arabic is present", () => {
    expect(localizedText("en", "Gold", "ذهبي")).toBe("Gold")
  })

  it("returns an empty string when both values are missing", () => {
    expect(localizedText("ar", null, null)).toBe("")
    expect(localizedText("en")).toBe("")
  })
})
