/** A model and effort of the session's provider, picked from `claudex models`. */
export interface CustomModel {
  model: string;
  effort: string;
}

export interface ModelCatalog {
  providers: {
    id: string;
    label: string;
    models: { id: string; label: string }[];
  }[];
  efforts: string[];
}

/**
 * Whether `claudex kitty` can give the provider's sessions a browser. Codex takes no MCP servers,
 * so claudex refuses it any browser but none.
 */
export function takesBrowser(provider: string): boolean {
  return provider === 'claude';
}
