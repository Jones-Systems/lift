export { mountUiCustomizationRoutes, type UiCustomizationRouteBindings } from './routes.js';
export { createUiCustomizationService, projectUiCustomizationDocument, projectUiCustomizationReceipt, UI_CUSTOMIZATION_DOCUMENT_KIND,
  UI_CUSTOMIZATION_RECEIPT_FIELDS, type UiCustomizationView } from './service.js';
export { defaultUiCustomizationConfig } from './defaults.js';
export { resolveUiTheme, suggestReadableColor, themePresets, contrast, contrastPairs, contrastFailures } from './theme.js';
export * from './schemas.js';
export { projectV2ToV1, upgrade } from './compatibility.js';
