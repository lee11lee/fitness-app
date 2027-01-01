// Merkt sich vor dem ersten Bild, welches Design gilt, sonst blitzt kurz das andere auf. Läuft als einziges Skript schon im Kopf
// der Seite (index.html), darum kein Modul. Umgeschaltet wird in js/ui/design.js, dort stehen auch die Designs
document.documentElement.dataset.design = ['2', '3', '4'].find(number => number === localStorage.getItem('fitnessapp.design')) || '1';
