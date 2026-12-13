import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mic, Play, Square, Trash2 } from 'lucide-react';
import { buildEtapa1RecordingList, type RecordingItem } from '../data/etapa1.ts';
import { buildMundo1RecordingList } from '../data/mundo1.ts';
import {
  deleteCustomAudio,
  getCustomAudioUrl,
  listCustomAudioKeys,
  saveCustomAudio,
  subscribeCustomAudioChanges,
} from '../engine/customAudioStore.ts';

/** Área dos Pais: gravar os sons da etapa 1 pelo microfone (IndexedDB local). */
export const GravarSons: React.FC = () => {
  const [keys, setKeys] = useState<Set<string>>(new Set());
  const [recordingKey, setRecordingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  // Mundo 1 primeiro; depois o restante da etapa 1 (M/L/V), sem duplicar chaves.
  const items = Array.from(
    new Map(
      [...buildMundo1RecordingList(), ...buildEtapa1RecordingList()].map((i) => [i.key, i]),
    ).values(),
  );
  const missing = items.filter((i) => !keys.has(i.key));

  useEffect(() => {
    const refresh = () => listCustomAudioKeys().then((k) => setKeys(new Set(k)));
    refresh();
    return subscribeCustomAudioChanges(refresh);
  }, []);

  const startRecording = async (item: RecordingItem) => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        await saveCustomAudio(item.key, blob);
        setRecordingKey(null);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecordingKey(item.key);
    } catch {
      setError('Não consegui usar o microfone. Verifique a permissão do navegador e tente de novo.');
    }
  };

  const stopRecording = () => recorderRef.current?.stop();

  const playItem = async (item: RecordingItem) => {
    const url = await getCustomAudioUrl(item.key);
    if (url) await new Audio(url).play().catch(() => undefined);
  };

  const groups = Array.from(new Set(items.map((i) => i.group)));

  return (
    <section className="rounded-3xl border-2 border-rose-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="flex items-center gap-2 text-xl font-black text-slate-900">
        <Mic className="h-5 w-5 text-rose-600" /> Gravar sons
      </h2>
      <p className="mt-1 text-sm font-medium text-slate-600">
        Grave com a voz da família, neste aparelho. Faltam <strong>{missing.length}</strong> de {items.length} sons.
        A criança só recebe atividades cujos sons já foram gravados. As gravações ficam salvas no
        aparelho (IndexedDB) e funcionam sem internet.
      </p>
      {error && <p className="mt-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-950">{error}</p>}
      {groups.map((group) => (
        <div key={group} className="mt-5">
          <h3 className="text-sm font-black uppercase tracking-wide text-slate-500">{group}</h3>
          <ul className="mt-2 space-y-2">
            {items.filter((i) => i.group === group).map((item) => {
              const has = keys.has(item.key);
              const recording = recordingKey === item.key;
              return (
                <li key={item.key} className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-slate-100 bg-slate-50 px-3 py-2">
                  <span className={`inline-flex items-center gap-1 text-xs font-black ${has ? 'text-emerald-700' : 'text-amber-700'}`}>
                    <CheckCircle2 className="h-4 w-4" /> {has ? 'Gravado' : 'Falta'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-black text-slate-900">{item.label}</span>
                    <span className="block text-xs font-medium text-slate-500">{item.hint}</span>
                  </span>
                  {recording ? (
                    <button type="button" onClick={stopRecording} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-b-4 border-rose-700 bg-rose-500 px-3 text-sm font-black text-white">
                      <Square className="h-4 w-4 fill-current" /> Parar
                    </button>
                  ) : (
                    <button type="button" onClick={() => void startRecording(item)} disabled={recordingKey !== null}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-b-4 border-rose-700 bg-rose-500 px-3 text-sm font-black text-white disabled:opacity-40">
                      <Mic className="h-4 w-4" /> {has ? 'Regravar' : 'Gravar'}
                    </button>
                  )}
                  {has && (
                    <>
                      <button type="button" onClick={() => void playItem(item)} aria-label={`Ouvir ${item.label}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-sky-300 bg-sky-50 text-sky-800">
                        <Play className="h-4 w-4 fill-current" />
                      </button>
                      <button type="button" onClick={() => void deleteCustomAudio(item.key)} aria-label={`Apagar ${item.label}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-slate-200 bg-white text-slate-500">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
};
