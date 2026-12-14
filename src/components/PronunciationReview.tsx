import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileAudio,
  ImagePlus,
  Search,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  TORAJO_CAST,
  TORAJO_CAST_LIST,
  clearCustomCharacterAsset,
  setCustomCharacterAsset,
} from '../data/assets.ts';
import { PATTERN_MODULES, WORDS_CATALOG } from '../data/curriculum.ts';
import { audioEngine, type AudioStatusInfo } from '../engine/audioEngine.ts';
import {
  buildCharacterAudioKey,
  buildSyllableAudioKey,
  buildSyllableRefAudioKey,
  buildWordAudioKey,
  deleteCustomAudio,
  hasCustomSyllableWav,
  importBatchWavFiles,
  listCustomAudioKeys,
  saveCustomAudio,
  subscribeCustomAudioChanges,
} from '../engine/customAudioStore.ts';
import { resolveSyllablePhonetics } from '../lib/ptbrPhonetics.ts';
import { syllabifyPtBr } from '../lib/ptbrSyllabifier.ts';
import type { SyllablePatternId, TorajoCharacterId } from '../types/pedagogy.ts';
import { OfficialCharacterAvatar } from './CharacterCompanion.tsx';
import { WordIllustration } from './WordIllustration.tsx';
import { WordSyllableReader } from './WordSyllableReader.tsx';

interface PronunciationReviewProps {
  customAssets: Partial<Record<TorajoCharacterId, string>>;
  onAssetsChanged: () => void;
}

const FILTER_OPTIONS: Array<{ id: 'ALL' | SyllablePatternId; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'SIMPLES', label: 'Simples' },
  { id: 'NH', label: 'NH' },
  { id: 'LH', label: 'LH' },
  { id: 'CH', label: 'CH' },
  { id: 'BR', label: 'BR' },
  { id: 'PR', label: 'PR' },
  { id: 'TR', label: 'TR' },
  { id: 'ÃO', label: 'ÃO' },
];

const PRIORITY_AUTHORIZED_CHARS: TorajoCharacterId[] = [
  'azedo',
  'linn',
  'morajo',
  'pessy',
  'margo',
];

const QUICK_SYLLABLE_TEST_WORDS = [
  'COROA',
  'CARRO',
  'PASSARINHO',
  'COELHO',
  'AVIÃO',
  'SAÚDE',
  'NASCER',
  'RAINHA',
  'BRIGADEIRO',
];

async function readImageFilePreservingAlpha(file: File): Promise<string> {
  if ((file.type === 'image/png' || file.type === 'image/webp') && file.size <= 400 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Erro ao ler imagem'));
      reader.readAsDataURL(file);
    });
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 512;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas indisponível'));
          return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Falha ao processar imagem'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
    reader.readAsDataURL(file);
  });
}

