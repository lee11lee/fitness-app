// Liste mit Ersatzübungen, auf der Übungsseite und im Training
import { exById } from '../store.js';
import { alternatives } from '../alternatives.js';
import { equal } from '../traits.js';
import { motionFor } from '../motions3d-coach.js';
import { esc } from '../format.js';
import { thumb } from '../ui/exercise-media.js';

// skip: Übungen, die nicht vorkommen sollen, attributes: was beim Antippen passiert. '' = kein Ersatz bekannt
export function alternativesHtml(exId, skip, attributes) {
  const { fits, others } = alternatives(exId, skip);
  const original = exById(exId);
  const row = ex => `<div class="ex-row" data-id="${ex.id}" ${attributes}><img src="${thumb(ex)}" alt="" loading="lazy"><div class="grow"><div class="name">${esc(ex.name)}</div><div class="meta">${esc(ex.equipment || '')}${equal(original, ex) ? '' : ' · <span class="other">andere Bewegung</span>'}${motionFor(ex) ? '' : ' · noch ohne 3D-Ansicht'}</div></div><span class="chev">›</span></div>`;
  const other = others.length ? `<h3 class="lib-h">Braucht andere Geräte</h3>${others.map(row).join('')}` : '';
  return fits.map(row).join('') + other;
}
