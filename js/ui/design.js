// Design 1 (Graphit und Messing, css/style.css) oder Design 2 (Farbflächen und Nachtbühne, zusätzlich css/design2.css).
// Die Wahl gilt für dieses Gerät und liegt neben den Daten der App, nicht darin. Vor dem ersten Bild liest sie design-start.js
const KEY = 'fitnessapp.design';
const THEME_COLORS = { 1: '#000000', 2: '#272C38' }; // Leisten des Browsers und von Android
const root = document.documentElement;

// Gewähltes Design, 1 oder 2
export const design = () => (root.dataset.design === '2' ? 2 : 1);

// Färbt die Leisten des Geräts passend
function showThemeColor() {
  document.querySelector('meta[name="theme-color"]').content = THEME_COLORS[design()];
}
// Wechselt das Design. Wer es aufruft, zeichnet danach die Ansicht neu, denn Design 2 hat eigene Bilder
export function setDesign(number) {
  localStorage.setItem(KEY, number);
  root.dataset.design = number;
  showThemeColor();
}
showThemeColor();
