import React, { useState } from 'react';
import { WORD_ILLUSTRATION_FILES } from '../data/wordIllustrations.ts';

interface WordIllustrationProps {
  illustrationId: string;
  word: string;
  sizeClass?: string;
}

/**
 * Figura da palavra: Fluent Emoji 3D (WebP em /words/<id>.webp, ver
 * src/data/wordIllustrations.ts) quando há figura fiel aprovada.
 * Sem figura fiel (pendente) ou se o arquivo ainda não estiver no
 * servidor, mantém o desenho vetorial atual como reserva.
 */
export const WordIllustration: React.FC<WordIllustrationProps> = ({
  illustrationId,
  word,
  sizeClass = 'h-28 w-28',
}) => {
  const renderArt = () => {
    switch (illustrationId) {
      case 'capivara':
        return (
          <g>
            {/* Lago azul sereno */}
            <ellipse cx="60" cy="90" rx="50" ry="13" fill="#bae6fd" />
            <path d="M22 90 Q42 85 60 90 T98 90" stroke="#38bdf8" strokeWidth="2" fill="none" />
            {/* Corpo fofo da capivara */}
            <ellipse cx="48" cy="67" rx="28" ry="20" fill="#c08457" stroke="#5c3a21" strokeWidth="2.6" />
            <ellipse cx="44" cy="70" rx="16" ry="10" fill="#d49b6f" opacity="0.6" />
            {/* Cabeça e focinho */}
            <ellipse cx="75" cy="52" rx="19" ry="15" fill="#c08457" stroke="#5c3a21" strokeWidth="2.6" />
            <ellipse cx="84" cy="56" rx="9" ry="7" fill="#9a643d" />
            <circle cx="64" cy="39" r="4.8" fill="#a16b43" stroke="#5c3a21" strokeWidth="2.3" />
            <circle cx="75" cy="48" r="2.5" fill="#1e1b18" />
            <circle cx="74" cy="47" r="0.9" fill="#ffffff" />
            <ellipse cx="68" cy="55" rx="4.2" ry="2.4" fill="#fda4af" opacity="0.85" />
            <path d="M81 59 Q84 62 87 59" fill="none" stroke="#291a0e" strokeWidth="1.8" strokeLinecap="round" />
            {/* Tangerina equilibrada na cabeça */}
            <circle cx="74" cy="31" r="7" fill="#fb923c" stroke="#9a3412" strokeWidth="2" />
            <ellipse cx="77" cy="23.5" rx="4.5" ry="2.2" transform="rotate(-15 77 23.5)" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
          </g>
        );
      case 'banho':
        return (
          <g>
            {/* Banheira aconchegante com espuma */}
            <ellipse cx="60" cy="95" rx="44" ry="8" fill="#e0f2fe" />
            <path d="M22 60 L98 60 Q98 88 76 88 L44 88 Q22 88 22 60 Z" fill="#ffffff" stroke="#0284c7" strokeWidth="2.8" />
            <rect x="19" y="55" width="82" height="8" rx="4" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
            <line x1="36" y1="88" x2="32" y2="95" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="84" y1="88" x2="88" y2="95" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
            {/* Espuma fofa */}
            <circle cx="38" cy="51" r="9" fill="#f0f9ff" stroke="#bae6fd" strokeWidth="1.8" />
            <circle cx="52" cy="48" r="11" fill="#f0f9ff" stroke="#bae6fd" strokeWidth="1.8" />
            <circle cx="68" cy="50" r="10" fill="#f0f9ff" stroke="#bae6fd" strokeWidth="1.8" />
            <circle cx="82" cy="52" r="8" fill="#f0f9ff" stroke="#bae6fd" strokeWidth="1.8" />
            {/* Patinho amarelo de borracha */}
            <ellipse cx="62" cy="44" rx="10" ry="7.5" fill="#facc15" stroke="#ca8a04" strokeWidth="1.8" />
            <circle cx="67" cy="36" r="6" fill="#facc15" stroke="#ca8a04" strokeWidth="1.8" />
            <polygon points="73,36 79,38 73,40" fill="#f97316" />
            <circle cx="69" cy="35" r="1.2" fill="#0f172a" />
            {/* Bolhas subindo */}
            <circle cx="32" cy="32" r="5" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.8" />
            <circle cx="44" cy="24" r="3.5" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.5" />
            <circle cx="86" cy="28" r="4.5" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.8" />
          </g>
        );
      case 'coroa':
        return (
          <g>
            <ellipse cx="60" cy="89" rx="38" ry="8" fill="#fef3c7" />
            <polygon
              points="20,80 28,36 45,56 60,26 75,56 92,36 100,80"
              fill="#facc15"
              stroke="#b45309"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <rect x="20" y="75" width="80" height="10" rx="4" fill="#eab308" stroke="#b45309" strokeWidth="2.5" />
            <circle cx="28" cy="34" r="4.5" fill="#fde047" stroke="#b45309" strokeWidth="2" />
            <circle cx="60" cy="24" r="5.5" fill="#fde047" stroke="#b45309" strokeWidth="2" />
            <circle cx="92" cy="34" r="4.5" fill="#fde047" stroke="#b45309" strokeWidth="2" />
            <circle cx="60" cy="60" r="6.5" fill="#ec4899" stroke="#9d174d" strokeWidth="1.8" />
            <circle cx="58" cy="58" r="2" fill="#fbcfe8" />
            <circle cx="39" cy="64" r="4.8" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.6" />
            <circle cx="81" cy="64" r="4.8" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.6" />
          </g>
        );
      case 'casa':
        return (
          <g>
            <ellipse cx="60" cy="96" rx="46" ry="7" fill="#bbf7d0" />
            <rect x="74" y="25" width="11" height="20" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
            <circle cx="80" cy="18" r="4" fill="#e2e8f0" />
            <circle cx="85" cy="12" r="3" fill="#f1f5f9" />
            <polygon points="18,54 60,20 102,54" fill="#f97316" stroke="#7c2d12" strokeWidth="2.8" strokeLinejoin="round" />
            <rect x="28" y="54" width="64" height="40" rx="4" fill="#fef3c7" stroke="#92400e" strokeWidth="2.5" />
            <rect x="51" y="64" width="18" height="30" rx="4" fill="#b45309" stroke="#78350f" strokeWidth="2" />
            <circle cx="65" cy="79" r="2" fill="#fde047" />
            <rect x="34" y="62" width="12" height="12" rx="2.5" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />
            <line x1="40" y1="62" x2="40" y2="74" stroke="#0284c7" strokeWidth="1.5" />
            <rect x="74" y="62" width="12" height="12" rx="2.5" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />
            <line x1="80" y1="62" x2="80" y2="74" stroke="#0284c7" strokeWidth="1.5" />
          </g>
        );
      case 'ninho':
        return (
          <g>
            <path d="M16 80 L104 72" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
            <ellipse cx="94" cy="64" rx="10" ry="5.5" transform="rotate(-20 94 64)" fill="#22c55e" stroke="#14532d" strokeWidth="1.6" />
            <ellipse cx="60" cy="70" rx="36" ry="17" fill="#92400e" stroke="#451a03" strokeWidth="2.4" />
            <ellipse cx="60" cy="64" rx="29" ry="11" fill="#78350f" />
            {/* Ovos coloridos no ninho */}
            <ellipse cx="47" cy="59" rx="7.5" ry="10" transform="rotate(-8 47 59)" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.8" />
            <ellipse cx="60" cy="56" rx="7.5" ry="10" fill="#fde68a" stroke="#ca8a04" strokeWidth="1.8" />
            <ellipse cx="73" cy="59" rx="7.5" ry="10" transform="rotate(8 73 59)" fill="#fbcfe8" stroke="#be185d" strokeWidth="1.8" />
            <path d="M30 72 Q46 78 60 76 T90 72" stroke="#b45309" strokeWidth="2" fill="none" />
          </g>
        );
      case 'gatinho':
        return (
          <g>
            <ellipse cx="60" cy="92" rx="34" ry="7" fill="#fef3c7" />
            <polygon points="33,44 39,20 53,36" fill="#f59e0b" stroke="#92400e" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="87,44 81,20 67,36" fill="#f59e0b" stroke="#92400e" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="37,40 41,26 49,36" fill="#fda4af" />
            <polygon points="83,40 79,26 71,36" fill="#fda4af" />
            <circle cx="60" cy="57" r="26" fill="#fbbf24" stroke="#92400e" strokeWidth="2.5" />
            <path d="M55 34 L57 42 M60 32 L60 41 M65 34 L63 42" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="50" cy="54" r="3.4" fill="#0f172a" />
            <circle cx="70" cy="54" r="3.4" fill="#0f172a" />
            <circle cx="49" cy="52.6" r="1.2" fill="#ffffff" />
            <circle cx="69" cy="52.6" r="1.2" fill="#ffffff" />
            <ellipse cx="44" cy="61" rx="3.8" ry="2" fill="#fda4af" opacity="0.8" />
            <ellipse cx="76" cy="61" rx="3.8" ry="2" fill="#fda4af" opacity="0.8" />
            <polygon points="57,61 63,61 60,65" fill="#f43f5e" />
            <path d="M53 68 Q60 73 67 68" stroke="#78350f" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M27 58 L40 60 M27 65 L40 64 M93 58 L80 60 M93 65 L80 64" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      case 'galinha':
        return (
          <g>
            <ellipse cx="60" cy="92" rx="36" ry="7" fill="#fef3c7" />
            <ellipse cx="54" cy="66" rx="26" ry="21" fill="#fffbeb" stroke="#d97706" strokeWidth="2.5" />
            <path d="M40 66 Q50 74 62 66" fill="#fde68a" stroke="#d97706" strokeWidth="2" />
            <circle cx="73" cy="44" r="14" fill="#fffbeb" stroke="#d97706" strokeWidth="2.5" />
            <path d="M65 31 Q69 20 75 29 Q80 21 83 32" fill="#ef4444" stroke="#991b1b" strokeWidth="1.6" />
            <polygon points="86,43 98,47 86,51" fill="#f97316" stroke="#9a3412" strokeWidth="1.6" />
            <circle cx="77" cy="42" r="2.5" fill="#0f172a" />
            <ellipse cx="72" cy="48" rx="3.4" ry="2" fill="#fda4af" opacity="0.8" />
            <line x1="48" y1="86" x2="48" y2="93" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
            <line x1="62" y1="86" x2="62" y2="93" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case 'joaninha':
        return (
          <g>
            <ellipse cx="60" cy="84" rx="38" ry="12" fill="#bbf7d0" />
            {/* Antenas e patinhas */}
            <path d="M52 28 Q45 18 39 22" stroke="#1e293b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M68 28 Q75 18 81 22" stroke="#1e293b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <circle cx="60" cy="36" r="12" fill="#1e293b" />
            <circle cx="55" cy="34" r="2.2" fill="#ffffff" />
            <circle cx="65" cy="34" r="2.2" fill="#ffffff" />
            <circle cx="60" cy="64" r="26" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.5" />
            <line x1="60" y1="38" x2="60" y2="90" stroke="#1e293b" strokeWidth="3" />
            <circle cx="47" cy="56" r="4.5" fill="#1e293b" />
            <circle cx="73" cy="56" r="4.5" fill="#1e293b" />
            <circle cx="49" cy="74" r="4" fill="#1e293b" />
            <circle cx="71" cy="74" r="4" fill="#1e293b" />
          </g>
        );
      case 'bolha':
        return (
          <g>
            <circle cx="49" cy="55" r="27" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2.8" />
            <path d="M32 45 A20 20 0 0 1 51 32" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" />
            <circle cx="38" cy="41" r="4" fill="#ffffff" />
            <circle cx="84" cy="36" r="14" fill="#fae8ff" stroke="#a855f7" strokeWidth="2.2" />
            <circle cx="80" cy="31" r="3" fill="#ffffff" />
            <circle cx="82" cy="76" r="17" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2.5" />
            <circle cx="76" cy="70" r="3.5" fill="#ffffff" />
          </g>
        );
      case 'folha':
        return (
          <g>
            <ellipse cx="60" cy="92" rx="34" ry="7" fill="#dcfce7" />
            <path d="M28 84 Q34 30 88 24 Q86 78 32 82 Z" fill="#22c55e" stroke="#15803d" strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M22 90 Q52 62 82 30" stroke="#14532d" strokeWidth="3.2" fill="none" strokeLinecap="round" />
            <path d="M46 66 L44 50 M58 54 L56 38 M64 56 L76 54 M52 68 L68 67" stroke="#166534" strokeWidth="2.2" strokeLinecap="round" />
            {/* Gota de orvalho brilhante */}
            <circle cx="68" cy="40" r="5" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />
            <circle cx="66.5" cy="38.5" r="1.5" fill="#ffffff" />
          </g>
        );
      case 'galho':
        return (
          <g>
            <ellipse cx="60" cy="92" rx="38" ry="7" fill="#fef3c7" />
            {/* Galho de madeira com bifurcação e brotinhos */}
            <path d="M20 82 Q52 66 96 42" stroke="#78350f" strokeWidth="10" fill="none" strokeLinecap="round" />
            <path d="M48 68 Q44 46 34 34" stroke="#78350f" strokeWidth="6" fill="none" strokeLinecap="round" />
            <path d="M68 57 Q80 62 92 64" stroke="#78350f" strokeWidth="5" fill="none" strokeLinecap="round" />
            <ellipse cx="32" cy="30" rx="9" ry="5" transform="rotate(-35 32 30)" fill="#22c55e" stroke="#14532d" strokeWidth="1.6" />
            <ellipse cx="97" cy="40" rx="8" ry="4.5" transform="rotate(-15 97 40)" fill="#4ade80" stroke="#14532d" strokeWidth="1.6" />
            <ellipse cx="93" cy="64" rx="7" ry="4" transform="rotate(15 93 64)" fill="#22c55e" stroke="#14532d" strokeWidth="1.6" />
          </g>
        );
      case 'trevo':
        return (
          <g>
            <ellipse cx="60" cy="94" rx="30" ry="6" fill="#dcfce7" />
            <path d="M60 58 Q58 76 62 92" stroke="#15803d" strokeWidth="4.5" fill="none" strokeLinecap="round" />
            {/* Folhas do trevo */}
            <circle cx="60" cy="36" r="14" fill="#22c55e" stroke="#14532d" strokeWidth="2.4" />
            <circle cx="42" cy="52" r="14" fill="#16a34a" stroke="#14532d" strokeWidth="2.4" />
            <circle cx="78" cy="52" r="14" fill="#16a34a" stroke="#14532d" strokeWidth="2.4" />
            <circle cx="60" cy="52" r="5" fill="#4ade80" />
            <path d="M55 32 L60 44 M38 50 L50 52 M82 50 L70 52" stroke="#bbf7d0" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'coelho':
        return (
          <g>
            <ellipse cx="60" cy="93" rx="34" ry="7" fill="#dcfce7" />
            <ellipse cx="47" cy="29" rx="8" ry="19" fill="#ffffff" stroke="#94a3b8" strokeWidth="2.5" />
            <ellipse cx="73" cy="29" rx="8" ry="19" fill="#ffffff" stroke="#94a3b8" strokeWidth="2.5" />
            <ellipse cx="47" cy="30" rx="4" ry="12" fill="#fbcfe8" />
            <ellipse cx="73" cy="30" rx="4" ry="12" fill="#fbcfe8" />
            <circle cx="60" cy="64" r="24" fill="#ffffff" stroke="#94a3b8" strokeWidth="2.5" />
            <circle cx="51" cy="60" r="3" fill="#0f172a" />
            <circle cx="69" cy="60" r="3" fill="#0f172a" />
            <ellipse cx="44" cy="66" rx="3.5" ry="2" fill="#fda4af" opacity="0.8" />
            <ellipse cx="76" cy="66" rx="3.5" ry="2" fill="#fda4af" opacity="0.8" />
            <polygon points="57,66 63,66 60,70" fill="#f472b6" />
            <path d="M55 73 Q60 77 65 73" stroke="#64748b" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'abelha':
        return (
          <g>
            <ellipse cx="49" cy="37" rx="14" ry="10" transform="rotate(-20 49 37)" fill="#e0f2fe" stroke="#64748b" strokeWidth="2" />
            <ellipse cx="71" cy="37" rx="14" ry="10" transform="rotate(20 71 37)" fill="#e0f2fe" stroke="#64748b" strokeWidth="2" />
            <ellipse cx="60" cy="62" rx="25" ry="17" fill="#facc15" stroke="#1e293b" strokeWidth="2.5" />
            <path d="M50 47 L50 77 M62 46 L62 78 M73 49 L73 75" stroke="#1e293b" strokeWidth="4.8" />
            <circle cx="42" cy="59" r="2.6" fill="#0f172a" />
            <path d="M39 66 Q43 70 47 66" stroke="#1e293b" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M40 46 Q35 36 31 38 M48 45 Q45 35 41 36" stroke="#1e293b" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'chuva':
        return (
          <g>
            <path d="M28 53 A16 16 0 0 1 56 38 A18 18 0 0 1 88 46 A12 12 0 0 1 92 60 L28 60 Z" fill="#94a3b8" stroke="#475569" strokeWidth="2.5" />
            <path d="M36 66 L32 82 M52 68 L48 86 M68 66 L64 82 M84 68 L80 86" stroke="#0284c7" strokeWidth="4" strokeLinecap="round" />
            <ellipse cx="58" cy="94" rx="34" ry="5" fill="#bae6fd" />
          </g>
        );
      case 'chave':
        return (
          <g>
            <ellipse cx="60" cy="86" rx="38" ry="7" fill="#fef9c3" />
            <circle cx="38" cy="54" r="17" fill="#fde047" stroke="#b45309" strokeWidth="3" />
            <circle cx="38" cy="54" r="7" fill="#f8fafc" stroke="#b45309" strokeWidth="2.5" />
            <rect x="54" y="49" width="46" height="10" rx="4" fill="#facc15" stroke="#b45309" strokeWidth="2.5" />
            <rect x="76" y="59" width="7" height="12" rx="2" fill="#eab308" stroke="#b45309" strokeWidth="2" />
            <rect x="89" y="59" width="7" height="15" rx="2" fill="#eab308" stroke="#b45309" strokeWidth="2" />
          </g>
        );
      case 'mochila':
        return (
          <g>
            <ellipse cx="60" cy="95" rx="34" ry="6" fill="#ccfbf1" />
            <path d="M46 32 A14 14 0 0 1 74 32" fill="none" stroke="#0f766e" strokeWidth="5.5" strokeLinecap="round" />
            <rect x="30" y="32" width="60" height="60" rx="18" fill="#0d9488" stroke="#115e59" strokeWidth="2.8" />
            <path d="M30 48 Q60 58 90 48" stroke="#115e59" strokeWidth="2.5" fill="none" />
            <rect x="39" y="56" width="42" height="26" rx="9" fill="#14b8a6" stroke="#115e59" strokeWidth="2.2" />
            <line x1="45" y1="63" x2="75" y2="63" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
            <circle cx="60" cy="63" r="3" fill="#fde047" />
          </g>
        );
      case 'bolacha':
        return (
          <g>
            <ellipse cx="60" cy="92" rx="32" ry="7" fill="#fef3c7" />
            {/* Bolacha crocante com borda recortada */}
            <circle cx="60" cy="56" r="31" fill="#eab308" stroke="#92400e" strokeWidth="2.8" strokeDasharray="7 3" />
            <circle cx="60" cy="56" r="27" fill="#fbbf24" />
            <circle cx="47" cy="46" r="2.6" fill="#92400e" />
            <circle cx="60" cy="42" r="2.6" fill="#92400e" />
            <circle cx="73" cy="46" r="2.6" fill="#92400e" />
            <circle cx="44" cy="59" r="2.6" fill="#92400e" />
            <circle cx="60" cy="56" r="2.6" fill="#92400e" />
            <circle cx="75" cy="59" r="2.6" fill="#92400e" />
            <circle cx="51" cy="70" r="2.6" fill="#92400e" />
            <circle cx="69" cy="70" r="2.6" fill="#92400e" />
          </g>
        );
      case 'brigadeiro':
        return (
          <g>
            <ellipse cx="60" cy="94" rx="34" ry="7" fill="#fce7f3" />
            {/* Doce brigadeiro de chocolate com granulado na forminha */}
            <circle cx="60" cy="50" r="23" fill="#5c3317" stroke="#2d1606" strokeWidth="2.5" />
            {/* Granulados */}
            <rect x="46" y="42" width="7" height="3" rx="1.5" transform="rotate(-25 46 42)" fill="#92400e" />
            <rect x="60" y="34" width="7" height="3" rx="1.5" transform="rotate(15 60 34)" fill="#78350f" />
            <rect x="69" y="45" width="7" height="3" rx="1.5" transform="rotate(40 69 45)" fill="#3b1d0a" />
            <rect x="52" y="51" width="7" height="3" rx="1.5" transform="rotate(10 52 51)" fill="#3b1d0a" />
            <rect x="64" y="54" width="7" height="3" rx="1.5" transform="rotate(-20 64 54)" fill="#92400e" />
            {/* Forminha plissada */}
            <polygon points="33,62 87,62 79,90 41,90" fill="#f43f5e" stroke="#9f1239" strokeWidth="2.5" strokeLinejoin="round" />
            <line x1="46" y1="62" x2="49" y2="90" stroke="#be123c" strokeWidth="2" />
            <line x1="60" y1="62" x2="60" y2="90" stroke="#be123c" strokeWidth="2" />
            <line x1="74" y1="62" x2="71" y2="90" stroke="#be123c" strokeWidth="2" />
          </g>
        );
      case 'zebra':
        return (
          <g>
            <ellipse cx="60" cy="93" rx="38" ry="7" fill="#dcfce7" />
            {/* Pernas listradas */}
            <rect x="38" y="72" width="7" height="19" rx="3" fill="#ffffff" stroke="#1e293b" strokeWidth="2.2" />
            <rect x="72" y="72" width="7" height="19" rx="3" fill="#ffffff" stroke="#1e293b" strokeWidth="2.2" />
            {/* Corpo da zebra com listras pretas */}
            <ellipse cx="56" cy="64" rx="27" ry="17" fill="#ffffff" stroke="#1e293b" strokeWidth="2.5" />
            <path d="M40 50 L44 68 M51 47 L53 69 M62 47 L60 70 M71 50 L68 68" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
            {/* Pescoço, crina e cabeça */}
            <path d="M72 56 L82 36 L94 42 L84 62 Z" fill="#ffffff" stroke="#1e293b" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M72 48 L77 36 M75 42 L81 33" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
            <ellipse cx="89" cy="40" rx="12" ry="9" fill="#ffffff" stroke="#1e293b" strokeWidth="2.5" />
            <polygon points="81,32 84,22 88,31" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />
            <circle cx="91" cy="38" r="2.2" fill="#0f172a" />
            <path d="M96 42 Q100 44 98 46" stroke="#1e293b" strokeWidth="2" fill="none" />
          </g>
        );
      case 'potro':
        return (
          <g>
            <ellipse cx="60" cy="93" rx="38" ry="7" fill="#dcfce7" />
            {/* Potrinho marrom */}
            <rect x="38" y="72" width="6.5" height="19" rx="3" fill="#b45309" stroke="#78350f" strokeWidth="2" />
            <rect x="70" y="72" width="6.5" height="19" rx="3" fill="#b45309" stroke="#78350f" strokeWidth="2" />
            <path d="M26 60 Q18 66 22 76" stroke="#451a03" strokeWidth="4.5" fill="none" strokeLinecap="round" />
            <ellipse cx="55" cy="64" rx="25" ry="16" fill="#d97706" stroke="#78350f" strokeWidth="2.5" />
            <path d="M70 56 L78 36 L90 42 L82 62 Z" fill="#d97706" stroke="#78350f" strokeWidth="2.4" />
            <path d="M71 50 Q72 38 78 32" stroke="#451a03" strokeWidth="4.5" fill="none" strokeLinecap="round" />
            <ellipse cx="87" cy="40" rx="12" ry="9" fill="#d97706" stroke="#78350f" strokeWidth="2.5" />
            <polygon points="79,32 82,22 86,31" fill="#d97706" stroke="#78350f" strokeWidth="2" />
            <circle cx="90" cy="38" r="2.2" fill="#0f172a" />
            <ellipse cx="95" cy="43" rx="4" ry="3" fill="#fde68a" />
          </g>
        );
      case 'cabrito':
        return (
          <g>
            <ellipse cx="60" cy="93" rx="36" ry="7" fill="#dcfce7" />
            <rect x="39" y="72" width="6.5" height="18" rx="3" fill="#fef3c7" stroke="#78350f" strokeWidth="2" />
            <rect x="70" y="72" width="6.5" height="18" rx="3" fill="#fef3c7" stroke="#78350f" strokeWidth="2" />
            <ellipse cx="56" cy="64" rx="25" ry="16" fill="#fffbeb" stroke="#78350f" strokeWidth="2.5" />
            <circle cx="82" cy="43" r="13" fill="#fffbeb" stroke="#78350f" strokeWidth="2.5" />
            {/* Chifres pequenos e barbicha do cabrito */}
            <path d="M77 31 Q74 21 79 20" stroke="#92400e" strokeWidth="3.2" fill="none" strokeLinecap="round" />
            <path d="M87 31 Q90 21 85 20" stroke="#92400e" strokeWidth="3.2" fill="none" strokeLinecap="round" />
            <ellipse cx="71" cy="42" rx="4" ry="7" transform="rotate(25 71 42)" fill="#fde68a" stroke="#78350f" strokeWidth="1.8" />
            <polygon points="84,56 89,56 86,63" fill="#fde68a" stroke="#78350f" strokeWidth="1.5" />
            <circle cx="86" cy="41" r="2.2" fill="#0f172a" />
          </g>
        );
      case 'princesa':
        return (
          <g>
            <ellipse cx="60" cy="94" rx="40" ry="7" fill="#fce7f3" />
            <path d="M28 92 C32 63 62 63 68 92 Z" fill="#f9a8d4" stroke="#831843" strokeWidth="2.4" />
            <circle cx="46" cy="24" r="8.5" fill="#fbbf24" stroke="#78350f" strokeWidth="2.2" />
            <polygon points="39,22 42,14 46,19 50,14 53,22" fill="#facc15" stroke="#b45309" strokeWidth="1.6" />
            <circle cx="48" cy="45" r="17" fill="#ffedd5" stroke="#78350f" strokeWidth="2.3" />
            <path d="M31 40 Q46 27 63 38 Q52 35 37 42 Z" fill="#fbbf24" />
            <circle cx="53" cy="46" r="2.6" fill="#1e293b" />
            <ellipse cx="46" cy="51" rx="3" ry="1.6" fill="#fda4af" opacity="0.7" />
            <path d="M50 54 Q54 57 58 53" fill="none" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
            <ellipse cx="88" cy="84" rx="10" ry="8" fill="#38bdf8" stroke="#1e293b" strokeWidth="2" />
            <circle cx="84" cy="77" r="6" fill="#38bdf8" stroke="#1e293b" strokeWidth="2" />
            <polygon points="75,78 79,76 79,80" fill="#f59e0b" />
            <circle cx="82" cy="76" r="1.4" fill="#0f172a" />
          </g>
        );
      case 'prato':
        return (
          <g>
            <circle cx="60" cy="56" r="35" fill="#ffffff" stroke="#94a3b8" strokeWidth="3.2" />
            <circle cx="60" cy="56" r="24" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
            {/* Comidinha colorida no prato */}
            <ellipse cx="50" cy="52" rx="9" ry="7" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
            <circle cx="68" cy="50" r="7" fill="#ef4444" />
            <circle cx="60" cy="64" r="6.5" fill="#22c55e" />
            <circle cx="49" cy="64" r="4.5" fill="#facc15" />
          </g>
        );
      case 'praia':
        return (
          <g>
            <rect x="14" y="20" width="92" height="74" rx="14" fill="#bae6fd" />
            <circle cx="84" cy="36" r="11" fill="#fbbf24" />
            <rect x="14" y="58" width="92" height="18" fill="#0ea5e9" />
            <path d="M14 66 Q36 60 60 66 T106 66" stroke="#ffffff" strokeWidth="2.2" fill="none" />
            <path d="M14 74 L106 74 L106 94 L14 94 Z" fill="#fde68a" />
            {/* Guarda-sol colorido na areia */}
            <line x1="42" y1="54" x2="42" y2="84" stroke="#78350f" strokeWidth="3" />
            <path d="M22 56 Q42 36 62 56 Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="2" />
            <path d="M35 56 Q42 40 49 56 Z" fill="#ffffff" />
          </g>
        );
      case 'pao':
        return (
          <g>
            <ellipse cx="60" cy="88" rx="38" ry="8" fill="#fef3c7" />
            <ellipse cx="60" cy="64" rx="37" ry="20" fill="#d97706" stroke="#78350f" strokeWidth="2.8" />
            <ellipse cx="60" cy="57" rx="34" ry="15" fill="#fbbf24" />
            <path d="M38 54 Q46 45 52 54" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M56 52 Q64 43 70 52" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M74 56 Q80 48 85 56" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'mao':
        return (
          <g>
            <rect x="40" y="54" width="38" height="36" rx="14" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.6" />
            <rect x="39" y="32" width="8.5" height="26" rx="4.2" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.2" />
            <rect x="49.5" y="25" width="8.5" height="31" rx="4.2" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.2" />
            <rect x="60" y="27" width="8.5" height="29" rx="4.2" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.2" />
            <rect x="70.5" y="34" width="8" height="24" rx="4" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.2" />
            <rect x="25" y="56" width="18" height="9" rx="4.5" transform="rotate(-25 25 56)" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.2" />
          </g>
        );
      case 'cao':
        return (
          <g>
            <ellipse cx="60" cy="90" rx="34" ry="7" fill="#fef3c7" />
            <ellipse cx="36" cy="54" rx="10" ry="19" transform="rotate(15 36 54)" fill="#78350f" />
            <ellipse cx="84" cy="54" rx="10" ry="19" transform="rotate(-15 84 54)" fill="#78350f" />
            <circle cx="60" cy="54" r="24" fill="#d97706" stroke="#78350f" strokeWidth="2.5" />
            <ellipse cx="60" cy="63" rx="13" ry="9" fill="#fef3c7" />
            <circle cx="51" cy="50" r="3" fill="#0f172a" />
            <circle cx="69" cy="50" r="3" fill="#0f172a" />
            <ellipse cx="60" cy="59" rx="5" ry="3.5" fill="#1e293b" />
            <path d="M55 66 Q60 70 65 66" stroke="#1e293b" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M57 69 Q60 75 63 69" fill="#fb7185" />
          </g>
        );
      case 'chao':
        return (
          <g>
            {/* Chão de madeira com tapete colorido */}
            <rect x="14" y="56" width="92" height="38" rx="8" fill="#fde68a" stroke="#b45309" strokeWidth="2.4" />
            <line x1="14" y1="68" x2="106" y2="68" stroke="#d97706" strokeWidth="1.5" />
            <line x1="14" y1="81" x2="106" y2="81" stroke="#d97706" strokeWidth="1.5" />
            <rect x="26" y="62" width="68" height="24" rx="6" fill="#fb7185" stroke="#be123c" strokeWidth="2" />
            <line x1="34" y1="70" x2="86" y2="70" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="6 4" />
            <line x1="34" y1="78" x2="86" y2="78" stroke="#fef08a" strokeWidth="2.5" strokeDasharray="6 4" />
          </g>
        );
      case 'balao':
        return (
          <g>
            <path d="M60 72 Q53 84 62 96" stroke="#64748b" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <ellipse cx="60" cy="44" rx="23" ry="27" fill="#ef4444" stroke="#991b1b" strokeWidth="2.6" />
            <ellipse cx="51" cy="36" rx="5" ry="10" transform="rotate(-20 51 36)" fill="#fca5a5" opacity="0.75" />
            <polygon points="55,70 65,70 60,76" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5" />
          </g>
        );
      case 'limao':
        return (
          <g>
            <ellipse cx="60" cy="89" rx="34" ry="7" fill="#ecfccb" />
            <ellipse cx="56" cy="58" rx="27" ry="21" fill="#84cc16" stroke="#3f6212" strokeWidth="2.6" />
            <ellipse cx="73" cy="35" rx="10" ry="5" transform="rotate(-25 73 35)" fill="#22c55e" stroke="#14532d" strokeWidth="2" />
            <circle cx="46" cy="53" r="2" fill="#ecfccb" />
            <circle cx="55" cy="63" r="2" fill="#ecfccb" />
            <circle cx="66" cy="55" r="2" fill="#ecfccb" />
            {/* Fatia de limão ao lado */}
            <path d="M72 78 A16 16 0 0 0 98 62 Z" fill="#bef264" stroke="#3f6212" strokeWidth="2.2" />
          </g>
        );
      case 'melao':
        return (
          <g>
            <ellipse cx="60" cy="91" rx="34" ry="7" fill="#fef9c3" />
            <circle cx="60" cy="59" r="28" fill="#fde047" stroke="#ca8a04" strokeWidth="2.6" />
            <path d="M40 46 Q60 58 80 46" stroke="#eab308" strokeWidth="2.2" fill="none" />
            <path d="M36 61 Q60 73 84 61" stroke="#eab308" strokeWidth="2.2" fill="none" />
            <path d="M44 74 Q60 82 76 74" stroke="#eab308" strokeWidth="2.2" fill="none" />
            <path d="M60 31 L60 21" stroke="#65a30d" strokeWidth="4" strokeLinecap="round" />
          </g>
        );
      case 'sabao':
        return (
          <g>
            <ellipse cx="60" cy="88" rx="38" ry="7" fill="#fce7f3" />
            <rect x="26" y="48" width="68" height="34" rx="15" fill="#f472b6" stroke="#be185d" strokeWidth="2.6" />
            <rect x="36" y="56" width="48" height="16" rx="8" fill="#fbcfe8" />
            <circle cx="38" cy="34" r="9" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
            <circle cx="76" cy="30" r="12" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
            <circle cx="88" cy="45" r="6" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
          </g>
        );
      case 'botao':
        return (
          <g>
            <circle cx="60" cy="56" r="31" fill="#0ea5e9" stroke="#0369a1" strokeWidth="3" />
            <circle cx="60" cy="56" r="23" fill="#38bdf8" />
            <circle cx="52" cy="48" r="3.8" fill="#ffffff" />
            <circle cx="68" cy="48" r="3.8" fill="#ffffff" />
            <circle cx="52" cy="64" r="3.8" fill="#ffffff" />
            <circle cx="68" cy="64" r="3.8" fill="#ffffff" />
            <line x1="52" y1="48" x2="68" y2="64" stroke="#fef08a" strokeWidth="2.6" strokeLinecap="round" />
            <line x1="68" y1="48" x2="52" y2="64" stroke="#fef08a" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        );
      case 'feijao':
        return (
          <g>
            <ellipse cx="46" cy="58" rx="14" ry="21" transform="rotate(-20 46 58)" fill="#78350f" stroke="#451a03" strokeWidth="2.5" />
            <ellipse cx="74" cy="56" rx="14" ry="21" transform="rotate(20 74 56)" fill="#92400e" stroke="#451a03" strokeWidth="2.5" />
            <ellipse cx="48" cy="55" rx="3" ry="6" transform="rotate(-20 48 55)" fill="#fef3c7" />
            <ellipse cx="72" cy="53" rx="3" ry="6" transform="rotate(20 72 53)" fill="#fef3c7" />
          </g>
        );
      case 'leao':
        return (
          <g>
            <ellipse cx="60" cy="91" rx="34" ry="7" fill="#ffedd5" />
            <circle cx="60" cy="55" r="32" fill="#ea580c" stroke="#9a3412" strokeWidth="2.6" />
            <circle cx="40" cy="33" r="7.5" fill="#fbbf24" stroke="#92400e" strokeWidth="2" />
            <circle cx="80" cy="33" r="7.5" fill="#fbbf24" stroke="#92400e" strokeWidth="2" />
            <circle cx="60" cy="57" r="22" fill="#fbbf24" stroke="#92400e" strokeWidth="2.2" />
            <circle cx="52" cy="53" r="2.8" fill="#0f172a" />
            <circle cx="68" cy="53" r="2.8" fill="#0f172a" />
            <polygon points="56,60 64,60 60,64" fill="#78350f" />
            <path d="M54 67 Q60 72 66 67" stroke="#78350f" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'aviao':
        return (
          <g>
            <ellipse cx="42" cy="30" rx="14" ry="7" fill="#ffffff" stroke="#bae6fd" strokeWidth="1.5" />
            <polygon points="50,52 68,26 76,52" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.2" />
            <polygon points="48,60 66,86 74,60" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.2" />
            <ellipse cx="58" cy="56" rx="34" ry="11" fill="#ffffff" stroke="#0369a1" strokeWidth="2.6" />
            <polygon points="24,54 18,38 30,52" fill="#ef4444" stroke="#991b1b" strokeWidth="1.6" />
            <circle cx="76" cy="54" r="4" fill="#bae6fd" />
            <circle cx="62" cy="55" r="3" fill="#bae6fd" />
            <circle cx="50" cy="55" r="3" fill="#bae6fd" />
          </g>
        );
      case 'chinelo':
        return (
          <g>
            <ellipse cx="43" cy="58" rx="14" ry="29" transform="rotate(-10 43 58)" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" />
            <ellipse cx="77" cy="58" rx="14" ry="29" transform="rotate(10 77 58)" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" />
            <path d="M33 52 Q43 38 52 54" stroke="#facc15" strokeWidth="4.2" fill="none" strokeLinecap="round" />
            <path d="M68 54 Q77 38 87 52" stroke="#facc15" strokeWidth="4.2" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'toalha':
        return (
          <g>
            <rect x="28" y="30" width="64" height="54" rx="10" fill="#a7f3d0" stroke="#059669" strokeWidth="2.6" />
            <rect x="28" y="64" width="64" height="11" fill="#34d399" />
            <line x1="35" y1="84" x2="35" y2="91" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
            <line x1="47" y1="84" x2="47" y2="91" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
            <line x1="60" y1="84" x2="60" y2="91" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
            <line x1="73" y1="84" x2="73" y2="91" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
            <line x1="85" y1="84" x2="85" y2="91" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case 'caminho':
        return (
          <g>
            <rect x="16" y="22" width="88" height="70" rx="14" fill="#dcfce7" />
            {/* Caminho de pedrinhas na praça */}
            <path d="M36 92 Q48 64 46 50 Q44 36 66 22 L84 22 Q60 38 64 52 Q68 68 62 92 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="2.2" />
            <ellipse cx="52" cy="74" rx="5" ry="3" fill="#cbd5e1" />
            <ellipse cx="56" cy="58" rx="4.5" ry="2.8" fill="#cbd5e1" />
            <circle cx="31" cy="40" r="8" fill="#fb7185" />
            <circle cx="88" cy="68" r="9" fill="#38bdf8" />
          </g>
        );
      case 'trilha':
        return (
          <g>
            <rect x="16" y="22" width="88" height="70" rx="14" fill="#bbf7d0" />
            <path d="M34 92 Q48 62 56 44 Q62 32 76 22 L88 22 Q74 36 68 52 Q62 72 60 92 Z" fill="#fde68a" stroke="#b45309" strokeWidth="2.2" />
            {/* Pinheiros e placa de trilha */}
            <polygon points="28,54 38,34 48,54" fill="#16a34a" stroke="#14532d" strokeWidth="1.6" />
            <rect x="84" y="42" width="4" height="24" fill="#78350f" />
            <polygon points="74,44 96,44 100,48 96,52 74,52" fill="#f59e0b" stroke="#78350f" strokeWidth="1.6" />
          </g>
        );
      case 'braco':
        return (
          <g>
            {/* Braço erguido acenando com alegria */}
            <ellipse cx="60" cy="92" rx="34" ry="7" fill="#dcfce7" />
            <path d="M30 82 L44 56 L66 64 L54 88 Z" fill="#22c55e" stroke="#14532d" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M52 59 L68 38 L78 44 L62 66 Z" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.4" strokeLinejoin="round" />
            <circle cx="77" cy="36" r="10" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.4" />
            <path d="M72 28 L72 22 M78 27 L80 21 M84 30 L88 26" stroke="#9a3412" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );
      case 'abraco':
        return (
          <g>
            <ellipse cx="60" cy="91" rx="38" ry="7" fill="#fce7f3" />
            <circle cx="44" cy="44" r="14" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.2" />
            <circle cx="76" cy="44" r="14" fill="#fde68a" stroke="#92400e" strokeWidth="2.2" />
            <path d="M28 86 C30 60 60 60 64 86 Z" fill="#22c55e" />
            <path d="M56 86 C60 60 90 60 92 86 Z" fill="#ec4899" />
            <path d="M40 70 Q60 80 80 70" stroke="#f43f5e" strokeWidth="5" fill="none" strokeLinecap="round" />
            {/* Coração carinhoso acima */}
            <path d="M60 28 C55 21 46 23 48 30 C50 35 60 40 60 40 C60 40 70 35 72 30 C74 23 65 21 60 28 Z" fill="#f43f5e" />
          </g>
        );
      case 'prima':
        return (
          <g>
            {/* Duas primas sorrindo lado a lado */}
            <ellipse cx="60" cy="92" rx="40" ry="7" fill="#e0f2fe" />
            <circle cx="43" cy="44" r="14" fill="#ffedd5" stroke="#9a3412" strokeWidth="2.2" />
            <path d="M29 41 Q43 26 57 41" fill="#78350f" />
            <circle cx="39" cy="45" r="2" fill="#0f172a" />
            <circle cx="47" cy="45" r="2" fill="#0f172a" />
            <path d="M40 51 Q43 54 46 51" stroke="#9a3412" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M28 86 C30 62 56 62 58 86 Z" fill="#0ea5e9" />

            <circle cx="77" cy="46" r="14" fill="#fed7aa" stroke="#9a3412" strokeWidth="2.2" />
            <path d="M63 43 Q77 28 91 43" fill="#eab308" />
            <circle cx="73" cy="47" r="2" fill="#0f172a" />
            <circle cx="81" cy="47" r="2" fill="#0f172a" />
            <path d="M74 53 Q77 56 80 53" stroke="#9a3412" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <path d="M62 86 C64 64 90 64 92 86 Z" fill="#f43f5e" />
          </g>
        );
      case 'letra':
        return (
          <g>
            {/* Blocos coloridos de alfabeto A B C */}
            <rect x="20" y="48" width="34" height="34" rx="7" fill="#fef3c7" stroke="#d97706" strokeWidth="2.6" />
            <text x="37" y="72" textAnchor="middle" fontSize="22" fontWeight="900" fill="#b45309">
              A
            </text>
            <rect x="64" y="48" width="34" height="34" rx="7" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2.6" />
            <text x="81" y="72" textAnchor="middle" fontSize="22" fontWeight="900" fill="#0369a1">
              B
            </text>
            <rect x="42" y="20" width="34" height="34" rx="7" fill="#dcfce7" stroke="#16a34a" strokeWidth="2.6" />
            <text x="59" y="44" textAnchor="middle" fontSize="22" fontWeight="900" fill="#15803d">
              C
            </text>
          </g>
        );
      default:
        return (
          <g>
            <rect x="24" y="28" width="72" height="62" rx="14" fill="#fef3c7" stroke="#f59e0b" strokeWidth="3" />
            <circle cx="46" cy="50" r="8" fill="#fb7185" />
            <path d="M32 78 L52 58 L66 70 L86 50 L90 78 Z" fill="#34d399" />
          </g>
        );
    }
  };

  const [imgFailed, setImgFailed] = useState(false);
  const imgSrc = WORD_ILLUSTRATION_FILES[illustrationId];

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
      {imgSrc && !imgFailed ? (
        <img
          src={imgSrc}
          alt={`Ilustração da palavra ${word}`}
          loading="lazy"
          draggable={false}
          onError={() => setImgFailed(true)}
          className={`${sizeClass} object-contain`}
        />
      ) : (
        <svg viewBox="0 0 120 110" className={sizeClass} aria-label={`Ilustração da palavra ${word}`}>
          {renderArt()}
        </svg>
      )}
    </div>
  );
};
