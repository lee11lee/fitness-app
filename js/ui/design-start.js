// Merkt sich vor dem ersten Bild, welches Design gilt, sonst blitzt kurz das andere auf. Läuft als einziges Skript schon im Kopf
// der Seite (index.html), darum kein Modul. Umgeschaltet wird in js/ui/design.js
document.documentElement.dataset.design = localStorage.getItem('fitnessapp.design') === '2' ? '2' : '1';
