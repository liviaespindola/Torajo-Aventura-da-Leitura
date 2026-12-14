/**
 * Sílabas com WAV embutido no app: funcionam sem importação manual.
 * Um WAV importado na Conferência continua tendo prioridade sobre o embutido.
 */
export const BUNDLED_SYLLABLE_KEYS: ReadonlySet<string> = new Set(["A", "BA", "BAR", "BE", "BI", "BO", "BRA", "BRE", "BRI", "BRO", "BRU", "BÃO", "CA", "CE", "CHA", "CHE", "CHI", "CHO", "CHU", "CHÃO", "CO", "CÃO", "DE", "DEI", "E", "FEI", "FO", "GA", "IA", "JO", "JÃO", "LA", "LE", "LHA", "LHE", "LHI", "LHO", "LHU", "LI", "LO", "LÃO", "MA", "ME", "MI", "MO", "MÃO", "NA", "NE", "NHA", "NHE", "NHI", "NHO", "NHU", "NI", "NO", "PA", "PAR", "PI", "PO", "PRA", "PRE", "PRI", "PRIN", "PRO", "PRU", "PÃO", "RA", "RO", "SA", "TAR", "TE", "TI", "TO", "TRA", "TRE", "TRI", "TRO", "TRU", "TÃO", "VA", "VE", "VI", "VO", "ZE", "brigadeiro:3", "capivara:3", "casa:1", "coroa:1", "princesa:2", "ÃO", "ÇO"]);

const blobUrlCache = new Map<string, string>();

export function hasBundledSyllableWav(
  syllable: string,
  wordId?: string,
  syllableIndex?: number,
): boolean {
  if (wordId && typeof syllableIndex === 'number') {
    if (BUNDLED_SYLLABLE_KEYS.has(`${wordId.toLowerCase()}:${syllableIndex}`)) return true;
  }
  return BUNDLED_SYLLABLE_KEYS.has(syllable.trim().normalize('NFC').toUpperCase());
}

export async function resolveBundledSyllableUrl(
  syllable: string,
  wordId?: string,
  syllableIndex?: number,
): Promise<string | null> {
  const candidates: string[] = [];
  if (wordId && typeof syllableIndex === 'number') {
    candidates.push(`${wordId.toLowerCase()}:${syllableIndex}`);
  }
  candidates.push(syllable.trim().normalize('NFC').toUpperCase());
  const key = candidates.find((c) => BUNDLED_SYLLABLE_KEYS.has(c));
  if (!key) return null;
  const cached = blobUrlCache.get(key);
  if (cached) return cached;
  const { BUNDLED_SYLLABLE_AUDIO } = await import('./bundledSyllableData.ts');
  const base64 = BUNDLED_SYLLABLE_AUDIO[key];
  if (!base64) return null;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  blobUrlCache.set(key, url);
  return url;
}
