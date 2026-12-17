export const workspaceRequest = import.meta.env.PUBLIC_MYSAMPLE_DEMO === 'true'
  ? async (path: string, options?: RequestInit) => (await import('../demo/storage')).request(path, options)
  : (path: string, options?: RequestInit) => fetch(path, options);
