/** A model and effort of the session's provider, picked from `claudex models`. */
export interface CustomModel {
  model: string;
  effort: string;
}

export interface ModelCatalog {
  providers: {
    id: string;
    label: string;
    /** Whether `claudex kitty` can give the provider's sessions a browser. */
    browser: boolean;
    models: { id: string; label: string }[];
  }[];
  efforts: string[];
}

export function takesBrowser(catalog: ModelCatalog, provider: string): boolean {
  return catalog.providers.some(
    (entry) => entry.id === provider && entry.browser
  );
}
