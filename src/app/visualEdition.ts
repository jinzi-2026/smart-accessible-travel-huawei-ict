export type VisualEdition = 'mech' | 'native';

const STORAGE_KEY = 'smart-travel-visual-edition';

export function readInitialVisualEdition(): VisualEdition {
  try {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('theme');
      if (param === 'native' || param === 'mech') return param;
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'native' || stored === 'mech') return stored;
    }
  } catch {
    // Ignore restricted storage contexts.
  }
  return 'native';
}

export function applyVisualEdition(edition: VisualEdition) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.visualEdition = edition;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
      meta.content = edition === 'mech' ? '#090b0f' : '#0e7c47';
    }
  }
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, edition);
    }
  } catch {
    // Ignore restricted storage contexts.
  }
}
