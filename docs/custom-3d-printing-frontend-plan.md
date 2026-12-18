# ICA Print — Custom 3D Printing Frontend Implementation Plan

## 1. Objective

Implement the complete frontend experience for the Custom 3D Printing
feature within the existing ICA Print Medusa storefront.

The customer should be able to select an STL file, visualize the 3D model,
configure printing specifications, select a quantity, preview a quotation,
and add the configured model to the shopping cart.

This implementation is strictly frontend-focused. Backend services,
persistent file storage, slicing, actual price calculation, and custom
Medusa order integration will be implemented separately.

## 2. General Implementation Guidelines

- Inspect the existing storefront architecture before implementation.
- Follow the existing project structure and routing conventions.
- Follow ICA Print's existing branding and design system.
- Reuse existing components, typography, colors, buttons, and layouts.
- Do not introduce an independent design system.
- Maintain consistency with the existing product purchasing experience.
- Use TypeScript with proper type definitions.
- Keep components modular, reusable, and maintainable.
- Ensure desktop, tablet, and mobile responsiveness.
- Follow existing state management conventions.
- Use mock data where backend functionality is required.
- Avoid unnecessary dependencies and architectural complexity.
- Do not modify existing Medusa backend functionality.
- Do not introduce a separate checkout experience.
- Do not introduce unrelated changes to the existing storefront.

Implement the phases sequentially.

After completing each phase:
- Verify the implementation.
- Run relevant linting and type checks.
- Verify that existing storefront functionality is unaffected.
- Summarize the changes and files modified.
- Stop and wait for approval before starting the next phase.

---

## Phase 1 — Page Initialization and Navigation

### Objective

Establish Custom 3D Printing as a new feature within the existing
storefront without implementing its content.

### Requirements

- Create a new Custom 3D Printing landing page.
- Follow the existing storefront routing conventions.
- Add "Custom 3D Printing" to the main navigation menu.
- Include the navigation item in desktop and mobile menus.
- Reuse the existing header, footer, and page layout.
- Keep the newly created page empty.
- Do not implement upload functionality or additional content yet.

### Suggested Route

/custom-printing

Adjust the route according to existing localization and routing conventions.

### Acceptance Criteria

- The navigation menu contains a Custom 3D Printing item.
- Clicking the item navigates to the new page.
- The page uses the standard storefront layout.
- Existing navigation functionality remains unaffected.
- The newly created page is empty.

---

## Phase 2 — File Upload Section

### Objective

Implement the primary entry point for customers uploading their 3D models.

### Requirements

Create a visually appealing upload section containing:

- A clear headline introducing the custom printing service.
- A short description explaining the service.
- A drag-and-drop file upload area.
- An icon or illustration representing 3D file uploads.
- A file selection button.
- Supported file format information.
- File validation messages.

### Upload Functionality

- Initially support STL files only.
- Support drag-and-drop file selection.
- Support selection through the native file browser.
- Accept both binary and ASCII STL files.
- Display the selected file name and size.
- Implement basic client-side file validation.
- Handle unsupported files.
- Handle empty files.
- Handle oversized files using a configurable file size limit.
- Provide clear and user-friendly error messages.
- Maintain the selected file in client-side state.

### Scope Restrictions

- Do not upload files to a server.
- Do not integrate cloud storage.
- Do not implement backend API calls.
- Do not implement the configuration page yet.
- Keep the selected file available locally.

### Acceptance Criteria

- Customers can select an STL file using either upload method.
- Invalid files are rejected with appropriate messages.
- Valid files are retained in client-side state.
- The upload section is responsive.
- The design matches the existing ICA Print storefront.

---

## Phase 3 — How It Works Section

### Objective

Visually explain the custom printing customer journey.

### Requirements

Create a "How It Works" section below the file upload section.

The section should communicate four steps:

1. Upload Your Design
   - Upload an STL file directly from your device.

2. Customize Your Print
   - Select the material, color, quality, and other printing settings.

3. Place Your Order
   - Add the configured model to your cart and complete checkout.

4. Receive Your Print
   - ICA Print manufactures and delivers your custom design.

### Design Requirements

