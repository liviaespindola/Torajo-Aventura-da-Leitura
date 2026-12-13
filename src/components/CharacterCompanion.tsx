import React, { useEffect, useState } from 'react';
import { ImagePlus, Volume2 } from 'lucide-react';
import {
  CHARACTER_ASSETS,
  MAIN_ADVENTURE_GUIDES,
  TORAJO_CAST,
  getCustomCharacterAssets,
  type TorajoCharacterMeta,
} from '../data/assets.ts';
import { audioEngine } from '../engine/audioEngine.ts';
import {
  resolveWorldGuideVoiceId,
  type CharacterVoiceId,
} from '../engine/characterVoices.ts';
import type { TorajoCharacterId, WorldId } from '../types/pedagogy.ts';

const ChibiPrincessAvatarSvg: React.FC = () => (
  <svg viewBox="0 0 120 120" className="h-full w-full" aria-label="Princesa Clara e passarinho amigo">
    <rect width="120" height="120" fill="#fff1f2" />
    <ellipse cx="60" cy="102" rx="44" ry="8" fill="#fce7f3" />
    <path d="M24 102 C28 74 62 72 68 102 Z" fill="#fde047" stroke="#78350f" strokeWidth="2.6" />
    <path d="M36 78 C40 66 56 66 58 78 Z" fill="#fef9c3" stroke="#78350f" strokeWidth="2.4" />
    <circle cx="46" cy="28" r="10" fill="#fbbf24" stroke="#78350f" strokeWidth="2.5" />
    <circle cx="46" cy="48" r="22" fill="#fcd34d" stroke="#78350f" strokeWidth="2.6" />
    <polygon points="36,24 40,15 46,21 52,15 56,24" fill="#facc15" stroke="#b45309" strokeWidth="2" />
    <circle cx="50" cy="51" r="18" fill="#ffedd5" stroke="#78350f" strokeWidth="2.5" />
    <path d="M32 45 Q46 31 64 41 Q54 38 40 46 Z" fill="#fbbf24" />
    <circle cx="54" cy="52" r="3.2" fill="#1e293b" />
    <circle cx="53" cy="50.8" r="1.1" fill="#ffffff" />
    <ellipse cx="47" cy="57" rx="3.4" ry="2" fill="#fda4af" opacity="0.7" />
    <path d="M51 60 Q56 63 60 59" fill="none" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
    <ellipse cx="90" cy="89" rx="11" ry="9" fill="#38bdf8" stroke="#1e293b" strokeWidth="2.2" />
    <circle cx="85" cy="82" r="7" fill="#38bdf8" stroke="#1e293b" strokeWidth="2.2" />
    <polygon points="75,83 80,81 80,85" fill="#f59e0b" />
    <circle cx="83" cy="81" r="1.6" fill="#0f172a" />
  </svg>
);

interface OfficialAvatarProps {
  character: TorajoCharacterMeta;
  sizeClass?: string;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  className?: string;
}

/**
 * Exibe exclusivamente a imagem autorizada do personagem (upload ou /assets/torajo/<id>.png),
 * sem redesenhar nem inventar rostos, com fundo transparente e proporção preservada (`object-contain`).
 */
export const OfficialCharacterAvatar: React.FC<OfficialAvatarProps> = ({
  character,
  sizeClass = 'h-20 w-20',
  customAssets,
  className = '',
}) => {
  const localMap = customAssets ?? getCustomCharacterAssets();
  const primarySrc = localMap[character.id] || character.portraitImage || character.defaultAssetPath;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [primarySrc]);

  const showImage = Boolean(primarySrc) && failedSrc !== primarySrc;

  return (
    <div
      className={`${sizeClass} relative flex shrink-0 items-center justify-center bg-transparent ${className}`}
    >
      {showImage ? (
        <img
          src={primarySrc}
          alt={character.name}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(primarySrc)}
          className="h-full w-full object-contain"
        />
      ) : (
        <div
          className={`flex h-full w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed ${character.borderClass} bg-transparent px-1 text-center`}
          title={`Envie a imagem PNG transparente autorizada de ${character.name}`}
        >
          <ImagePlus className="h-4 w-4 text-slate-400" />
          <span className={`mt-0.5 text-[10px] font-black leading-tight ${character.textClass}`}>
            {character.name}
          </span>
        </div>
      )}
    </div>
  );
};

interface CharacterCompanionProps {
  worldId: WorldId;
  characterId?: TorajoCharacterId;
  /**
   * Personagem responsável pela fala exibida. Quando a mensagem é do guia
   * da fase, a voz é a dele em qualquer botão; sem isso, fala o guia do
   * mundo com a própria voz. Nunca uma voz genérica ou de outro personagem.
   */
  voiceCharacterId?: CharacterVoiceId;
  message: string;
  compact?: boolean;
  showAudioButton?: boolean;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
}

