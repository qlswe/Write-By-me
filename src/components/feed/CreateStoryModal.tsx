import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, Image as ImageIcon, Type, Upload, Check, Trash2, Camera, Palette, Wand2 } from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { STORY_GRADIENTS } from '../../hooks/useStories';
import { uploadMediaFile, compressImageBase64 } from '../../utils/mediaUploader';
import { sdk } from '../../sdk';
import { pickLang } from '../../utils/i18nHelpers';

interface CreateStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  onPublishStory: (params: {
    type: 'text' | 'image';
    text: string;
    mediaUrl?: string;
    gradient?: string;
  }) => Promise<void>;
}

export const CreateStoryModal: React.FC<CreateStoryModalProps> = ({
  isOpen,
  onClose,
  lang,
  onPublishStory
}) => {
  const { user } = useAuth();
  const [storyType, setStoryType] = useState<'text' | 'image'>('text');
  const [text, setText] = useState('');
  const [selectedGradient, setSelectedGradient] = useState(STORY_GRADIENTS[0].class);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = async (ev) => {
          try {
            const raw = ev.target?.result as string;
            const compressed = await compressImageBase64(raw);
            setMediaUrl(compressed);
            setStoryType('image');
          } catch (err) {
            console.error("Failed to compress image:", err);
          } finally {
            setIsUploading(false);
          }
        };
        reader.onerror = () => setIsUploading(false);
        reader.readAsDataURL(file);
        return;
      } else {
        const uploadedUrl = await uploadMediaFile(file, user?.uid);
        if (uploadedUrl) {
          setMediaUrl(uploadedUrl);
          setStoryType('image');
        }
      }
    } catch (err) {
      console.error("Failed to upload story media:", err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAiInspiration = async () => {
    setIsGeneratingAi(true);
    try {
      const prompt = pickLang(lang, {
        ru: 'Напиши супер-короткую (1-2 предложения), яркую, веселую цитату или мысль для сторис в Honkai Star Rail про Радость, удачу в крутках или Масок Недотёп. С эмодзи.',
        en: 'Write a super short (1-2 sentences), vibrant, witty quote for Honkai Star Rail story about Joy, warp luck, or Masked Fools. With emojis.',
        by: 'Напішы супер-кароткую (1-2 сказы), яркую і вясёлую цытату для сторыс у Honkai Star Rail пра Радасць, поспех у крутках або Масак Дурняў. З эмодзі.',
        de: 'Schreibe ein sehr kurzes (1-2 Sätze), witziges Zitat für eine Honkai Star Rail Story über Freude, Warp-Glück oder die Maskierten Narren. Mit Emojis.',
        fr: 'Écris une très courte citation (1-2 phrases), drôle et vive pour une story Honkai Star Rail sur la Joie, la chance aux sauts ou les Fous Masqués. Avec des émojis.',
        zh: '为《崩坏：星穹铁道》动态写一句简短（1-2句）、幽默有活力的台词，主题关于欢愉、抽卡欧气或假面愚者。带表情符号。',
      });

      const res = await sdk.genai.generate(prompt, lang);
      if (res) {
        setText(res.replace(/^["'\s]+|["'\s]+$/g, ''));
      }
    } catch (e) {
      console.warn("AI generation error:", e);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handlePublish = async () => {
    if (!text.trim() && !mediaUrl) return;
    setIsPublishing(true);
    try {
      await onPublishStory({
        type: mediaUrl ? 'image' : 'text',
        text: text.trim(),
        mediaUrl: mediaUrl || undefined,
        gradient: selectedGradient
      });
      onClose();

      setText('');
      setMediaUrl(null);
    } catch (err) {
      console.error("Publish story error:", err);
    } finally {
      setIsPublishing(false);
    }
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
          className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="w-full max-w-md sm:max-w-lg bg-[#15101e] border border-[#3d2b4f]/70 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[86vh]"
          >

            <div className="shrink-0 p-4 sm:p-5 border-b border-[#251c35] flex items-center justify-between bg-[#1b1427]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#ff4d4d] to-fuchsia-500 flex items-center justify-center text-white shadow-md">
                  <Sparkles size={16} />
                </div>
                <h3 className="text-base font-black text-white">
                  {pickLang(lang, { ru: 'Создать историю', en: 'Create Story', by: 'Стварыць гісторыю', de: 'Story erstellen', fr: 'Créer une story', zh: '创建快拍' })}
                </h3>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto min-h-0 p-4 sm:p-5 space-y-4 custom-scrollbar">

              <div className="flex justify-center">
                <div
                  className={`w-44 h-60 sm:w-52 sm:h-72 rounded-2xl bg-gradient-to-b ${selectedGradient} p-3.5 sm:p-4 flex flex-col justify-between shadow-2xl relative overflow-hidden border-2 border-white/15`}
                >
                  {/* Author badge preview */}
                  <div className="flex items-center gap-2 relative z-10">
                    <img
                      src={user?.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user?.displayName || 'User')}`}
                      alt="Author"
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-white/80 object-cover shadow"
                    />
                    <div className="text-xs font-black text-white drop-shadow truncate">
                      {user?.displayName || 'User'}
                    </div>
                  </div>

                  {mediaUrl ? (
                    <div className="absolute inset-0 z-0">
                      <img src={mediaUrl} alt="Story Media" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/40" />
                    </div>
                  ) : null}

                  <div className="relative z-10 my-auto text-center px-1.5">
                    <p className="text-xs sm:text-sm font-black text-white drop-shadow-md leading-relaxed break-words line-clamp-5">
                      {text || pickLang(lang, {
                        ru: 'Ваш текст истории появится здесь...',
                        en: 'Your story text will appear here...',
                        by: 'Ваш тэкст гісторыі з’явіцца тут...',
                        de: 'Dein Story-Text erscheint hier...',
                        fr: 'Le texte de votre story apparaîtra ici...',
                        zh: '你的快拍文字将显示在这里...',
                      })}
                    </p>
                  </div>

                  <div className="relative z-10 flex justify-between items-center text-[9px] sm:text-[10px] text-white/70 font-mono">
                    <span>24h Story</span>
                    <span>Honkai Star Rail</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-[#0c0814] p-1.5 rounded-2xl border border-[#251c35]">
                <button
                  type="button"
                  onClick={() => { setStoryType('text'); setMediaUrl(null); }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    storyType === 'text' && !mediaUrl
                      ? 'bg-[#ff4d4d] text-white shadow-md'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  <Type size={15} />
                  <span>{pickLang(lang, { ru: 'Текст и Фон', en: 'Text & Gradient', by: 'Тэкст і Фон', de: 'Text & Farbverlauf', fr: 'Texte & Dégradé', zh: '文字与渐变' })}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    mediaUrl
                      ? 'bg-fuchsia-500 text-white shadow-md'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  <ImageIcon size={15} />
                  <span>{pickLang(lang, { ru: 'Фото + Текст', en: 'Photo + Text', by: 'Фота + Тэкст', de: 'Foto + Text', fr: 'Photo + Texte', zh: '图片 + 文字' })}</span>
                </button>
              </div>

              {/* Hidden File Input */}
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Text Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white/70">
                    {pickLang(lang, { ru: 'Текст истории:', en: 'Story text:', by: 'Тэкст гісторыі:', de: 'Story-Text:', fr: 'Texte de la story :', zh: '快拍内容：' })}
                  </label>
                  <button
                    type="button"
                    onClick={handleAiInspiration}
                    disabled={isGeneratingAi}
                    className="flex items-center gap-1 text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Wand2 size={13} className={isGeneratingAi ? 'animate-spin' : ''} />
                    <span>{isGeneratingAi ? pickLang(lang, {
                      ru: 'ИИ пишет...',
                      en: 'AI writing...',
                      by: 'ШІ піша...',
                      de: 'KI schreibt...',
                      fr: 'IA écrit...',
                      zh: 'AI 生成中...',
                    }) : pickLang(lang, {
                      ru: 'Аха-Идея',
                      en: 'Aha Idea',
                      by: 'Аха-Ідэя',
                      de: 'Aha-Idee',
                      fr: 'Idée Aha',
                      zh: '阿哈灵感',
                    })}</span>
                  </button>
                </div>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={pickLang(lang, {
                    ru: 'О чём вы думаете? Поделитесь с сообществом...',
                    en: 'What is on your mind? Share with the community...',
                    by: 'Пра што вы думаеце? Падзяліцеся з супольнасцю...',
                    de: 'Woran denkst du? Teile es mit der Community...',
                    fr: 'À quoi pensez-vous ? Partagez avec la communauté...',
                    zh: '此刻在想什么？与社区分享吧...',
                  })}
                  maxLength={240}
                  className="w-full bg-[#0d0917] border border-[#3d2b4f]/60 rounded-2xl p-3 text-sm text-white placeholder-white/40 focus:outline-none focus:border-[#ff4d4d] min-h-[75px] resize-none"
                />
                <div className="text-right text-[10px] text-white/40 font-mono">
                  {text.length}/240
                </div>
              </div>

              {/* Gradient Background Palettes */}
              {!mediaUrl && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-white/70 flex items-center gap-1.5">
                    <Palette size={14} className="text-[#ff4d4d]" />
                    <span>{pickLang(lang, { ru: 'Космический фон:', en: 'Cosmic Theme:', by: 'Касмічны фон:', de: 'Kosmischer Hintergrund:', fr: 'Thème cosmique :', zh: '宇宙背景：' })}</span>
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {STORY_GRADIENTS.map((grad) => (
                      <button
                        key={grad.id}
                        type="button"
                        onClick={() => setSelectedGradient(grad.class)}
                        className={`h-9 rounded-xl bg-gradient-to-r ${grad.class} border-2 transition-all flex items-center justify-center cursor-pointer ${
                          selectedGradient === grad.class
                            ? 'border-white scale-105 shadow-[0_0_12px_rgba(255,255,255,0.4)]'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                        title={grad.name}
                      >
                        {selectedGradient === grad.class && <Check size={14} className="text-white drop-shadow" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Media Attachment Info if attached */}
              {mediaUrl && (
                <div className="flex items-center justify-between bg-fuchsia-950/40 border border-fuchsia-500/30 rounded-2xl p-3">
                  <div className="flex items-center gap-2.5">
                    <img src={mediaUrl} alt="Attached" className="w-10 h-10 rounded-xl object-cover border border-white/20" />
                    <span className="text-xs font-bold text-fuchsia-200">
                      {pickLang(lang, { ru: 'Изображение прикреплено', en: 'Image attached', by: 'Відарыс прымацаваны', de: 'Bild angehängt', fr: 'Image jointe', zh: '已附加图片' })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMediaUrl(null)}
                    className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="shrink-0 p-4 sm:p-5 border-t border-[#251c35] flex items-center justify-end gap-3 bg-[#171022]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white/60 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
              >
                {pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={(!text.trim() && !mediaUrl) || isPublishing || isUploading}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-[#ff4d4d] to-fuchsia-600 text-white hover:from-[#ff6666] hover:to-fuchsia-500 transition-all shadow-lg hover:shadow-[0_0_20px_rgba(255,77,77,0.3)] disabled:opacity-40 active:scale-95 cursor-pointer"
              >
                {isPublishing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{pickLang(lang, { ru: 'Публикация...', en: 'Publishing...', by: 'Публікацыя...', de: 'Veröffentliche...', fr: 'Publication...', zh: '发布中...' })}</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={15} />
                    <span>{pickLang(lang, { ru: 'Опубликовать историю', en: 'Share Story', by: 'Апублікаваць гісторыю', de: 'Story teilen', fr: 'Publier la story', zh: '发布快拍' })}</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
};
