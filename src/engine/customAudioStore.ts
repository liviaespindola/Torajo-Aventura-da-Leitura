import { WORDS_CATALOG } from '../data/curriculum.ts';
import { syllabifyPtBr } from '../lib/ptbrSyllabifier.ts';
import { hasBundledSyllableWav, resolveBundledSyllableUrl } from './bundledSyllables.ts';

const DB_NAME = 'torajo_custom_audio_v1';
const STORE_NAME = 'audio_clips';
const DB_VERSION = 1;

export type CustomAudioScope = 'syllable' | 'syllable-ref' | 'word' | 'character';

export function buildSyllableAudioKey(wordId: string, syllableIndex: number): string {
  return `syllable:${wordId.trim().toLowerCase()}:${syllableIndex}`;
}

export function buildSyllableRefAudioKey(syllable: string): string {
  return `syllable-ref:${syllable.trim().normalize('NFC').toUpperCase()}`;
}

export function buildWordAudioKey(wordId: string): string {
  return `word:${wordId.trim().toLowerCase()}`;
}

export function buildCharacterAudioKey(characterId: string): string {
  return `character:${characterId.trim().toLowerCase()}`;
}

const memoryBlobUrlCache = new Map<string, string>();
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

export function subscribeCustomAudioChanges(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste navegador'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro ao abrir banco de áudio'));
  });
}

export async function saveCustomAudio(key: string, file: Blob): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao salvar áudio'));
  });
  db.close();

  const existingUrl = memoryBlobUrlCache.get(key);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
    memoryBlobUrlCache.delete(key);
  }
  notifyListeners();
}

export async function deleteCustomAudio(key: string): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(reqError(tx.error));
  });
  db.close();

  const existingUrl = memoryBlobUrlCache.get(key);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
    memoryBlobUrlCache.delete(key);
  }
  notifyListeners();
}

function reqError(err: DOMException | null): Error {
  return err ?? new Error('Erro no banco de áudio');
}

export async function getCustomAudioUrl(key: string): Promise<string | null> {
  const cached = memoryBlobUrlCache.get(key);
  if (cached) return cached;

  try {
    const db = await openAudioDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    memoryBlobUrlCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

export async function listCustomAudioKeys(): Promise<string[]> {
  try {
    const db = await openAudioDb();
    const keys = await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve((req.result as IDBValidKey[]).map(String));
      req.onerror = () => reject(req.error);
    });
    db.close();
    return keys;
  } catch {
    return [];
  }
}

/**
 * Verifica de forma síncrona se a sílaba possui arquivo WAV enviado
 * (específico da palavra+posição ou referência global da sílaba).
 */
export function hasCustomSyllableWav(
  keys: Set<string>,
  syllable: string,
  wordId?: string,
  syllableIndex?: number,
): boolean {
  if (wordId && typeof syllableIndex === 'number') {
    if (keys.has(buildSyllableAudioKey(wordId, syllableIndex))) {
      return true;
    }
  }
  if (keys.has(buildSyllableRefAudioKey(syllable))) return true;
  // Pacote de sílabas embutido no app: tem WAV mesmo sem importação manual.
  return hasBundledSyllableWav(syllable, wordId, syllableIndex);
}

/**
 * Resolve o áudio WAV da sílaba na ordem:
 * 1) Sílaba específica da palavra importada (wordId + syllableIndex)
 * 2) Referência WAV da sílaba importada (syllable-ref:<SÍLABA>)
 * 3) Pacote de sílabas embutido no app (contextual e depois genérica)
 */
export async function resolveSyllableWavUrl(
  syllable: string,
  wordId?: string,
  syllableIndex?: number,
): Promise<string | null> {
  if (wordId && typeof syllableIndex === 'number') {
    const wordSpecific = await getCustomAudioUrl(buildSyllableAudioKey(wordId, syllableIndex));
    if (wordSpecific) return wordSpecific;
  }
  const refClip = await getCustomAudioUrl(buildSyllableRefAudioKey(syllable));
  if (refClip) return refClip;
  return resolveBundledSyllableUrl(syllable, wordId, syllableIndex);
}

export interface BatchWavImportResult {
  imported: Array<{ fileName: string; key: string; targetLabel: string }>;
  skipped: string[];
}

function normalizeAsciiForMatch(text: string): string {
  return text
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}


/**
 * Extrai os áudios de um ZIP (pacote de sílabas) sem biblioteca externa,
 * usando DecompressionStream nativo do navegador. Suporta entradas
 * armazenadas (stored) e comprimidas com deflate, inclusive em pastas.
 */
async function extractZipAudioFiles(zipFile: File): Promise<File[]> {
  const buffer = await zipFile.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  // Localiza o End Of Central Directory (assinatura 0x06054b50)
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65536); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ZIP inválido');
  const total = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder('utf-8');
  const files: File[] = [];
  for (let n = 0; n < total; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const entryName = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    offset += 46 + nameLen + extraLen + commentLen;
    const baseName = entryName.split('/').pop() ?? '';
    if (!baseName || entryName.endsWith('/')) continue;
    const ext = baseName.split('.').pop()?.toLowerCase() ?? '';
    if (!['wav', 'mp3', 'ogg', 'm4a', 'webm'].includes(ext)) continue;
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
    let data: BlobPart;
    if (method === 0) {
      data = compressed.slice();
    } else if (method === 8) {
      const stream = new Blob([compressed.slice()])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
      data = await new Response(stream).arrayBuffer();
    } else {
      continue;
    }
    files.push(new File([data], baseName, { type: `audio/${ext === 'mp3' ? 'mpeg' : ext}` }));
  }
  return files;
}