- Use icons, illustrations, or a visual process diagram.
- Clearly communicate the order of the steps.
- Keep descriptions concise.
- Maintain consistency with the existing storefront.
- Ensure the layout adapts to smaller screens.
- Avoid excessive animations and visual complexity.

### Acceptance Criteria

- Customers can easily understand the complete printing process.
- All four steps are clearly presented.
- The section is responsive.
- The section follows ICA Print's visual identity.

---

## Phase 4 — Frequently Asked Questions

### Objective

Provide customers with answers to common questions about custom printing.

### Requirements

Create an FAQ section below the How It Works section.

Use an accordion component, preferably an existing storefront component.

### Initial Questions

- What file formats are supported?
- How do I upload my 3D model?
- What materials are available?
- Can I choose the color of my model?
- What is printing quality?
- What is infill density?
- How is the printing price calculated?
- Can I order multiple copies of the same model?
- How long does 3D printing take?
- What happens if my model cannot be printed?

### Implementation Requirements

- Store FAQ content separately from presentation logic.
- Implement expandable and collapsible answers.
- Support keyboard navigation.
- Ensure accessibility.
- Maintain visual consistency with the storefront.
- Avoid making unconfirmed pricing or delivery commitments.

### Acceptance Criteria

- All FAQ questions are displayed correctly.
- Customers can expand and collapse answers.
- The section is responsive and accessible.

### Milestone

At the end of this phase, the Custom 3D Printing landing page
should be visually complete.

---

## Phase 5 — Configuration Page Initialization and Navigation

### Objective

Create the page where customers configure their uploaded 3D models.

### Suggested Route

/custom-printing/configure

Follow the existing storefront routing conventions.

### Requirements

- Create the print configuration page.
- Route customers to this page after successful STL file selection.
- Preserve the selected file across client-side navigation.
- Do not pass the actual file through URL parameters.
- Implement a mechanism for accessing the selected file.
- Handle direct navigation without a selected file.
- Redirect customers to the upload page if no file is available.
- Add an option to return to the upload page.
- Add an option to replace the selected file.

### Page Layout

Desktop:

- Main content area dedicated to the 3D model viewer.
- Side panel dedicated to printing configuration.
- Appropriate spacing between the two sections.

Mobile:

- 3D model viewer at the top.
- Printing configuration below the viewer.
- Pricing and Add to Cart section below the configuration.

### Scope Restrictions

- Use placeholder components for the viewer.
- Use placeholder components for the configuration panel.
- Do not implement actual rendering or configuration functionality yet.

### Acceptance Criteria

- Selecting a valid STL file navigates to the configuration page.
- The selected file remains accessible.
- Direct navigation without a file is handled correctly.
- The configuration page layout is responsive.
- Customers can return to the upload page.

---

## Phase 6 — Interactive 3D Model Viewer

### Objective

Render the customer's actual STL model directly in the browser.

### Recommended Libraries

- Three.js
- React Three Fiber
- React Three Drei
- STLLoader from Three.js

Inspect the existing dependencies and compatibility before installation.

### Requirements

- Load the selected STL file directly from client-side state.
- Support binary and ASCII STL models.
- Render the actual model in a WebGL-based viewer.
- Automatically center the model.
- Automatically fit the model within the camera view.
- Preserve the model's original proportions.
- Provide appropriate lighting and shading.
- Provide a neutral background.
- Include a reference grid if appropriate.
- Display the original file name.
- Calculate and display model dimensions.

### Viewer Controls

- Rotate the model.
- Zoom in and out.
- Pan the camera.
- Reset the camera.
- Fit the model to the viewer.
- Enter and exit fullscreen mode.
- Support touch interactions on mobile devices.

### Dimension Handling

Display:

- Width.
- Depth.
- Height.

STL files do not contain standardized unit information.

For the initial implementation, assume that the uploaded STL
coordinates represent millimeters and document this assumption.

### Error Handling

- Handle corrupted STL files.
- Handle empty geometries.
- Handle loading and parsing errors.
- Handle unsupported WebGL environments.
- Handle excessively complex models gracefully.
- Provide a way to replace an invalid model.

### Performance Requirements