export const CharacterCompanion: React.FC<CharacterCompanionProps> = ({
  worldId,
  characterId,
  voiceCharacterId,
  message,
  compact = false,
  showAudioButton = true,
  customAssets,
}) => {
  const [worldImgFailed, setWorldImgFailed] = useState(false);

  const resolvedVoiceId: CharacterVoiceId =
    voiceCharacterId ?? characterId ?? resolveWorldGuideVoiceId(worldId);

  const castChar = characterId
    ? TORAJO_CAST[characterId]
    : worldId === 'universo-torajo'
      ? TORAJO_CAST.torajo
      : undefined;
  const worldAsset = CHARACTER_ASSETS[worldId];

  const displayName = castChar ? castChar.name : worldAsset.displayName;
  const roleSubtitle = castChar ? castChar.role : worldAsset.roleLabel;

  return (
    <div
      className={`flex items-center gap-4 rounded-3xl border-2 bg-white p-4 shadow-sm ${
        castChar ? `${castChar.borderClass}` : 'border-sky-200'
      }`}
    >
      {castChar ? (
        <OfficialCharacterAvatar
          character={castChar}
          sizeClass={compact ? 'h-16 w-16 sm:h-20 sm:w-20' : 'h-20 w-20 sm:h-24 sm:w-24'}
          customAssets={customAssets}
        />
      ) : (
        <div
          className={`${
            compact ? 'h-16 w-16' : 'h-20 w-20'
          } shrink-0 overflow-hidden rounded-3xl border-2 border-slate-200 bg-transparent`}
        >
          {worldId === 'mundo-princesas' ? (
            <ChibiPrincessAvatarSvg />
          ) : worldAsset.imageUrl && !worldImgFailed ? (
            <img
              src={worldAsset.imageUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setWorldImgFailed(true)}
              className="h-full w-full object-contain"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center text-sm font-black"
              style={{
                color: worldAsset.primaryColor,
              }}
            >
              {displayName}
            </div>
          )}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-lg font-black text-slate-900">{displayName}</span>
          <span className="text-xs font-bold text-slate-500">{roleSubtitle}</span>
        </div>
        <p className="mt-1 text-base font-semibold leading-snug text-slate-800">{message}</p>
      </div>

      {showAudioButton && (
        <button
          type="button"
          onClick={() =>
            audioEngine.speakWithCharacterVoice({
              characterId: resolvedVoiceId,
              text: message,
              context: 'explanation',
              voiceConfig: { interrupt: true },
            })
          }
          aria-label={`Ouvir fala de ${displayName}`}
          className="flex min-h-[50px] min-w-[50px] shrink-0 items-center justify-center rounded-2xl border-2 border-sky-300 border-b-4 bg-sky-100 text-sky-900 transition-transform hover:bg-sky-200 active:translate-y-0.5 active:border-b-2"
        >
          <Volume2 className="h-6 w-6" />
        </button>
      )}
    </div>
  );
};

interface TorajoCastShowcaseProps {
  customAssets: Partial<Record<TorajoCharacterId, string>>;
  activeCharacterId?: TorajoCharacterId;
  onSelectCharacterSpeak?: (char: TorajoCharacterMeta) => void;
}

export const TorajoCastShowcase: React.FC<TorajoCastShowcaseProps> = ({
  customAssets,
  activeCharacterId,
  onSelectCharacterSpeak,
}) => {
  return (
    <section className="rounded-3xl border-2 border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="text-xl font-black text-slate-900">Amigos da Aventura</h2>
        <p className="mt-0.5 text-sm font-medium text-slate-600">
          Toque em um personagem para ouvir sua voz e ver quem guia cada fase da trilha.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {MAIN_ADVENTURE_GUIDES.map((char) => {
          const isSelected = activeCharacterId === char.id;
          return (
            <button
              key={char.id}
              type="button"
              onClick={() => {
                audioEngine.speakWithCharacterVoice({
                  characterId: char.id,
                  text: char.catchphrase,
                  context: 'greeting',
                  voiceConfig: {
                    useCharacterGreetingClip: true,
                    interrupt: true,
                  },
                });
                onSelectCharacterSpeak?.(char);
              }}
              className={`flex flex-col items-center rounded-3xl border-2 border-b-4 p-3 text-center transition-all active:translate-y-0.5 active:border-b-2 ${
                isSelected
                  ? `${char.borderClass} ${char.softBgClass} ring-2 ring-emerald-300`
                  : 'border-slate-200 bg-slate-50/70 hover:border-emerald-300 hover:bg-emerald-50/40'
              }`}
            >
              <OfficialCharacterAvatar
                character={char}
                sizeClass="h-24 w-24 sm:h-28 sm:w-28"
                customAssets={customAssets}
              />
              <span className="mt-2.5 text-sm font-black text-slate-900">{char.name}</span>
              <span className="mt-0.5 line-clamp-1 text-[11px] font-bold text-slate-500">
                {char.role.split('·')[0].trim()}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
