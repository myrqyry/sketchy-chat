const MAX_CACHE_SIZE = 500;
const colorCache = new Map<string, string>();

export const generateColor = (name: string): string => {
  if (colorCache.has(name)) {
    const color = colorCache.get(name)!;
    colorCache.delete(name);
    colorCache.set(name, color);
    return color;
  }

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (name.charCodeAt(i) + ((hash << 5) - hash)) | 0;
  }

  const color = `#${(hash & 0x00FFFFFF).toString(16).padStart(6, '0')}`;

  if (colorCache.size >= MAX_CACHE_SIZE) {
    colorCache.delete(colorCache.keys().next().value);
  }

  colorCache.set(name, color);

  return color;
};

// Clear cache periodically to prevent memory leaks
const clearColorCache = () => { colorCache.clear(); };