- Avoid unnecessary geometry re-parsing.
- Avoid unnecessary component re-rendering.
- Dispose of Three.js geometries and materials when no longer needed.
- Release object URLs when no longer needed.
- Lazy-load the viewer where appropriate.
- Maintain reasonable performance on mobile devices.

### Acceptance Criteria

- The customer's actual STL model is displayed.
- The model can be rotated, zoomed, and inspected.
- Model dimensions are displayed correctly under the stated unit assumption.
- The viewer works on desktop and supported mobile browsers.
- Invalid models produce understandable error messages.

---

## Phase 7 — Printing Configuration Panel

### Objective

Allow customers to customize the printing specifications of their model.

The provided reference screenshot should be used only as a functional
reference for supported settings.

Do not reproduce its UI/UX design.

The configuration panel should follow ICA Print's branding and resemble
the existing product detail page experience.

### 7.1 Material Selection

Initially support the following mock material options:

- PLA
- PETG
- ABS
- TPU

Each material option should support:

- Unique identifier.
- Display name.
- Short description.
- Availability status.
- Supported colors.

### Suggested Default

PLA

### 7.2 Color Selection

Implement a visual color selector using color swatches.

Initial mock colors:

- Black
- White
- Grey
- Red
- Blue
- Green
- Yellow
- Orange
- Purple
- Pink
- Light Pink
- Brown
- Gold
- Silver
- Beige
- Ivory
- Mint
- Sky Blue

Requirements:

- Clearly highlight the selected color.
- Display the selected color name.
- Support unavailable colors.
- Filter available colors according to the selected material.
- Update the rendered 3D model's color when the selection changes.
- Provide accessible labels for color selection.

### Suggested Default

Black

### 7.3 Printing Quality

Provide four quality presets.

| Quality  | Layer Height |
|----------|--------------|
| Draft    | 0.28 mm      |
| Standard | 0.20 mm     |
| High     | 0.16 mm     |
| Fine     | 0.12 mm      |

These presets are provisional frontend mock values.

Requirements:

- Clearly display each quality option.
- Display the corresponding layer height.
- Provide a concise explanation of the difference between quality levels.
- Allow only one quality option to be selected.

### Suggested Default

Standard — 0.20 mm

### 7.4 Infill Density

Implement an infill density selector.

Requirements:

- Use a slider or appropriate existing storefront input component.
- Display the selected percentage.
- Explain infill density using customer-friendly terminology.
- Support configurable minimum and maximum values.
- Implement basic frontend validation.

Initial mock configuration:

- Minimum: 10%
- Maximum: 100%
- Step: 5%
- Default: 20%

### 7.5 Configuration State Management

Maintain a structured configuration containing:

- Selected material.
- Selected color.
- Selected quality.
- Selected layer height.
- Selected infill percentage.
- Model dimensions.

Requirements:

- Use typed configuration objects.
- Keep mock configuration options separate from UI components.
- Ensure configuration changes are reflected immediately.
- Validate selections on the frontend.
- Prevent unsupported mock configuration combinations.
- Reset incompatible selections when the material changes.
- Structure the implementation for future backend integration.

### Acceptance Criteria

- Customers can configure all printing specifications.
- Selected options are clearly highlighted.
- The viewer updates when the selected color changes.
- Configuration state remains consistent.
- Invalid combinations cannot be selected.
- The panel works on desktop and mobile.

---

## Phase 8 — Quantity, Pricing, and Add to Cart

### Objective

Make custom printing behave like a normal product purchasing experience.

### 8.1 Quantity Selection

Requirements:

- Reuse the existing storefront quantity selector where possible.
- Provide increment and decrement controls.
- Set the minimum quantity to one.
- Prevent invalid quantities.
- Maintain quantity in the configuration state.

### 8.2 Pricing Display

Implement a frontend-only pricing section.

Display:

- Mock unit price.
- Selected quantity.
- Mock total price.
- Currency consistent with the storefront.

Requirements:

- Use mock pricing data.
- Update the total when the quantity changes.
- Provide quotation loading, success, and error states.
- Clearly distinguish mock quotations from production quotations.
- Keep the pricing interface separate from rendering and configuration logic.

Do not implement a real pricing algorithm.

Do not calculate actual material consumption or printing duration.

