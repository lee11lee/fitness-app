// iPhone/iPad oder nicht: Texte, Siri und die Installation unterscheiden sich
const agent = navigator.userAgent;
export const IOS = /iPhone|iPad|iPod/.test(agent) || (/Mac/.test(agent) && navigator.maxTouchPoints > 1);
export const DEVICE = IOS ? 'iPhone' : 'Handy';
// Läuft die App vom Home-Bildschirm?
export const INSTALLED = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
