// Lees bevorzugte YouTube-Kanäle für Übungsvideos. Einzige Stelle dafür: Die automatische Suche (js/videos.js)
// liest sie von hier, und auch fest hinterlegte Videos (VIDEOS in js/exercises.js, KNOWN in js/photomatch.js)
// immer zuerst dort suchen. Andere Kanäle nur, wenn es dort kein passendes Video gibt.
export const CHANNELS = [
  ['Squat University', '@squatuniversity'],
  ['MTMT', '@mtmtgym'],
  ['gravitycoach', '@gravitycoachTV'],
];
export const channelText = CHANNELS.map(([name, handle]) => `${name} (${handle})`).join(', ');