### 8.3 Add to Cart

Requirements:

- Reuse the existing storefront Add to Cart button.
- Match the existing product detail page styling.
- Disable the button when required configuration is invalid.
- Implement loading and success states.
- Preserve the selected file reference and printing specifications
  in temporary frontend state.
- Connect the button to a mock cart adapter.
- Use the same cart interaction patterns as standard products.

### Scope Restrictions

- Do not create actual custom Medusa line items.
- Do not create artificial products in the existing Medusa catalog.
- Do not send mock prices to the production Medusa backend.
- Do not modify checkout totals using frontend-calculated prices.
- Do not place real orders using mock printing items.

### Acceptance Criteria

- Customers can select the desired quantity.
- Mock total prices update correctly.
- The Add to Cart button behaves consistently with standard products.
- Valid configurations can be added to the mock cart experience.

---

## Phase 9 — Cart and Checkout Frontend Experience

### Objective

Ensure custom printing items visually integrate with the existing
shopping cart and purchasing experience.

### Requirements

Create a frontend representation of a custom printing cart item.

Display:

- Custom 3D Print product name.
- Original STL file name.
- Model preview or placeholder thumbnail.
- Material.
- Color.
- Printing quality.
- Infill percentage.
- Quantity.
- Mock unit price.
- Mock total price.

### Cart Behavior

- Support displaying multiple custom printing items.
- Support displaying standard and custom products together.
- Support mock quantity updates.
- Support removing custom printing items.
- Reuse existing cart layout and components where practical.
- Keep custom printing specifications readable without creating clutter.

### Checkout Requirements

- Preserve the existing Medusa checkout UI.
- Do not build a separate custom printing checkout.
- Do not duplicate shipping, address, or payment components.
- Preserve existing checkout functionality for standard products.
- Provide a frontend-only preview of custom printing checkout integration.

Actual checkout and order creation for custom printing items must remain
unavailable until the backend integration is implemented.

### Acceptance Criteria

- Custom printing items are displayed consistently with standard products.
- Printing specifications are visible in the cart.
- Mock custom items can be updated and removed.
- Existing standard product checkout remains functional.
- No real order can be submitted using mock custom printing data.

---

## Phase 10 — Frontend Testing and Polishing

### Objective

Ensure the complete frontend customer experience is reliable,
consistent, and ready for backend integration.

### Functional Testing

- Navigation to the Custom 3D Printing page.
- Desktop and mobile menu behavior.
- Drag-and-drop file selection.
- Native file browser selection.
- Binary STL rendering.
- ASCII STL rendering.
- Invalid file handling.
- Oversized file handling.
- Configuration page navigation.
- Direct navigation without a selected file.
- Model rotation, zooming, and panning.
- Model dimensions.
- Material selection.
- Color selection and viewer updates.
- Quality selection.
- Infill selection.
- Quantity selection.
- Mock pricing updates.
- Mock Add to Cart behavior.
- Custom cart item presentation.
- File replacement.
- Configuration reset behavior.

### UI/UX Testing

- Desktop responsiveness.
- Tablet responsiveness.
- Mobile responsiveness.
- Visual consistency with the storefront.
- Loading states.
- Error states.
- Empty states.
- Disabled states.
- Keyboard accessibility.
- Touch interactions.

### Technical Testing

- TypeScript compilation.
- Linting.
- Production build.
- Component stability.
- Client-side memory management.
- Three.js resource cleanup.
- Browser compatibility.
- Existing storefront regression testing.

### Acceptance Criteria

- All frontend functionality operates as expected.
- Existing e-commerce functionality remains unaffected.
- No unresolved TypeScript or linting errors introduced.
- The storefront builds successfully.
- The complete frontend customer journey is ready for backend integration.

---

## 3. Data Models

Define appropriate TypeScript types for the following entities.

Adapt all naming and structures to the existing project conventions.

### Uploaded Model

- File identifier.
- Original file name.
- File size.
- File format.
- Local file reference.
- Model dimensions.
- Validation status.

### Material Option

- Identifier.
- Name.
- Description.
- Availability.
- Supported color identifiers.

### Color Option

- Identifier.
- Name.
- Hexadecimal color value.
- Availability.

