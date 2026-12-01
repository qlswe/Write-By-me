import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Plus, Trash2, Check } from 'lucide-react';
import { Language } from '../../data/translations';
import { ModalPortal } from './ModalPortal';
import { CustomReaction } from '../../hooks/useCustomReactions';
import { useAuth } from '../../hooks/useAuth';
import { pickLang } from '../../utils/i18nHelpers';

interface CustomReactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  customReactions: CustomReaction[];
  onCreate: (input: { emoji: string; label: string; color: string }) => Promise<CustomReaction>;
  onDelete: (id: string) => Promise<void>;
  onSelectReaction?: (emoji: string) => void;
}

const SUGGESTED_EMOJIS = [
  '🗿', '🤡', '💎', '👑', '⚡', '💀', '👀', '🤝',
  '🎭', '🤯', '🥶', '🥳', '🫡', '🫠', '❤️‍🔥', '🚀',
  'АХА', 'БАЗА', 'ИМБА', 'GG',
];

const COLOR_OPTIONS = [
  '#ff4d4d',
  '#f59e0b',
  '#10b981',
  '#38bdf8',
  '#a855f7',
  '#ec4899',
  '#94a3b8',
];

export const CustomReactionModal: React.FC<CustomReactionModalProps> = ({
  isOpen,
  onClose,
  lang,
  customReactions,
  onCreate,
  onDelete,
  onSelectReaction,
}) => {
  const { user, isAdmin } = useAuth();

  const [emoji, setEmoji] = useState('🗿');
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#ff4d4d');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emoji.trim() || !label.trim()) {
      setError(pickLang(lang, {
        ru: 'Укажите эмодзи/текст и название реакции',
        en: 'Enter emoji/symbol and reaction name',
        by: 'Укажыце эмодзі/тэкст і назву рэакцыі',
        de: 'Emoji/Symbol und Reaktionsname eingeben',
        fr: 'Entrez un emoji/symbole et un nom de réaction',
        zh: '请输入表情/符号和回应名称',
      }));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await onCreate({ emoji: emoji.trim(), label: label.trim(), color });
      setLabel('');
      if (onSelectReaction) {
        onSelectReaction(created.emoji);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || pickLang(lang, {
        ru: 'Не удалось создать реакцию',
        en: 'Failed to create reaction',
        by: 'Не ўдалося стварыць рэакцыю',
        de: 'Reaktion konnte nicht erstellt werden',
        fr: 'Impossible de créer la réaction',
        zh: '创建回应失败',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center p-0 sm:p-4">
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
              transition={{ duration: 0.16 }}
              className="relative z-10 w-full sm:max-w-md glass-modal rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 text-white max-h-[88dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4 sm:hidden" />

              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold tracking-tight">
                  {pickLang(lang, {
                    ru: 'Кастомные реакции',
                    en: 'Custom Reactions',
                    by: 'Кастамныя рэакцыі',
                    de: 'Eigene Reaktionen',
                    fr: 'Réactions personnalisées',
                    zh: '自定义回应',
                  })}
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full glass-pill text-white/70 hover:text-white cursor-pointer"
                  aria-label={pickLang(lang, {
                    ru: 'Закрыть',
                    en: 'Close',
                    by: 'Закрыць',
                    de: 'Schließen',
                    fr: 'Fermer',
                    zh: '关闭',
                  })}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Create Custom Reaction Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-white/65 mb-2">
                    {pickLang(lang, {
                      ru: 'Эмодзи или короткий текст (до 12 символов)',
                      en: 'Emoji or short text (max 12 chars)',
                      by: 'Эмодзі ці кароткі тэкст (да 12 сімвалаў)',
                      de: 'Emoji oder kurzer Text (max. 12 Zeichen)',
                      fr: 'Emoji ou texte court (max 12 car.)',
                      zh: '表情符号或短文本（最多 12 个字符）',
                    })}
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="text"
                      value={emoji}
                      onChange={(e) => setEmoji(e.target.value.slice(0, 12))}
                      maxLength={12}
                      placeholder="🗿"
                      className="w-24 text-center text-base font-bold glass-input px-3 py-2.5 rounded-2xl"
                    />
                    <input
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value.slice(0, 28))}
                      maxLength={28}
                      placeholder={pickLang(lang, {
                        ru: 'Название (напр. База)',
                        en: 'Label (e.g. Based)',
                        by: 'Назва (напр. База)',
                        de: 'Bezeichnung (z. B. Stark)',
                        fr: 'Nom (ex. Solide)',
                        zh: '名称（例如：太强了）',
                      })}
                      className="flex-1 min-w-0 text-sm glass-input px-3.5 py-2.5 rounded-2xl"
                    />
                  </div>
                </div>

                {/* Quick Pickers */}
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_EMOJIS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setEmoji(sym)}
                      className={`px-2.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        emoji === sym
                          ? 'bg-white/20 text-white border border-white/30'
                          : 'glass-pill text-white/80 hover:bg-white/12'
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>

                {/* Color Picker */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white/65">
                    {pickLang(lang, {
                      ru: 'Цвет',
                      en: 'Accent',
                      by: 'Колер',
                      de: 'Farbe',
                      fr: 'Couleur',
                      zh: '颜色',
                    })}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                          color === c ? 'scale-110 ring-2 ring-white' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      >
                        {color === c && <Check size={12} className="text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Preview */}
                <div className="flex items-center justify-between p-3 rounded-2xl glass-panel">
                  <span className="text-xs text-white/55">{pickLang(lang, {
                    ru: 'Предпросмотр:',
                    en: 'Preview:',
                    by: 'Перадпрагляд:',
                    de: 'Vorschau:',
                    fr: 'Aperçu :',
                    zh: '预览：',
                  })}</span>
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
                    style={{
                      backgroundColor: `${color}22`,
                      borderColor: `${color}55`,
                      color: '#fff',
                    }}
                  >
                    <span>{emoji || '✨'}</span>
                    <span>{label || pickLang(lang, {
                      ru: 'Реакция',
                      en: 'Reaction',
                      by: 'Рэакцыя',
                      de: 'Reaktion',
                      fr: 'Réaction',
                      zh: '回应',
                    })}</span>
                  </span>
                </div>

                {error && <p className="text-xs text-red-400">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting || !user}
                  className="w-full min-h-[44px] bg-[#ff4d4d] hover:opacity-90 disabled:opacity-50 text-white font-semibold text-sm rounded-2xl flex items-center justify-center gap-2 transition-opacity cursor-pointer"
                >
                  <Plus size={16} />
                  <span>
                    {!user
                      ? pickLang(lang, {
                          ru: 'Войдите, чтобы создать',
                          en: 'Sign in to create',
                          by: 'Увайдзіце, каб стварыць',
                          de: 'Zum Erstellen anmelden',
                          fr: 'Connectez-vous pour créer',
                          zh: '登录后创建',
                        })
                      : submitting
                      ? pickLang(lang, {
                          ru: 'Сохранение...',
                          en: 'Saving...',
                          by: 'Захаванне...',
                          de: 'Speichern...',
                          fr: 'Enregistrement...',
                          zh: '保存中...',
                        })
                      : pickLang(lang, {
                          ru: 'Добавить реакцию',
                          en: 'Add Reaction',
                          by: 'Дадаць рэакцыю',
                          de: 'Reaktion hinzufügen',
                          fr: 'Ajouter une réaction',
                          zh: '添加回应',
                        })}
                  </span>
                </button>
              </form>

              {/* Existing Community Custom Reactions */}
              {customReactions.length > 0 && (
                <div className="mt-6 pt-4 border-t border-white/10 space-y-2.5">
                  <div className="text-xs font-semibold text-white/60">
                    {pickLang(lang, {
                      ru: 'Доступные кастомные реакции',
                      en: 'Available Custom Reactions',
                      by: 'Даступныя кастамныя рэакцыі',
                      de: 'Verfügbare eigene Reaktionen',
                      fr: 'Réactions personnalisées disponibles',
                      zh: '可用的自定义回应',
                    })}
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                    {customReactions.map((cr) => {
                      const canDelete = user && !cr.id.startsWith('preset_') && (cr.createdBy === user.uid || isAdmin);
                      return (
                        <div
                          key={cr.id}
                          className="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 rounded-full text-xs font-medium border"
                          style={{
                            backgroundColor: `${cr.color}1c`,
                            borderColor: `${cr.color}44`,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (onSelectReaction) onSelectReaction(cr.emoji);
                              onClose();
                            }}
                            className="flex items-center gap-1.5 text-white cursor-pointer"
                          >
                            <span>{cr.emoji}</span>
                            <span>{cr.label}</span>
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDelete(cr.id)}
                              className="p-1 text-white/50 hover:text-red-400 rounded-full cursor-pointer"
                              title={pickLang(lang, {
                                ru: 'Удалить',
                                en: 'Delete',
                                by: 'Выдаліць',
                                de: 'Löschen',
                                fr: 'Supprimer',
                                zh: '删除',
                              })}
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        </ModalPortal>
      )}
    </AnimatePresence>
  );
};
