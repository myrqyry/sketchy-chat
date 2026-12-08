import type { Theme } from './types';

export const THEMES: Theme[] = [
  {
    id: 'material-you',
    name: 'Material You',
    variations: ['Generated'],
    accentColors: ['Default'],
    generative: true,
  },
  {
    id: 'dracula',
    name: 'Dracula',
    variations: ['Default', 'Soft', 'High Contrast'],
    accentColors: ['Purple', 'Pink', 'Cyan', 'Green', 'Orange', 'Yellow'],
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    variations: ['Mocha', 'Macchiato', 'Frappé'],
    accentColors: ['Lavender', 'Blue', 'Sapphire', 'Mauve', 'Rosewater', 'Flamingo', 'Pink', 'Red', 'Maroon', 'Peach', 'Yellow', 'Green', 'Teal', 'Sky'],
  },
  {
    id: 'rose-pine',
    name: 'Rosé Pine',
    variations: ['Default', 'Moon'],
    accentColors: ['Iris', 'Rose', 'Gold', 'Pine', 'Foam', 'Love'],
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    variations: ['Night', 'Storm'],
    accentColors: ['Purple', 'Blue', 'Cyan', 'Green', 'Orange', 'Red'],
  },
  {
    id: 'gruvbox-dark',
    name: 'Gruvbox Dark',
    variations: ['Medium', 'Hard', 'Soft'],
    accentColors: ['Yellow', 'Orange', 'Red', 'Green', 'Aqua', 'Blue', 'Purple'],
  },
  {
    id: 'one-dark-pro',
    name: 'One Dark Pro',
    variations: ['Default'],
    accentColors: ['Blue', 'Purple', 'Green', 'Red', 'Yellow'],
  },
  {
    id: 'night-owl',
    name: 'Night Owl',
    variations: ['Default'],
    accentColors: ['Blue', 'Purple', 'Teal', 'Green', 'Orange', 'Red'],
  },
  {
    id: 'cobalt2',
    name: 'Cobalt2',
    variations: ['Default'],
    accentColors: ['Yellow', 'Orange', 'Cyan', 'Green', 'Pink', 'Red'],
  },
  {
    id: 'shades-of-purple',
    name: 'Shades of Purple',
    variations: ['Default'],
    accentColors: ['Yellow', 'Green', 'Blue', 'Pink', 'Red'],
  },
  {
    id: 'material-theme',
    name: 'Material Theme',
    variations: ['Darker', 'Ocean', 'Palenight'],
    accentColors: ['Blue', 'Light Blue', 'Green', 'Purple', 'Orange', 'Red'],
  },
  {
    id: 'evergreen',
    name: 'Evergreen',
    variations: ['Default', 'Forest'],
    accentColors: ['Green', 'Blue', 'Purple', 'Red', 'Orange'],
  },
  {
    id: 'nord',
    name: 'Nord',
    variations: ['Default'],
    accentColors: ['Frost Blue', 'Frost Green', 'Frost Teal', 'Polar Night Blue', 'Red', 'Orange', 'Yellow', 'Purple'],
  },
  {
    id: 'solarized-dark',
    name: 'Solarized Dark',
    variations: ['Default'],
    accentColors: ['Blue', 'Violet', 'Green', 'Yellow', 'Orange', 'Red', 'Magenta', 'Cyan'],
  },
  {
    id: 'monokai-pro',
    name: 'Monokai Pro',
    variations: ['Machine'],
    accentColors: ['Yellow', 'Orange', 'Pink', 'Purple', 'Green', 'Blue'],
  },
  {
    id: 'vscode-dark-plus',
    name: 'VS Code Dark',
    variations: ['Dark+', 'Dark (Visual Studio)'],
    accentColors: ['Blue', 'Light Blue', 'Green', 'Purple', 'Orange', 'Red'],
  },
];

export const DEFAULT_THEME_ID = 'material-you';