### Quality Option

- Identifier.
- Name.
- Description.
- Layer height.

### Print Configuration

- Model reference.
- Material identifier.
- Color identifier.
- Quality identifier.
- Layer height.
- Infill percentage.
- Quantity.

### Quotation Preview

- Configuration reference.
- Mock unit price.
- Mock total price.
- Currency.
- Loading state.
- Error state.

### Custom Printing Cart Item

- Temporary item identifier.
- Model reference.
- File name.
- Preview thumbnail.
- Print configuration.
- Quantity.
- Mock unit price.
- Mock total price.

---

## 4. Frontend Architecture Requirements

Organize the implementation into logical responsibilities.

Suggested components:

- CustomPrintingPage
- FileUploadSection
- FileDropzone
- HowItWorksSection
- FAQSection
- PrintConfigurationPage
- ModelViewer
- ModelViewerControls
- ModelInformation
- PrintConfigurationPanel
- MaterialSelector
- ColorSelector
- QualitySelector
- InfillSelector
- QuantitySelector
- QuotationSummary
- CustomPrintAddToCart
- CustomPrintCartItem

Suggested supporting modules:

- STL parsing and validation utilities.
- Model dimension calculation utilities.
- Printing configuration types.
- Mock printing options.
- Mock quotation adapter.
- Mock cart adapter.
- Client-side file and configuration state management.

These names are suggestions, not mandatory conventions.

Inspect the existing repository and follow its organizational patterns.

---

## 5. Backend Integration Readiness

Although backend functionality is excluded from this implementation,
the frontend should be structured to support future integration with:

- File upload and object storage APIs.
- Supported material and color APIs.
- Printing configuration validation APIs.
- Slicing and quotation APIs.
- Quotation persistence.
- Medusa custom cart line-item workflows.
- Order metadata persistence.
- Admin file download functionality.

Keep mock functionality isolated behind replaceable interfaces.

Avoid hardcoding mock data directly into presentation components.

---

## 6. Out of Scope

The following features must not be implemented during this milestone:

- Backend API development.
- Medusa backend modifications.
- Database schema changes.
- AWS S3 or other cloud storage integration.
- Server-side STL processing.
- Server-side file validation.
- Mesh repair.
- Slicing engine integration.
- G-code generation.
- Actual material consumption estimation.
- Actual printing time estimation.
- Production pricing calculations.
- Persistent quotations.
- Real custom Medusa cart line-item creation.
- Real custom printing order creation.
- Admin dashboard modifications.
- Email notifications.
- Physical printer integration.
- Production scheduling.
- Additional 3D file formats.
- Multi-color printing.
- Multiple models within a single configuration.
- Browser-based 3D model editing.

---

## 7. Definition of Done

The frontend implementation is considered complete when a customer can:

1. Navigate to Custom 3D Printing from the main menu.
2. Understand how the service works.
3. Read frequently asked questions.
4. Select a valid STL file.
5. Navigate automatically to the configuration page.
6. Visualize the actual uploaded 3D model.
7. Rotate, zoom, pan, and inspect the model.
8. View the model dimensions.
9. Select the printing material.
10. Select the printing color.
11. Preview the selected color on the rendered model.
12. Select printing quality.
13. Select infill density.
14. Select quantity.
15. View a mock quotation.
16. Add the configured model to a mock shopping cart.
17. Review the custom printing specifications in the cart.
18. Preview how custom printing will integrate with standard checkout.

The existing Medusa commerce experience must remain unaffected.

---

## 8. Implementation Order

| Phase | Description                              |
|-------|------------------------------------------|
| 1     | Empty page initialization and navigation |
| 2     | File upload section                      |
| 3     | How It Works section                     |
| 4     | Frequently Asked Questions               |
| 5     | Configuration page and routing           |
| 6     | Interactive STL model viewer             |
| 7     | Printing configuration panel             |
| 8     | Quantity, pricing, and Add to Cart       |
| 9     | Cart and checkout frontend experience    |
| 10    | Testing and polishing                    |

---

## 9. Instructions for Codex

Begin by inspecting the existing repository, including:

