export const stockLengths = [22, 30, 40];
export const printProfiles = ['small', 'large', 'full'] as const;
export const defaultLabelPreferences = {
  length: 40,
  safetyMargin: 1.5,
  density: 3,
  profile: 'small' as typeof printProfiles[number],
  applyDetectedSize: true,
};
const storageKey = 'mysample-label-preferences';

export function readLabelPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    return {
      length: stockLengths.includes(saved.length) ? saved.length as number : defaultLabelPreferences.length,
      safetyMargin: Number.isFinite(saved.safetyMargin) && saved.safetyMargin >= 0 ? saved.safetyMargin as number : defaultLabelPreferences.safetyMargin,
      density: Number.isInteger(saved.density) && saved.density >= 1 && saved.density <= 5 ? saved.density as number : defaultLabelPreferences.density,
      profile: printProfiles.includes(saved.profile) ? saved.profile as typeof printProfiles[number] : defaultLabelPreferences.profile,
      applyDetectedSize: saved.applyDetectedSize !== false,
    };
  } catch {
    return { ...defaultLabelPreferences };
  }
}

export function saveLabelPreferences(preferences: typeof defaultLabelPreferences) {
  localStorage.setItem(storageKey, JSON.stringify(preferences));
}
