import React from 'react';
import ReactDOM from 'react-dom/client';
import './src/styles.css';
import App from './App';
import { ThemeProvider, DEFAULT_THEME_STORAGE_KEY } from './src/theme/ThemeProvider';

const urlTheme = typeof window !== 'undefined'
  ? new URLSearchParams(window.location.search).get('theme')
  : null;

if (urlTheme) {
  const clean = urlTheme.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(clean)) {
    try {
      localStorage.setItem(DEFAULT_THEME_STORAGE_KEY, JSON.stringify({
        themeId: 'material-you',
        variationIndex: 0,
        accentIndex: 0,
        materialYouSourceColor: clean,
      }));
    } catch (e) {
      console.warn('Failed to save theme config from URL param', e);
    }
  } else if (/^[a-z]+$/.test(clean) && clean.length <= 20) {
    try {
      localStorage.setItem(DEFAULT_THEME_STORAGE_KEY, JSON.stringify({
        themeId: clean,
        variationIndex: 0,
        accentIndex: 0,
      }));
    } catch (e) {
      console.warn('Failed to save theme config from URL param', e);
    }
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>
);