- Storefront architecture.
- Routing structure.
- Navigation components.
- Existing design system.
- Product detail page components.
- Shopping cart implementation.
- State management approach.
- Localization conventions.
- Installed dependencies.
- Existing development and testing conventions.
- Applicable AGENTS.md instructions.

Do not begin implementing all phases at once.

Start with Phase 1 only.

After completing Phase 1:

1. Summarize the implementation.
2. List all created and modified files.
3. Explain any architectural decisions.
4. Report verification and test results.
5. Report any existing issues discovered.
6. Stop and wait for approval before proceeding to Phase 2.

Repeat this process for every subsequent phase.

---

## 10. Fit with the current ICA Print storefront

These notes describe the proposed implementation in this repository. Implementation starts after the plan discussion, with the existing approval gate between phases.

### Routes and navigation

- Add `/[countryCode]/custom-printing` under the storefront’s `(main)` route group. Its [shared layout](../apps/storefront/src/app/%5BcountryCode%5D/%28main%29/layout.tsx) already provides the header and footer. Phase 1 can use an empty page with a descriptive browser title.
- Add one entry to the existing [Menu popover](../apps/storefront/src/modules/layout/components/side-menu/index.tsx), which the header renders on desktop and mobile. [LocalizedClientLink](../apps/storefront/src/modules/common/components/localized-client-link/index.tsx) carries the country prefix. Verify the link from both viewport sizes and after changing countries.

### Landing page and configuration

- Use the storefront’s existing content width, typography, spacing, border and foreground tokens, and [shared UI components](../apps/storefront/src/modules/common/components/ui/index.tsx). Give file selection the primary button treatment and keep the upload input available to keyboard users.
- Place an ordered four-step section below the upload, followed by the FAQ. The [product accordion](../apps/storefront/src/modules/products/components/product-tabs/accordion.tsx) provides an existing visual pattern and uses Radix. Give FAQ triggers visible question text and an accessible name.
- Model the configuration layout on the [product detail template](../apps/storefront/src/modules/products/templates/index.tsx) with a preview beside a narrower settings panel on desktop. Stack the preview, settings, and quote on mobile. Reuse the shared button and the product option treatments. The [product action component](../apps/storefront/src/modules/products/components/product-actions/index.tsx) currently submits one unit to the real cart, so build quantity and mock purchase behavior specifically for this flow.
- Keep feature code in `src/modules/custom-printing` and page entry points under `src/app/[countryCode]/(main)/custom-printing`. Keep the file in a client provider shared by the landing and configuration routes from Phase 5. Client-side navigation preserves it, while refresh or direct entry without a file returns the customer to the upload page. When Phase 9 needs draft items on the cart route, place the shared draft provider above the print and cart routes, passing server-rendered content through it.
- Defer the WebGL dependencies until Phase 6. Three.js, React Three Fiber, and Drei are absent from the storefront’s [declared dependencies](../apps/storefront/package.json). Verify compatibility with the installed React and Next.js versions before choosing the viewer stack. Handle file size at selection and guard geometry complexity before rendering. State the millimeter assumption next to displayed dimensions.

### Quotation and cart preview

- Keep fixtures and the mock quote adapter in the feature module. Use the active region’s currency and the storefront’s price formatting. Label the quote as an estimate for the preview and retain only temporary client-side drafts.
- Add a clearly labeled custom-print preview section within the existing [cart layout](../apps/storefront/src/modules/cart/templates/index.tsx), including when the Medusa cart is empty. Display provisional prices with the draft items, outside the Medusa [cart totals](../apps/storefront/src/modules/cart/templates/summary.tsx). Keep the existing checkout action scoped to actual Medusa items. A draft-only cart can show the checkout preview with no order action.
- Verify both a draft-only cart and a mixed cart. Confirm that updating a draft quantity or removing a draft leaves the Medusa cart and checkout amount intact.

### Suggested approval points

- Phase 1 can use the shared Menu on both viewport sizes. A separate persistent desktop shortcut would change the header and can be decided during the plan discussion.
- For the prototype, confirm whether the file and draft items should clear on refresh. In-memory state satisfies the plan and gives customers a clear recovery path back to file selection.
- Confirm real material availability and delivery wording before replacing provisional settings and FAQ copy.
