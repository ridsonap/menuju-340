// Light and dark theme. Runs in <head>, so the first paint already has the right colours.
// data-theme on <html> picks the palette in css/base.css. It follows the device; only a choice
// that differs from the device is remembered.
const THEME_KEY = 'menuju-340:tema', page = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)');
const deviceTheme = () => (dark.matches ? 'dark' : 'light');
let chosenTheme = null;
try { chosenTheme = localStorage.getItem(THEME_KEY); } catch { /* storage may be blocked */ }

const applyTheme = () => { page.dataset.theme = chosenTheme ?? deviceTheme(); };
function toggleTheme() {
  const next = page.dataset.theme === 'dark' ? 'light' : 'dark';
  chosenTheme = next === deviceTheme() ? null : next;
  try { chosenTheme ? localStorage.setItem(THEME_KEY, chosenTheme) : localStorage.removeItem(THEME_KEY); } catch { /* storage may be blocked */ }
  applyTheme();
}
dark.addEventListener('change', applyTheme);
applyTheme();
