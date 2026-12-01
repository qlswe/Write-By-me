import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Type, Palette, Sparkles, Check, Monitor } from 'lucide-react';
import { Language } from '../../data/translations';
import { ACCENT_COLOR_PRESETS } from '../../utils/theme';
import { useFontSize, getFontSizePresetLabel } from '../../hooks/useFontSize';
import { ModalPortal } from './ModalPortal';
import { pickLang } from '../../utils/i18nHelpers';

export type GlassMode = 'auto' | 'legacy' | 'off';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  glassMode: GlassMode;
  setGlassMode: (mode: GlassMode) => void;
  isWindows?: boolean;
  userAccentColor?: string;
  onUpdateUserAccentColor?: (color: string) => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  lang,
  glassMode,
  setGlassMode,
  isWindows = false,
  userAccentColor = '#ff4d4d',
  onUpdateUserAccentColor
}) => {
  const { fontSizePercent, setFontSize, presets } = useFontSize();

  const glassOptions: { id: GlassMode; title: string; desc: string; disabled?: boolean }[] = [
    {
      id: 'auto',
      title: pickLang(lang, {
        ru: 'Обычное жидкое стекло',
        en: 'Standard Liquid Glass',
        by: 'Звычайнае вадкае шкло',
        de: 'Standard-Flüssigglas',
        fr: 'Verre liquide standard',
        zh: '标准液态玻璃',
      }),
      desc: pickLang(lang, {
        ru: 'Натуральное размытие и прозрачность (Android 12+ / Windows)',
        en: 'Natural blur & translucency (Android 12+ / Windows)',
        by: 'Натуральнае размыццё і празрыстасць (Android 12+ / Windows)',
        de: 'Natürliche Unschärfe & Transparenz (Android 12+ / Windows)',
        fr: 'Flou naturel et translucidité (Android 12+ / Windows)',
        zh: '自然模糊与半透明效果（Android 12+ / Windows）',
      }),
    },
    {
      id: 'legacy',
      title: pickLang(lang, {
        ru: 'С натягом (старые устройства)',
        en: 'Legacy Glass (Old Devices)',
        by: 'Палегчанае шкло (старыя прылады)',
        de: 'Leichtglas (ältere Geräte)',
        fr: 'Verre léger (anciens appareils)',
        zh: '轻量玻璃（旧设备）',
      }),
      desc: pickLang(lang, {
        ru: 'Лёгкая прозрачность и мягкое размытие без нагрузки на GPU',
        en: 'Lightweight translucency & soft blur without GPU overload',
        by: 'Лёгкая празрыстасць і мяккае размыццё без нагрузкі на GPU',
        de: 'Leichte Transparenz & sanfte Unschärfe ohne GPU-Last',
        fr: 'Translucidité légère et flou doux sans surcharge GPU',
        zh: '轻量透明与柔和模糊，不占用过多 GPU',
      }),
      disabled: isWindows,
    },
    {
      id: 'off',
      title: pickLang(lang, {
        ru: 'Без прозрачности',
        en: 'Opaque Surface',
        by: 'Без празрыстасці',
        de: 'Undurchsichtige Oberfläche',
        fr: 'Surface opaque',
        zh: '纯色不透明',
      }),
      desc: pickLang(lang, {
        ru: 'Плотный фон и отключение размытия для экономии батареи',
        en: 'Solid opaque surface to save battery',
        by: 'Шчыльны фон і адключэнне размыцця для эканоміі батарэі',
        de: 'Fester Hintergrund ohne Unschärfe zum Batteriesparen',
        fr: 'Fond solide sans flou pour économiser la batterie',
        zh: '纯色背景并关闭模糊以节省电量',
      }),
      disabled: isWindows,
    },
  ];

  const effectiveMode: GlassMode = isWindows ? 'auto' : glassMode;

  return (
    <AnimatePresence>
      {isOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full sm:max-w-md glass-modal rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 text-white max-h-[88dvh] overflow-y-auto"
            >
              <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4 sm:hidden" />

              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold tracking-tight">
                  {pickLang(lang, {
                    ru: 'Настройки интерфейса',
                    en: 'Interface Settings',
                    by: 'Налады інтэрфейсу',
                    de: 'Oberflächen-Einstellungen',
                    fr: "Paramètres d'interface",
                    zh: '界面设置',
                  })}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full glass-pill text-white/70 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-6">
                {/* Font Size */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white/70">
                    <Type size={15} className="text-[#ff4d4d]" />
                    <span>
                      {pickLang(lang, {
                        ru: 'Размер текста',
                        en: 'Text Size',
                        by: 'Памер тэксту',
                        de: 'Textgröße',
                        fr: 'Taille du texte',
                        zh: '文字大小',
                      })}
                    </span>
                    <span className="ml-auto font-mono text-white/50 tabular-nums">{fontSizePercent}%</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {presets.map((preset) => {
                      const active = fontSizePercent === preset.percentage;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setFontSize(preset.percentage)}
                          title={getFontSizePresetLabel(preset, lang)}
                          className={`min-h-[44px] px-3 py-2 rounded-2xl text-xs font-semibold transition-all cursor-pointer border ${
                            active
                              ? 'bg-[#ff4d4d] text-white border-transparent'
                              : 'glass-pill text-white/80 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {preset.percentage}%
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accent Color */}
                {onUpdateUserAccentColor && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white/70">
                      <Palette size={15} className="text-[#ff4d4d]" />
                      <span>
                        {pickLang(lang, {
                          ru: 'Акцентный цвет',
                          en: 'Accent Color',
                          by: 'Акцэнтны колер',
                          de: 'Akzentfarbe',
                          fr: "Couleur d'accent",
                          zh: '强调色',
                        })}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2.5">
                      {ACCENT_COLOR_PRESETS.map((preset) => {
                        const active = userAccentColor.toLowerCase() === preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.hex}
                            type="button"
                            onClick={() => onUpdateUserAccentColor(preset.hex)}
                            title={pickLang(lang, preset.names)}
                            className={`h-11 rounded-2xl flex items-center justify-center transition-transform active:scale-95 cursor-pointer border ${
                              active ? 'border-white scale-105' : 'border-white/15 hover:border-white/40'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          >
                            {active && <Check size={16} className="text-white drop-shadow" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Liquid Glass Mode Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white/70 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Sparkles size={15} className="text-[#ff4d4d]" />
                      <span>
                        {pickLang(lang, {
                          ru: 'Режим жидкого стекла',
                          en: 'Liquid Glass Mode',
                          by: 'Рэжым вадкага шкла',
                          de: 'Flüssigglas-Modus',
                          fr: 'Mode verre liquide',
                          zh: '液态玻璃模式',
                        })}
                      </span>
                    </div>
                    {isWindows && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-[10px] font-semibold">
                        <Monitor size={11} />
                        {pickLang(lang, {
                          ru: 'Windows: всегда вкл.',
                          en: 'Windows: Always On',
                          by: 'Windows: заўсёды ўкл.',
                          de: 'Windows: Immer an',
                          fr: 'Windows : Toujours actif',
                          zh: 'Windows：始终开启',
                        })}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {glassOptions.map((opt) => {
                      const active = effectiveMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={opt.disabled}
                          onClick={() => setGlassMode(opt.id)}
                          className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                            opt.disabled
                              ? 'opacity-45 cursor-not-allowed glass-panel border-white/5'
                              : active
                              ? 'bg-[#ff4d4d]/15 border-[#ff4d4d]/50 text-white cursor-pointer'
                              : 'glass-panel border-white/10 text-white/80 hover:text-white hover:bg-white/[0.08] cursor-pointer'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs sm:text-sm font-semibold text-white">{opt.title}</div>
                            <p className="text-[11px] text-white/60 leading-snug">{opt.desc}</p>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                              active ? 'bg-[#ff4d4d] border-[#ff4d4d]' : 'border-white/25'
                            }`}
                          >
                            {active && <Check size={12} className="text-white" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </ModalPortal>
      )}
    </AnimatePresence>
  );
};