export const PronunciationReview: React.FC<PronunciationReviewProps> = ({
  customAssets,
  onAssetsChanged,
}) => {
  const [selectedPattern, setSelectedPattern] = useState<'ALL' | SyllablePatternId>('ALL');
  const [selectedChar, setSelectedChar] = useState<TorajoCharacterId>('torajo');
  const [customAudioKeys, setCustomAudioKeys] = useState<Set<string>>(() => new Set());
  const [audioStatus, setAudioStatus] = useState<AudioStatusInfo>(() => audioEngine.getStatus());
  const [notice, setNotice] = useState<string | null>(null);
  const [validatorInput, setValidatorInput] = useState('COROA');

  useEffect(() => {
    const refreshKeys = () => {
      listCustomAudioKeys().then((keys) => setCustomAudioKeys(new Set(keys)));
    };
    refreshKeys();
    const unsubAudio = subscribeCustomAudioChanges(refreshKeys);
    const unsubStatus = audioEngine.subscribeStatus(setAudioStatus);
    return () => {
      unsubAudio();
      unsubStatus();
    };
  }, []);

  const filteredWords = useMemo(() => {
    if (selectedPattern === 'ALL') return WORDS_CATALOG;
    return WORDS_CATALOG.filter((w) => w.targetPattern === selectedPattern);
  }, [selectedPattern]);

  const missingAuthorizedNames = useMemo(() => {
    return PRIORITY_AUTHORIZED_CHARS.filter(
      (id) => !customAssets[id] && !TORAJO_CAST[id]?.portraitImage,
    ).map((id) => TORAJO_CAST_LIST.find((c) => c.id === id)?.name ?? id);
  }, [customAssets]);

  const validatedSeg = useMemo(() => syllabifyPtBr(validatorInput), [validatorInput]);

  const handleBatchWavUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const result = await importBatchWavFiles(files);
      if (result.imported.length > 0 && result.skipped.length === 0) {
        setNotice(
          `${result.imported.length} arquivo(s) WAV importado(s): ${result.imported
            .slice(0, 6)
            .map((i) => i.targetLabel)
            .join(', ')}${result.imported.length > 6 ? '...' : ''}.`,
        );
      } else if (result.imported.length > 0) {
        setNotice(
          `${result.imported.length} importado(s) e ${result.skipped.length} ignorado(s) (${result.skipped.join(', ')}). Nomeie como co.wav, ro.wav, a.wav ou coroa.wav.`,
        );
      } else {
        setNotice(
          `Nenhum arquivo associado. Nomeie os arquivos WAV pela sílaba ou palavra (ex.: co.wav, ro.wav, a.wav, coroa.wav).`,
        );
      }
    } catch {
      setNotice('Não foi possível importar os arquivos WAV selecionados.');
    }
  };

  const handleAudioUpload = async (key: string, label: string, file?: File) => {
    if (!file) return;
    try {
      await saveCustomAudio(key, file);
      setNotice(`Áudio salvo para "${label}". Ele terá prioridade sobre o sintetizador.`);
    } catch {
      setNotice(`Não foi possível salvar o áudio de "${label}".`);
    }
  };

  const handleCharacterPngUpload = async (charId: TorajoCharacterId, charName: string, file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await readImageFilePreservingAlpha(file);
      setCustomCharacterAsset(charId, dataUrl);
      onAssetsChanged();
      setNotice(`Imagem autorizada salva para ${charName} (fundo transparente preservado).`);
    } catch {
      setNotice(`Não foi possível processar a imagem de ${charName}.`);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 pb-16">
      {/* Cabeçalho da Conferência */}
      <section className="rounded-3xl border-2 border-sky-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">
              Conferência de Pronúncia, Sílabas e WAVs
            </h1>
            <p className="mt-1 text-sm font-medium leading-relaxed text-slate-600">
              Sistema de segmentação silábica oficial em português brasileiro (ex.:{' '}
              <strong>COROA → CO - RO - A</strong>, 3 sílabas), com reprodução sequencial pelos
              arquivos WAV enviados e vozes personalizadas dos personagens em todas as explicações.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2 whitespace-nowrap">
              <FileAudio className="h-4 w-4" />
              Importar WAVs em lote (ou ZIP)
              <input
                type="file"
                multiple
                accept="audio/wav,audio/*,.zip,application/zip"
                className="sr-only"
                onChange={(e) => {
                  handleBatchWavUpload(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => {
                audioEngine.stop();
                for (const wordItem of filteredWords) {
                  const mod = PATTERN_MODULES.find((m) => m.id === wordItem.targetPattern);
                  const hostCharId = mod?.hostCharacter ?? selectedChar;
                  wordItem.syllables.forEach((syl, idx) => {
                    audioEngine.playSyllable(syl, {
                      wordContext: wordItem.word,
                      wordId: wordItem.id,
                      syllableIndex: idx,
                      characterId: hostCharId,
                      audioUrl: wordItem.syllableAudioUrls?.[idx],
                    });
                  });
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-4 py-2 text-xs font-black text-white hover:bg-sky-600 active:translate-y-0.5 active:border-b-2 whitespace-nowrap"
            >
              <Volume2 className="h-4 w-4" />
              Testar sílabas ({filteredWords.length})
            </button>

            <button
              type="button"
              onClick={() => audioEngine.stop()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-rose-200 border-b-4 bg-rose-50 px-4 py-2 text-xs font-black text-rose-800 hover:bg-rose-100 active:translate-y-0.5 active:border-b-2 whitespace-nowrap"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Parar áudios
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-700">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Vozes personalizadas dos personagens (pt-BR):{' '}
              <strong className={audioStatus.hasCustomCharacterVoices ? 'text-emerald-700' : 'text-amber-700'}>
                {audioStatus.hasCustomCharacterVoices
                  ? 'Ativas (sem voz robótica)'
                  : 'Indisponível no momento (sem substituição robótica)'}
              </strong>
            </span>
            <span>·</span>
            <span>TTS robótico do navegador: bloqueado</span>
          </div>

          <button
            type="button"
            onClick={() => audioEngine.setStrictSyllableWavOnly(!audioStatus.strictSyllableWavOnly)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-black transition-colors ${
              audioStatus.strictSyllableWavOnly
                ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                : 'border-amber-300 bg-amber-100 text-amber-900'
            }`}
          >
            {audioStatus.strictSyllableWavOnly
              ? 'Modo estrito WAV: ATIVO (não inventa sílabas)'
              : 'Modo estrito WAV: DESATIVADO'}
          </button>
        </div>

        <p className="mt-2.5 text-[11px] font-semibold text-slate-500">
          Dica de importação em lote: nomeie os arquivos pela sílaba ou palavra (ex.:{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">co.wav</code>,{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">ro.wav</code>,{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">a.wav</code>,{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">coroa_1_ro.wav</code> ou{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">coroa.wav</code>).
        </p>

        {audioStatus.ptBrNotice && (
          <p className="mt-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950">
            {audioStatus.ptBrNotice}
          </p>
        )}

        {notice && (
          <p className="mt-3 rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
            {notice}
          </p>
        )}
      </section>

      {/* Validador e Leitor Silábico Oficial (pt-BR) */}
      <section className="rounded-3xl border-2 border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black text-slate-900">
              <Search className="h-5 w-5 text-emerald-600" />
              Validador Silábico Oficial (pt-BR)
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-600">
              Teste qualquer palavra com hiato, dígrafo, encontro consonantal ou letras duplicadas
              sem acrescentar letras nem consoantes inexistentes.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={validatorInput}
            onChange={(e) => setValidatorInput(e.target.value)}
            placeholder="Digite uma palavra (ex.: COROA, CARRO, SAÚDE)"
            className="min-h-[48px] flex-1 rounded-2xl border-2 border-slate-300 px-4 text-lg font-black uppercase text-slate-900 focus:border-emerald-500 focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {QUICK_SYLLABLE_TEST_WORDS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setValidatorInput(preset)}
                className={`min-h-[40px] rounded-xl border px-3 py-1 text-xs font-black transition-colors ${
                  validatedSeg.word === preset
                    ? 'border-emerald-600 bg-emerald-500 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {validatedSeg.word && (
          <div className="mt-4 space-y-4 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
              <span className="rounded-xl bg-white px-2.5 py-1 text-slate-800 border border-slate-200">
                Divisão: {validatedSeg.syllables.join(' - ')} ({validatedSeg.syllableCount}{' '}
                {validatedSeg.syllableCount === 1 ? 'sílaba' : 'sílabas'})
              </span>
              {validatedSeg.hasHiatus && (
                <span className="rounded-xl bg-sky-100 px-2.5 py-1 text-sky-900">Hiato</span>
              )}
              {validatedSeg.hasDigraph && (
                <span className="rounded-xl bg-indigo-100 px-2.5 py-1 text-indigo-900">Dígrafo</span>
              )}
              {validatedSeg.hasConsonantCluster && (
                <span className="rounded-xl bg-amber-100 px-2.5 py-1 text-amber-900">
                  Encontro consonantal
                </span>
              )}
              {validatedSeg.hasDoubledLetters && (
                <span className="rounded-xl bg-rose-100 px-2.5 py-1 text-rose-900">
                  Letras duplicadas
                </span>
              )}
            </div>

            <WordSyllableReader
              word={validatedSeg.word}
              characterId={selectedChar}
              customAudioKeys={customAudioKeys}
            />

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
              <span className="text-xs font-bold text-slate-600">
                Enviar WAV por sílaba de referência:
              </span>
              {validatedSeg.syllables.map((syl, idx) => {
                const refKey = buildSyllableRefAudioKey(syl);
                const hasRef = customAudioKeys.has(refKey);
                return (
                  <label
                    key={`${syl}-${idx}`}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-extrabold ${
                      hasRef
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {hasRef ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    {syl}.wav
                    <input
                      type="file"
                      accept="audio/wav,audio/*"
                      className="sr-only"
                      onChange={(e) => {
                        handleAudioUpload(refKey, `Sílaba ${syl}`, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Vozes e Imagens Autorizadas dos Personagens */}
      <section className="rounded-3xl border-2 border-indigo-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              Personagens, Vozes e Imagens Autorizadas
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-600">
              Cada personagem mantém sua voz personalizada nas explicações, dicas, perguntas e palavras.
            </p>
          </div>
          {missingAuthorizedNames.length > 0 && (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-950">
              Faltam PNGs transparentes de: <strong>{missingAuthorizedNames.join(', ')}</strong>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TORAJO_CAST_LIST.map((char) => {
            const isSelected = selectedChar === char.id;
            const charAudioKey = buildCharacterAudioKey(char.id);
            const hasCustomAudio = customAudioKeys.has(charAudioKey);
            const hasPng = Boolean(customAssets[char.id] || char.portraitImage);

            return (
              <div
                key={char.id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border-2 p-3.5 transition-all ${
                  isSelected
                    ? `${char.borderClass} ${char.softBgClass}`
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <OfficialCharacterAvatar
                    character={char}
                    sizeClass="h-16 w-16"
                    customAssets={customAssets}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedChar(char.id)}
                        className="text-left text-base font-black text-slate-900 hover:underline"
                      >
                        {char.name}
                      </button>
                      {isSelected && (
                        <span className="text-[11px] font-black text-emerald-700">Voz ativa</span>
                      )}
                    </div>
                    <p className="truncate text-[11px] font-semibold text-slate-600">
                      {char.role}
                    </p>
                    <p className="mt-0.5 text-[11px] font-bold text-slate-500">
                      Imagem: {hasPng ? 'Carregada' : `Aguardando ${char.expectedFileName}`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChar(char.id);
                      audioEngine.speakWithCharacterVoice({
                        characterId: char.id,
                        text: char.catchphrase,
                        context: 'greeting',
                        voiceConfig: {
                          useCharacterGreetingClip: true,
                          interrupt: true,
                        },
                      });
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-b-2 border-sky-700 bg-sky-500 px-3 py-1.5 text-xs font-black text-white hover:bg-sky-600"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Testar voz
                  </button>

                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-indigo-300 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-indigo-800 hover:bg-indigo-50">
                    <ImagePlus className="h-3.5 w-3.5" /> PNG
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      className="sr-only"
                      onChange={(e) =>
                        handleCharacterPngUpload(char.id, char.name, e.target.files?.[0])
                      }
                    />
                  </label>

                  {customAssets[char.id] && (
                    <button
                      type="button"
                      aria-label={`Remover imagem de ${char.name}`}
                      onClick={() => {
                        clearCustomCharacterAsset(char.id);
                        onAssetsChanged();
                      }}
                      className="flex min-h-[38px] min-w-[36px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-50">
                    <Upload className="h-3.5 w-3.5" /> Áudio
                    <input
                      type="file"
                      accept="audio/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleAudioUpload(charAudioKey, `Voz ${char.name}`, e.target.files?.[0])
                      }
                    />
                  </label>

                  {hasCustomAudio && (
                    <button
                      type="button"
                      aria-label={`Remover áudio de ${char.name}`}
                      onClick={() => deleteCustomAudio(charAudioKey)}
                      className="flex min-h-[38px] min-w-[36px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filtro por módulo */}
      <div className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setSelectedPattern(opt.id)}
            className={`min-h-[42px] rounded-2xl border-2 border-b-4 px-4 py-1.5 text-xs font-black transition-all active:translate-y-0.5 active:border-b-2 whitespace-nowrap ${
              selectedPattern === opt.id
                ? 'border-emerald-700 bg-emerald-500 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Lista completa de palavras e sílabas contextualizadas */}
      <div className="space-y-4">
        {filteredWords.map((wordItem) => {
          const mod = PATTERN_MODULES.find((m) => m.id === wordItem.targetPattern);
          const hostCharId = mod?.hostCharacter ?? selectedChar;
          const wordKey = buildWordAudioKey(wordItem.id);
          const hasCustomWordAudio = customAudioKeys.has(wordKey);

          return (
            <article
              key={wordItem.id}
              className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <WordIllustration
                    illustrationId={wordItem.illustrationId}
                    word={wordItem.word}
                  />
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-2xl font-black tracking-wide text-slate-900">
                        {wordItem.word}
                      </h3>
                      <span className="text-xs font-extrabold text-sky-800">
                        {wordItem.syllables.join(' - ')} ({wordItem.syllables.length}{' '}
                        {wordItem.syllables.length === 1 ? 'sílaba' : 'sílabas'})
                      </span>
                      <span className="text-xs font-extrabold text-emerald-700">
                        · Grupo: {wordItem.targetPattern}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      {wordItem.friendlySentence}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.playSyllablesThenWord(wordItem, hostCharId, true)
                    }
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
                  >
                    <Volume2 className="h-4 w-4" /> Sílabas em ordem
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.speakWithCharacterVoice({
                        characterId: hostCharId,
                        text: wordItem.word,
                        context: 'word',
                        voiceConfig: {
                          wordId: wordItem.id,
                          audioUrl: wordItem.audioUrl,
                          interrupt: true,
                        },
                      })
                    }
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-2 border-sky-300 border-b-4 bg-sky-50 px-3.5 py-2 text-xs font-black text-sky-900 hover:bg-sky-100 active:translate-y-0.5 active:border-b-2"
                  >
                    <Volume2 className="h-4 w-4" /> Palavra
                  </button>

                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
                    {hasCustomWordAudio ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {hasCustomWordAudio ? 'WAV OK' : 'Subir WAV'}
                    <input
                      type="file"
                      accept="audio/wav,audio/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleAudioUpload(wordKey, wordItem.word, e.target.files?.[0])
                      }
                    />
                  </label>

                  {hasCustomWordAudio && (
                    <button
                      type="button"
                      aria-label={`Remover áudio de ${wordItem.word}`}
                      onClick={() => deleteCustomAudio(wordKey)}
                      className="flex min-h-[44px] min-w-[40px] items-center justify-center rounded-2xl border-2 border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Sílabas individuais com status WAV e fonética contextual */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {wordItem.syllables.map((syl, idx) => {
                  const phon = resolveSyllablePhonetics(syl, wordItem.word, idx);
                  const sylKey = buildSyllableAudioKey(wordItem.id, idx);
                  const hasSpecificWav = customAudioKeys.has(sylKey);
                  const hasAnyWav = Boolean(
                    wordItem.syllableAudioUrls?.[idx] ||
                      hasCustomSyllableWav(customAudioKeys, syl, wordItem.id, idx),
                  );

                  return (
                    <div
                      key={`${wordItem.id}-${idx}`}
                      className={`flex flex-col justify-between rounded-2xl border-2 p-3 ${
                        hasAnyWav
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : phon.isWeakR || phon.requiresRecordedAudio
                          ? 'border-amber-300 bg-amber-50/60'
                          : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xl font-black text-slate-900">{syl}</span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-black ${
                              hasAnyWav
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {hasAnyWav ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" /> WAV OK
                              </>
                            ) : (
                              <>
                                <AlertCircle className="h-3 w-3" /> Sem WAV
                              </>
                            )}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[11px] font-bold text-indigo-700">
                          /{phon.ipa}/ · {phon.phenomenon}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            audioEngine.playSyllable(syl, {
                              wordContext: wordItem.word,
                              wordId: wordItem.id,
                              syllableIndex: idx,
                              characterId: hostCharId,
                              audioUrl: wordItem.syllableAudioUrls?.[idx],
                              interrupt: true,
                            })
                          }
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border-b-2 border-sky-700 bg-sky-500 px-2.5 py-1 text-xs font-black text-white hover:bg-sky-600"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> Ouvir
                        </button>

                        <label
                          className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                          title={`Enviar arquivo WAV para a sílaba ${syl} de ${wordItem.word}`}
                        >
                          {hasSpecificWav ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          <input
                            type="file"
                            accept="audio/wav,audio/*"
                            className="sr-only"
                            onChange={(e) =>
                              handleAudioUpload(
                                sylKey,
                                `${syl} (${wordItem.word})`,
                                e.target.files?.[0],
                              )
                            }
                          />
                        </label>

                        {hasSpecificWav && (
                          <button
                            type="button"
                            aria-label={`Remover áudio da sílaba ${syl}`}
                            onClick={() => deleteCustomAudio(sylKey)}
                            className="flex min-h-[38px] min-w-[34px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
