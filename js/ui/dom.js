// Die festen Bereiche der Seite (siehe index.html) und kurze Helfer für den Zugriff
export const byId = id => document.getElementById(id);
// Wert eines Eingabefelds
export const valueOf = id => byId(id).value;
// Ist das Häkchen gesetzt?
export const isChecked = id => byId(id).checked;

export const $view = byId('view');
export const $modal = byId('modal');
export const $title = byId('title');
export const $meta = byId('meta');
// Der einzige scrollende Bereich (Rückfall: kurz nach einem Update noch die alte index.html)
export const $scroll = byId('scroll') || document.scrollingElement;

// Tippt der Nutzer gerade in ein Feld?
export const isTyping = () => !!document.activeElement?.matches('input, textarea, select');
