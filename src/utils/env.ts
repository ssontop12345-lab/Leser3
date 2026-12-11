export function isPreviewEnvironment(): boolean {
  return typeof __IS_PREVIEW_ENV__ !== 'undefined'
    ? __IS_PREVIEW_ENV__
    : Boolean(import.meta.env.DEV);
}
