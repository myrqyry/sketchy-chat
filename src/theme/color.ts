/**
 * Converts an HSL color value to an RGB color value.
 * Assumes h, s, and l are contained in the set [0, 1] and
 * returns r, g, and b in the set [0, 255].
 *
 * @param   {number}  h       The hue
 * @param   {number}  s       The saturation
 * @param   {number}  l       The lightness
 * @return  {Array}           The RGB representation
 */
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
    let r, g, b;

    if (s === 0) {
        r = g = b = l; // achromatic
    } else {
        const hue2rgb = (p: number, q: number, t: number) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1/6) return p + (q - p) * 6 * t;
            if (t < 1/2) return q;
            if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
            return p;
        };

        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1/3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1/3);
    }

    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/**
 * Converts a hex color string to an HSL array.
 *
 * @param   {string}  hex     The hex color string
 * @return  {Array}           The HSL representation
 */
function hexToHsl(hex: string): [number, number, number] {
    let r = parseInt(hex.slice(1, 3), 16) / 255;
    let g = parseInt(hex.slice(3, 5), 16) / 255;
    let b = parseInt(hex.slice(5, 7), 16) / 255;

    let max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;

    if (max !== min) {
        let d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }

    return [h, s, l];
}


function rgbToHex(r: number, g: number, b: number): string {
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
}

function hslToHex(h: number, s: number, l: number): string {
    const [r,g,b] = hslToRgb(h,s,l);
    return rgbToHex(r,g,b);
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
const wrapHue = (hue: number) => (hue % 1 + 1) % 1;


export const generateMaterialPalette = (sourceHex: string) => {
    const [h, s, l] = hexToHsl(sourceHex);

    const baseSaturation = clamp(s, 0.4, 0.7);

    // Core Colors
    const primary = hslToHex(h, clamp(s, 0.6, 0.9), clamp(l, 0.6, 0.75));
    const primaryHover = hslToHex(h, clamp(s, 0.6, 0.9), clamp(l, 0.65, 0.8));
    const secondary = hslToHex(wrapHue(h + 0.1), baseSaturation, 0.65);
    const onPrimary = hslToHex(h, baseSaturation, 0.1);

    // Surface Colors
    const background = hslToHex(h, 0.10, 0.10);
    const surface = hslToHex(h, 0.10, 0.15);
    const surfaceHover = hslToHex(h, 0.12, 0.20);
    const border = hslToHex(h, 0.10, 0.05);

    // Text Colors
    const onSurface = hslToHex(h, 0.1, 0.90);
    const onSurfaceSecondary = hslToHex(h, 0.08, 0.70);
    const onSurfaceTertiary = hslToHex(h, 0.05, 0.45);
    
    // Containers
    const primaryContainer = `rgba(${hslToRgb(h, clamp(s, 0.6, 0.9), clamp(l, 0.6, 0.75)).join(', ')}, 0.2)`;

    // Status Colors (fixed hues for semantic meaning)
    const error = hslToHex(0, baseSaturation, 0.6); // Red
    const success = hslToHex(1/3, baseSaturation, 0.6); // Green
    const warning = hslToHex(1/6, baseSaturation, 0.7); // Yellow/Orange
    const info = hslToHex(0.6, baseSaturation, 0.7); // Blue

    // Task Colors (derived from source hue for thematic consistency)
    const taskWriting = hslToHex(wrapHue(h + 0.3), baseSaturation, 0.65); // Green-ish
    const taskEditing = hslToHex(wrapHue(h - 0.1), baseSaturation, 0.7); // Purple/Magenta-ish
    const taskResearch = hslToHex(wrapHue(h + 0.6), baseSaturation, 0.65); // Blue-ish
    const taskReview = hslToHex(wrapHue(h + 0.15), baseSaturation, 0.7); // Orange/Yellow-ish
    
    const taskWritingBg = `rgba(${hslToRgb(wrapHue(h + 0.3), baseSaturation, 0.65).join(', ')}, 0.15)`;
    const taskEditingBg = `rgba(${hslToRgb(wrapHue(h - 0.1), baseSaturation, 0.7).join(', ')}, 0.15)`;
    const taskResearchBg = `rgba(${hslToRgb(wrapHue(h + 0.6), baseSaturation, 0.65).join(', ')}, 0.15)`;
    const taskReviewBg = `rgba(${hslToRgb(wrapHue(h + 0.15), baseSaturation, 0.7).join(', ')}, 0.15)`;


    return {
        '--color-primary': primary,
        '--color-primary-hover': primaryHover,
        '--color-secondary': secondary,
        '--color-on-primary': onPrimary,
        '--color-background': background,
        '--color-surface': surface,
        '--color-surface-hover': surfaceHover,
        '--color-border': border,
        '--color-on-surface': onSurface,
        '--color-on-surface-secondary': onSurfaceSecondary,
        '--color-on-surface-tertiary': onSurfaceTertiary,
        '--color-primary-container': primaryContainer,
        '--color-error': error,
        '--color-success': success,
        '--color-warning': warning,
        '--color-info': info,
        '--color-task-writing': taskWriting,
        '--color-task-editing': taskEditing,
        '--color-task-research': taskResearch,
        '--color-task-review': taskReview,
        '--color-task-writing-bg': taskWritingBg,
        '--color-task-editing-bg': taskEditingBg,
        '--color-task-research-bg': taskResearchBg,
        '--color-task-review-bg': taskReviewBg,
    };
};