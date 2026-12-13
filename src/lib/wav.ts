/**
 * O modelo de TTS devolve áudio PCM cru (16-bit, mono, 24 kHz por padrão),
 * sem cabeçalho. Servir esse PCM como se fosse WAV faz o navegador falhar
 * ao decodificar — ou reproduzir a fala distorcida/robótica. Aqui o PCM é
 * embrulhado num cabeçalho WAV válido; áudio que já é WAV passa intacto.
 */
export function isWavBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WAVE'
  );
}

function parsePcmFormat(mimeType?: string): { sampleRate: number; channels: number } {
  let sampleRate = 24000;
  let channels = 1;
  if (mimeType) {
    const rateMatch = /rate=(\d+)/i.exec(mimeType);
    if (rateMatch) {
      const parsed = Number.parseInt(rateMatch[1], 10);
      if (Number.isFinite(parsed) && parsed > 0) sampleRate = parsed;
    }
    const channelsMatch = /channels=(\d+)/i.exec(mimeType);
    if (channelsMatch) {
      const parsed = Number.parseInt(channelsMatch[1], 10);
      if (Number.isFinite(parsed) && parsed > 0) channels = parsed;
    }
  }
  return { sampleRate, channels };
}

export function wrapPcm16ToWav(pcm: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const bitsPerSample = 16;
  const blockAlign = channels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // tamanho do chunk fmt
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * Garante que o áudio sintetizado seja um WAV reproduzível.
 * Formatos já comprimidos (MP3/OGG) são devolvidos como vieram.
 */
export function ensureWavBuffer(buffer: Buffer, mimeType?: string): Buffer {
  if (isWavBuffer(buffer)) return buffer;
  const mime = (mimeType ?? '').toLowerCase();
  const looksCompressed =
    mime.includes('mpeg') ||
    mime.includes('mp3') ||
    mime.includes('ogg') ||
    mime.includes('opus') ||
    buffer.toString('ascii', 0, 3) === 'ID3' ||
    buffer.toString('ascii', 0, 4) === 'OggS';
  if (looksCompressed) return buffer;
  const { sampleRate, channels } = parsePcmFormat(mimeType);
  return wrapPcm16ToWav(buffer, sampleRate, channels);
}
