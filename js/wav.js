// Baut WAV-Dateien aus rohen Mono-Tonwerten. Gebraucht von Pieptönen, Gemini-Stimme und Spracheingabe.

const HEADER_BYTES = 44;

// samples: Tonwerte als Bytes, bits: 8 oder 16 je Tonwert
export function wavBlob(samples, rate, bits) {
  const header = new DataView(new ArrayBuffer(HEADER_BYTES));
  const text = (offset, chars) => [...chars].forEach((c, i) => header.setUint8(offset + i, c.charCodeAt(0)));
  const bytesPerSample = bits / 8;
  text(0, 'RIFF');
  header.setUint32(4, HEADER_BYTES - 8 + samples.byteLength, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  header.setUint32(16, 16, true); // Länge dieses Abschnitts
  header.setUint16(20, 1, true); // unkomprimiert (PCM)
  header.setUint16(22, 1, true); // ein Kanal
  header.setUint32(24, rate, true);
  header.setUint32(28, rate * bytesPerSample, true);
  header.setUint16(32, bytesPerSample, true);
  header.setUint16(34, bits, true);
  text(36, 'data');
  header.setUint32(40, samples.byteLength, true);
  return new Blob([header, samples], { type: 'audio/wav' });
}