/**
 * Importa vários arquivos WAV de uma vez (ou um ZIP com os WAVs dentro), associando automaticamente pelo nome do arquivo:
 * - `coroa_1_ro.wav` ou `coroa-ro.wav` -> sílaba específica da palavra COROA
 * - `co.wav`, `ro.wav`, `a.wav`, `ão.wav`, `nho.wav` -> referência WAV da sílaba
 * - `coroa.wav`, `capivara.wav` -> palavra inteira (e monossílabas como `pao.wav` também como sílaba)
 */
export async function importBatchWavFiles(files: FileList | File[]): Promise<BatchWavImportResult> {
  const selected = Array.from(files);
  const list: File[] = [];
  for (const file of selected) {
    if (file.name.toLowerCase().endsWith('.zip')) {
      list.push(...(await extractZipAudioFiles(file)));
    } else {
      list.push(file);
    }
  }
  const imported: Array<{ fileName: string; key: string; targetLabel: string }> = [];
  const skipped: string[] = [];

  for (const file of list) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const isAudio =
      file.type.startsWith('audio/') || ['wav', 'mp3', 'ogg', 'm4a', 'webm'].includes(ext);
    if (!isAudio) {
      skipped.push(file.name);
      continue;
    }

    const baseRaw = file.name.replace(/\.[^.]+$/, '').trim().normalize('NFC');
    const baseUpper = baseRaw.toUpperCase();
    const baseAscii = normalizeAsciiForMatch(baseRaw);

    // 1. Formato word_index_syllable ou word-syllable (ex.: coroa_1_ro.wav, coroa-ro.wav)
    const compositeMatch = baseRaw.match(/^([a-zA-ZÀ-ÿçÇ]+)[_-](\d+)(?:[_-]([a-zA-ZÀ-ÿçÇ]+))?$/);
    if (compositeMatch) {
      const wordPart = normalizeAsciiForMatch(compositeMatch[1]);
      const idx = Number(compositeMatch[2]);
      const wordEntry = WORDS_CATALOG.find(
        (w) => w.id === wordPart || normalizeAsciiForMatch(w.word) === wordPart,
      );
      if (wordEntry && Number.isInteger(idx) && idx >= 0 && idx < wordEntry.syllables.length) {
        const key = buildSyllableAudioKey(wordEntry.id, idx);
        await saveCustomAudio(key, file);
        imported.push({
          fileName: file.name,
          key,
          targetLabel: `${wordEntry.syllables[idx]} (${wordEntry.word})`,
        });
        continue;
      }
    }

    const pairMatch = baseRaw.match(/^([a-zA-ZÀ-ÿçÇ]+)[_-]([a-zA-ZÀ-ÿçÇ]+)$/);
    if (pairMatch) {
      const wordPart = normalizeAsciiForMatch(pairMatch[1]);
      const sylPart = pairMatch[2].normalize('NFC').toUpperCase();
      const wordEntry = WORDS_CATALOG.find(
        (w) => w.id === wordPart || normalizeAsciiForMatch(w.word) === wordPart,
      );
      if (wordEntry) {
        const idx = wordEntry.syllables.findIndex(
          (s) => s.normalize('NFC').toUpperCase() === sylPart,
        );
        if (idx >= 0) {
          const key = buildSyllableAudioKey(wordEntry.id, idx);
          await saveCustomAudio(key, file);
          imported.push({
            fileName: file.name,
            key,
            targetLabel: `${wordEntry.syllables[idx]} (${wordEntry.word})`,
          });
          continue;
        }
      }
    }

    // 2. Palavra inteira do catálogo (ex.: coroa.wav, capivara.wav, pao.wav)
    const matchedWord = WORDS_CATALOG.find(
      (w) => w.id === baseAscii || normalizeAsciiForMatch(w.word) === baseAscii,
    );
    if (matchedWord) {
      const wordKey = buildWordAudioKey(matchedWord.id);
      await saveCustomAudio(wordKey, file);
      imported.push({
        fileName: file.name,
        key: wordKey,
        targetLabel: `Palavra ${matchedWord.word}`,
      });
      // Se for monossílaba (ex.: PÃO, MÃO, CÃO, CHÃO), registra também como sílaba WAV
      if (matchedWord.syllables.length === 1) {
        const sylKey = buildSyllableRefAudioKey(matchedWord.syllables[0]);
        await saveCustomAudio(sylKey, file);
      }
      continue;
    }

    // 3. Sílaba direta (ex.: co.wav, ro.wav, a.wav, ão.wav, nho.wav, lha.wav)
    const seg = syllabifyPtBr(baseUpper);
    if (seg.syllableCount === 1 && seg.syllables[0]) {
      const key = buildSyllableRefAudioKey(seg.syllables[0]);
      await saveCustomAudio(key, file);
      imported.push({
        fileName: file.name,
        key,
        targetLabel: `Sílaba ${seg.syllables[0]}`,
      });
      continue;
    }

    // Fallback: se o nome tem apenas letras curtas (<=5 chars), registra como referência de sílaba
    if (/^[a-zA-ZÀ-ÿçÇ]{1,5}$/.test(baseUpper)) {
      const key = buildSyllableRefAudioKey(baseUpper);
      await saveCustomAudio(key, file);
      imported.push({
        fileName: file.name,
        key,
        targetLabel: `Sílaba ${baseUpper}`,
      });
      continue;
    }

    skipped.push(file.name);
  }

  return { imported, skipped };
}
