import React, { useMemo, useState } from 'react';
import {
  Cloud,
  ImagePlus,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  TORAJO_CAST_LIST,
  clearCustomCharacterAsset,
  setCustomCharacterAsset,
} from '../data/assets.ts';
import { PATTERN_MODULES, WORDS_CATALOG } from '../data/curriculum.ts';
import {
  getDominantDifficultyDescription,
  getHomeActivitySuggestions,
} from '../engine/adaptiveEngine.ts';
import type { AppState, TorajoCharacterId } from '../types/pedagogy.ts';
import { OfficialCharacterAvatar } from './CharacterCompanion.tsx';

interface ParentDashboardProps {
  appState: AppState;
  customAssets: Partial<Record<TorajoCharacterId, string>>;
  onAssetsChanged: () => void;
  onUnlockAllPatterns: () => void;
  guardianEmail: string | null;
  cloudSyncing: boolean;
  cloudError: string | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onResetProgress: () => Promise<void>;
}

async function prepareAuthorizedImageDataUrl(file: File): Promise<string> {
  if ((file.type === 'image/png' || file.type === 'image/webp') && file.size <= 400 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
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
      img.onerror = () => reject(new Error('Falha ao ler imagem'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
    reader.readAsDataURL(file);
  });
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  appState,
  customAssets,
  onAssetsChanged,
  onUnlockAllPatterns,
  guardianEmail,
  cloudSyncing,
  cloudError,
  onGoogleSignIn,
  onGoogleSignOut,
  onSyncNow,
  onResetProgress,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [answer, setAnswer] = useState('');
  const [wrongAttempt, setWrongAttempt] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const challenge = useMemo(() => ({ a: 14, b: 8, expected: 22 }), []);

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md p-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-slate-800">
            <Lock className="h-5 w-5 text-slate-600" />
            <h1 className="text-lg font-bold">Área dos Responsáveis</h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Acesso exclusivo para adultos. Resolva o cálculo abaixo para continuar:
          </p>
          <p className="mt-4 text-center text-2xl font-bold text-slate-900 tabular-nums">
            Quanto é {challenge.a} + {challenge.b}?
          </p>
          <input
            type="number"
            inputMode="numeric"
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value);
              setWrongAttempt(false);
            }}
            placeholder="Digite o resultado"
            className="mt-4 min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-center text-lg font-semibold text-slate-900 focus:border-slate-600 focus:outline-none"
          />
          {wrongAttempt && (
            <p className="mt-2 text-center text-xs font-medium text-rose-700">
              Confira o resultado da soma e tente novamente.
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              if (Number(answer) === challenge.expected) {
                setUnlocked(true);
              } else {
                setWrongAttempt(true);
              }
            }}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-5 py-3 text-sm font-bold text-white hover:bg-slate-900"
          >
            <Unlock className="h-4 w-4" /> Entrar no Painel
          </button>
        </div>
      </div>
    );
  }

  const mvpModules = PATTERN_MODULES.filter((m) => m.availableInMvp);
  const masteredList = mvpModules.filter((m) => appState.mastery[m.id]?.mastered);
  const totalMinutes = Math.round(
    appState.sessions.reduce((acc, s) => acc + s.durationSeconds, 0) / 60,
  );
  const suggestions = getHomeActivitySuggestions(appState);

  const handleUploadAsset = async (charId: TorajoCharacterId, file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await prepareAuthorizedImageDataUrl(file);
      setCustomCharacterAsset(charId, dataUrl);
      onAssetsChanged();
      setUploadStatus(`Imagem oficial salva para ${charId.toUpperCase()} neste aparelho.`);
    } catch {
      setUploadStatus('Não foi possível processar esta imagem. Tente um arquivo PNG ou JPG.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pb-12">
      {/* Resumo e Conta em Nuvem */}
      <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900">
              Acompanhamento · {appState.profile.nickname}
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-500">
              Observação pedagógica do ritmo de leitura. Este painel não substitui avaliação especializada nem emite diagnósticos clínicos.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
            <ShieldCheck className="h-4 w-4" /> Sem anúncios · Coleta mínima de dados
          </span>
        </div>

        {/* Sincronização segura com Cloud SQL */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Cloud className="h-4 w-4 text-emerald-600" />
              {guardianEmail
                ? `Sincronizado na nuvem (${guardianEmail})`
                : 'Salvamento automático ativo neste aparelho'}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {guardianEmail
                ? 'O progresso da criança é salvo com segurança no banco de dados relacional.'
                : 'Conecte sua conta Google se desejar guardar o progresso na nuvem e usar em outro tablet ou celular.'}
            </p>
            {cloudError && <p className="mt-1 text-xs font-bold text-rose-700">{cloudError}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            {guardianEmail ? (
              <>
                <button
                  type="button"
                  disabled={cloudSyncing}
                  onClick={onSyncNow}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-white px-4 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${cloudSyncing ? 'animate-spin' : ''}`} />
                  {cloudSyncing ? 'Sincronizando...' : 'Sincronizar agora'}
                </button>
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-white px-4 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" /> Sair
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={cloudSyncing}
                onClick={onGoogleSignIn}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                {cloudSyncing ? 'Conectando...' : 'Conectar conta Google'}
              </button>
            )}
          </div>
        </div>

        {/* KPIs */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-bold text-slate-600">Sessões concluídas</p>
            <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
              {appState.sessions.length}
            </p>
          </div>
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-bold text-slate-600">Tempo total</p>
            <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
              {totalMinutes} min
            </p>
          </div>
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-bold text-slate-600">Padrões dominados</p>
            <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
              {masteredList.length}/{mvpModules.length}
            </p>
          </div>
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-bold text-slate-600">Moedas & Palavras</p>
            <p className="mt-1 text-xl font-black text-slate-900 tabular-nums">
              {appState.coins} · {Object.keys(appState.collectedWords).length}
            </p>
          </div>
        </div>
      </div>

      {/* Gerenciador de Imagens Oficiais do Mundo Torajo */}
      <div className="rounded-3xl border-2 border-indigo-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black text-slate-900">
              <ImagePlus className="h-5 w-5 text-indigo-600" />
              Arquivos Oficiais do Mundo Torajo
            </h2>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
              Para exibir apenas as imagens autorizadas (fundo transparente, sem cortes e sem inventar personagens), envie os arquivos PNG de <strong>Azedo, Linn, Morajo, Pessy e Margo</strong> (e dos demais personagens) abaixo ou em{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                public/assets/torajo/
              </code>
              .
            </p>
          </div>
        </div>

        {uploadStatus && (
          <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
            {uploadStatus}
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TORAJO_CAST_LIST.map((char) => {
            const hasCustom = Boolean(customAssets[char.id]);
            return (
              <div
                key={char.id}
                className="flex items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <OfficialCharacterAvatar
                    character={char}
                    sizeClass="h-12 w-12"
                    customAssets={customAssets}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-slate-900">{char.name}</p>
                    <p className="truncate text-[11px] font-semibold text-slate-500">
                      {char.expectedFileName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center rounded-xl border-2 border-indigo-300 bg-white px-2.5 text-xs font-extrabold text-indigo-800 hover:bg-indigo-50">
                    Enviar
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => handleUploadAsset(char.id, e.target.files?.[0])}
                    />
                  </label>
                  {hasCustom && (
                    <button
                      type="button"
                      aria-label={`Remover imagem de ${char.name}`}
                      onClick={() => {
                        clearCustomCharacterAsset(char.id);
                        onAssetsChanged();
                        setUploadStatus(`Imagem removida para ${char.name}.`);
                      }}
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border-2 border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Evolução por padrão silábico + opção de liberar fases */}
      <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black text-slate-900">
            Sílabas Dominadas e em Desenvolvimento
          </h2>
          <button
            type="button"
            onClick={onUnlockAllPatterns}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-extrabold text-sky-900 hover:bg-sky-100"
          >
            <Unlock className="h-3.5 w-3.5" /> Liberar todas as {mvpModules.length} fases no Mapa
          </button>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {mvpModules.map((mod) => {
            const m = appState.mastery[mod.id];
            const accuracy =
              m && m.attempts > 0 ? Math.round((m.correctAttempts / m.attempts) * 100) : 0;
            return (
              <div key={mod.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900">{mod.label}</span>
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      m?.mastered
                        ? 'text-emerald-700'
                        : m && m.attempts > 0
                        ? 'text-amber-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {m?.mastered
                      ? 'Dominado'
                      : m && m.attempts > 0
                      ? `Em progresso · ${accuracy}% acertos · ${m.independentCorrect}/3 sem pistas`
                      : 'Ainda não iniciado'}
                  </span>
                </div>
                {m && m.attempts > 0 && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {getDominantDifficultyDescription(m)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Palavras já aprendidas */}
      <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-black text-slate-900">Palavras Trabalhadas</h2>
        <p className="mt-1 text-xs font-medium text-slate-500">
          Palavras marcadas com (independente) foram lidas antes de visualizar a ilustração.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {Object.values(appState.collectedWords).map((entry) => {
            const word = WORDS_CATALOG.find((w) => w.id === entry.wordId);
            if (!word) return null;
            return (
              <span
                key={word.id}
                className={
                  entry.readWithoutImage
                    ? 'font-extrabold text-emerald-800'
                    : 'font-semibold text-slate-700'
                }
              >
                {word.word}
                {entry.readWithoutImage ? ' (independente)' : ''}
              </span>
            );
          })}
          {Object.keys(appState.collectedWords).length === 0 && (
            <p className="text-sm text-slate-500">Nenhuma palavra registrada ainda.</p>
          )}
        </div>
      </div>

      {/* Sugestões para casa */}
      <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-black text-slate-900">Sugestões de Atividades para Casa</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
          {suggestions.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </div>

      {/* Controle de dados */}
      <div className="rounded-3xl border-2 border-rose-200 bg-rose-50/70 p-4">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-extrabold text-rose-800"
          >
            <RefreshCw className="h-4 w-4" /> Reiniciar progresso
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-black text-rose-950">Confirmar reinício completo?</span>
            <button
              type="button"
              onClick={async () => {
                await onResetProgress();
                setConfirmReset(false);
              }}
              className="min-h-[40px] rounded-xl bg-rose-700 px-4 py-2 text-xs font-extrabold text-white"
            >
              Sim, reiniciar
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
