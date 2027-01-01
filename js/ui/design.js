// Aussehen der App. Design 1 (css/style.css) ist die Grundlage, Design 2 hat Farbflächen und runde Knöpfe (css/design2.css).
// Mint hat den Aufbau von Design 2, Taubenblau den von Design 1, beide mit eigenen Farben (css/palettes.css).
// Die Wahl gilt für dieses Gerät und liegt neben den Daten der App, nicht darin. Vor dem ersten Bild liest sie design-start.js
const KEY = 'fitnessapp.design';
const root = document.documentElement;

// name: Knopf in den Einstellungen, hint: Satz darunter, bar: Farbe der Leisten des Browsers und von Android,
// areas: Aufbau mit Farbflächen und Tagesfigur, stage: freigestellte Bilder auf dunkler Bühne (img/nacht)
export const DESIGNS = {
  1: { name: 'Design 1', hint: 'Dunkelgrau und Messing, wie bisher.', bar: '#000000' },
  2: { name: 'Design 2', hint: 'Ruhige Farbflächen, runde Knöpfe und die Figur auf dunkler Bühne.', bar: '#272C38', areas: true, stage: true },
  3: { name: 'Mint', hint: 'Hell: Mint mit Mineralgrün und etwas Kupfer.', bar: '#415855', areas: true, stage: true },
  4: { name: 'Taubenblau', hint: 'Aufbau wie Design 1, in Taubenblau und Senfgelb.', bar: '#465966', stage: true },
};

// Nummer des gewählten Designs
export const design = () => Number(root.dataset.design);
// Hat das gewählte Design Farbflächen und eine Figur je Tag?
export const hasAreas = () => !!DESIGNS[design()].areas;
// Stehen die Figuren auf der dunklen Bühne?
export const hasStage = () => !!DESIGNS[design()].stage;

// Färbt die Leisten des Geräts passend
function showThemeColor() {
  document.querySelector('meta[name="theme-color"]').content = DESIGNS[design()].bar;
}
// Wechselt das Design. Wer es aufruft, zeichnet danach die Ansicht neu, denn Bilder und Aufbau hängen davon ab
export function setDesign(number) {
  localStorage.setItem(KEY, number);
  root.dataset.design = number;
  showThemeColor();
}
showThemeColor();
