import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Camera,
  Smile,
  Link as LinkIcon,
  Palette as PaletteIcon,
  X,
  Send,
  Sparkles,
  Globe,
  ChevronDown,
  Check
} from 'lucide-react';
import { sdk } from '../../sdk';
import { Language } from '../../data/translations';
import { useAuth } from '../../hooks/useAuth';
import { uploadMediaFile, compressImageBase64 } from '../../utils/mediaUploader';
import { MediaViewer } from '../ui/MediaViewer';
import { MarkdownEditorToolbar } from '../ui/MarkdownEditorToolbar';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';
import { sanitizePlainText, sanitizeMarkdownText } from '../../utils/sanitizer';
import { pickLang } from '../../utils/i18nHelpers';

interface FacebookPostCreatorProps {
  lang: Language;
  onSubmit: (postData: {
    title: string;
    content: string;
    imageUrl?: string;
    feeling?: string;
    category?: string;
    isProtected?: boolean;
  }) => Promise<void>;
  isSubmitting: boolean;
}

export const FacebookPostCreator: React.FC<FacebookPostCreatorProps> = ({
  lang,
  onSubmit,
  isSubmitting
}) => {
  const { user } = useAuth();

  const [isExpanded, setIsExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [viewMode, setViewMode] = useState<'edit' | 'split' | 'preview'>('edit');
  const [historyPast, setHistoryPast] = useState<string[]>([]);
  const [historyFuture, setHistoryFuture] = useState<string[]>([]);

  const [selectedFeeling, setSelectedFeeling] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('general');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [attachedMedia, setAttachedMedia] = useState<string | null>(null);
  const [isProtected, setIsProtected] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');

  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showCategoryDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target as Node)) {
        setShowCategoryDropdown(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCategoryDropdown(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showCategoryDropdown]);

  const handleContentChange = useCallback((nextText: string) => {
    setContent((prev) => {
      if (prev === nextText) return prev;
      setHistoryPast((past) => [...past, prev].slice(-40));
      setHistoryFuture([]);
      return nextText;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setContent((current) => {
        setHistoryFuture((future) => [current, ...future]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setContent((current) => {
        setHistoryPast((past) => [...past, current].slice(-40));
        return next;
      });
      return future.slice(1);
    });
  }, []);

  const handleGenerateAiPost = async (style: 'meme' | 'theory' | 'joy' | 'banner') => {
    setIsGeneratingAi(true);
    setIsExpanded(true);
    try {
      const prompts = {
        meme: pickLang(lang, {
          ru: 'Напиши смешной пост для форума Honkai Star Rail про недотёп в масках, Аху или неудачные крутки баннера. Сделай заголовок и текст с эмодзи и Markdown-форматированием.',
          en: 'Write a funny Honkai Star Rail forum post about Masked Fools, Aha or unlucky banner warps. Include title and formatted Markdown text.',
          by: 'Напішы смешны пост для форума Honkai Star Rail пра недарэкаў у масках, Аху або няўдалыя круткі банера. Зрабі загаловак і тэкст з эмодзі і Markdown-фарматаваннем.',
          de: 'Schreibe einen lustigen Honkai-Star-Rail-Forenbeitrag über Maskierte Narren, Aha oder unglückliche Banner-Ziehungen. Mit Titel und Markdown-Formatierung.',
          fr: 'Écris un post drôle pour le forum Honkai Star Rail sur les Fous masqués, Aha ou les tirages malchanceux. Inclus un titre et du texte Markdown.',
          zh: '写一篇有趣的崩坏：星穹铁道论坛帖子，关于假面愚者、阿哈或非酋抽卡。包含标题和 Markdown 格式正文。'
        }),
        theory: pickLang(lang, {
          ru: 'Напиши интригующую безумную теорию по лору HSR про Эонов и Аху. Сделай заголовок и текст с Markdown-форматированием.',
          en: 'Write an intriguing wild HSR lore theory about Aeons and Aha. Include title and Markdown text.',
          by: 'Напішы інтрыгуючую вар’яцкую тэорыю па лоры HSR пра Эонаў і Аху. Зрабі загаловак і тэкст з Markdown-фарматаваннем.',
          de: 'Schreibe eine faszinierende HSR-Lore-Theorie über Äonen und Aha mit Titel und Markdown-Text.',
          fr: 'Écris une théorie fascinante sur le lore de HSR à propos des Aiôns et d’Aha avec titre et Markdown.',
          zh: '写一篇引人入胜的星穹铁道背景理论，关于星神和阿哈。包含标题和 Markdown 文本。'
        }),
        joy: pickLang(lang, {
          ru: 'Напиши короткий манифест чистой Радости и веселья в стиле Ахи для соцсети.',
          en: 'Write a short manifesto of Joy in the style of Aha.',
          by: 'Напішы кароткі маніфест чыстай Радасці і весялосці ў стылі Ахі для сацсеткі.',
          de: 'Schreibe ein kurzes Manifest der Freude im Stil von Aha.',
          fr: 'Écris un court manifeste de la Joie dans le style d’Aha.',
          zh: '写一篇阿哈风格的欢愉短宣言。'
        }),
        banner: pickLang(lang, {
          ru: 'Напиши пост с отчетом о крутках нового баннера и призывом благословения Ахи.',
          en: 'Write a post reporting recent banner warps and asking for Aha blessing.',
          by: 'Напішы пост са справаздачай пра круткі новага банера і заклікам дабраславення Ахі.',
          de: 'Schreibe einen Beitrag über neue Banner-Ziehungen und bitte um Ahas Segen.',
          fr: 'Écris un post sur les tirages de la nouvelle bannière en demandant la bénédiction d’Aha.',
          zh: '写一篇关于新卡池抽卡战果并祈求阿哈祝福的帖子。'
        })
      };

      const result = await sdk.genai.generate(prompts[style], lang);
      if (result) {
        const lines = result.split('\n').filter(l => l.trim().length > 0);
        if (lines.length > 1) {
          setTitle(lines[0].replace(/^[#* \t]+/, '').slice(0, 80));
          handleContentChange(lines.slice(1).join('\n'));
        } else {
          handleContentChange(result);
        }
      }
    } catch (e) {
      console.warn('AI generation failed', e);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const [showFeelingPicker, setShowFeelingPicker] = useState(false);

  const [isDoodling, setIsDoodling] = useState(false);
  const [doodleColor, setDoodleColor] = useState('#ff4d4d');
  const [doodleBrushSize] = useState(4);
  const doodleCanvasRef = useRef<HTMLCanvasElement>(null);
  const doodleDrawingRef = useRef(false);

  const feelingsList = [
    { emoji: '🎭', label: { ru: 'веселится с Ахой', en: 'feeling joyful with Aha', by: 'весяліцца з Ахай', de: 'feiert mit Aha', fr: 's’amuse avec Aha', zh: '与阿哈同乐' } },
    { emoji: '💡', label: { ru: 'размышляет над лором', en: 'pondering deep lore', by: 'разважае над лорам', de: 'grübelt über Lore', fr: 'réfléchit au lore', zh: '思考剧情设定' } },
    { emoji: '🔥', label: { ru: 'горит азартом круток', en: 'hyped for warps', by: 'гарыць азартам крутак', de: 'heiß auf Ziehungen', fr: 'excité par les tirages', zh: '抽卡热情高涨' } },
    { emoji: '☕', label: { ru: 'отдыхает на Экспрессе', en: 'chilling on Express', by: 'адпачывае на Экспрэсе', de: 'entspannt im Express', fr: 'se détend dans l’Express', zh: '在星穹列车休息' } },
    { emoji: '🎉', label: { ru: 'празднует победу', en: 'celebrating victory', by: 'святкуе перамогу', de: 'feiert einen Sieg', fr: 'célèbre la victoire', zh: '庆祝胜利' } },
    { emoji: '🚀', label: { ru: 'бороздит космос', en: 'exploring cosmos', by: 'баразніць космас', de: 'erkundet das All', fr: 'explore le cosmos', zh: '探索宇宙' } },
    { emoji: '🎮', label: { ru: 'проходит Виртуальную Вселенную', en: 'clearing Simulated Universe', by: 'праходзіць Віртуальны Сусвет', de: 'spielt das Simulierte Universum', fr: 'explore l’Univers Simulé', zh: '通关模拟宇宙' } },
    { emoji: '🤡', label: { ru: 'троллит КММ', en: 'trolling the IPC', by: 'троліць КММ', de: 'trollt die IPC', fr: 'trolle l’IPC', zh: '整蛊星际和平公司' } },
    { emoji: '✨', label: { ru: 'творит шедевр', en: 'creating art', by: 'творыць шэдэўр', de: 'erschafft Kunst', fr: 'crée une œuvre', zh: '正在创作佳作' } },
    { emoji: '🤯', label: { ru: 'в шоке от сюжета', en: 'mind blown by story', by: 'у шоку ад сюжэту', de: 'überwältigt von der Story', fr: 'époustouflé par l’histoire', zh: '被剧情震撼' } }
  ];

  const categories = [
    { id: 'general', label: { ru: '💬 Всеобщий', en: '💬 General', by: '💬 Агульны', de: '💬 Allgemein', fr: '💬 Général', zh: '💬 综合' } },
    { id: 'theories', label: { ru: '💡 Теории', en: '💡 Theories', by: '💡 Тэорыі', de: '💡 Theorien', fr: '💡 Théories', zh: '💡 理论' } },
    { id: 'memes', label: { ru: '🎭 Мемы и Аха', en: '🎭 Memes & Aha', by: '🎭 Мемы і Аха', de: '🎭 Memes & Aha', fr: '🎭 Mèmes & Aha', zh: '🎭 梗图与阿哈' } },
    { id: 'events', label: { ru: '🎉 Ивенты', en: '🎉 Events', by: '🎉 Івенты', de: '🎉 Events', fr: '🎉 Événements', zh: '🎉 活动' } },
    { id: 'art', label: { ru: '🎨 Творчество', en: '🎨 Fan Art', by: '🎨 Творчасць', de: '🎨 Fankunst', fr: '🎨 Fan Art', zh: '🎨 同人创作' } },
    { id: 'guides', label: { ru: '📖 Гайды', en: '📖 Guides', by: '📖 Гайды', de: '📖 Guides', fr: '📖 Guides', zh: '📖 攻略' } }
  ];

  const startDoodling = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = doodleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    doodleDrawingRef.current = true;
    ctx.beginPath();

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.moveTo(clientX - rect.left, clientY - rect.top);
    ctx.strokeStyle = doodleColor;
    ctx.lineWidth = doodleBrushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const drawDoodle = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!doodleDrawingRef.current) return;
    e.preventDefault();
    const canvas = doodleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDoodling = () => {
    doodleDrawingRef.current = false;
  };

  const clearDoodle = () => {
    const canvas = doodleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const saveDoodle = () => {
    const canvas = doodleCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    setAttachedMedia(dataUrl);
    setIsDoodling(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      if (file.type.startsWith('video/')) {
        const uploadedUrl = await uploadMediaFile(file);
        setAttachedMedia(uploadedUrl);
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          const rawBase64 = reader.result as string;
          const compressed = await compressImageBase64(rawBase64, 1200, 1200, 0.8);
          const uploadedUrl = await uploadMediaFile(compressed, file.name);
          setAttachedMedia(uploadedUrl);
        };
        reader.readAsDataURL(file);
      }
    } catch (err) {
      console.error(err);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: 'Ошибка загрузки медиафайла',
          en: 'Failed to upload media file',
          by: 'Памылка загрузкі медыяфайла',
          de: 'Fehler beim Hochladen der Mediendatei',
          fr: 'Échec du téléversement du fichier',
          zh: '媒体文件上传失败'
        })
      }));
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async () => {
    const rawContent = content.trim();
    const rawTitle = title.trim();
    if (!rawContent && !rawTitle && !attachedMedia) return;

    const safeTitle = sanitizePlainText(rawTitle || rawContent.slice(0, 60), 120);
    const safeContent = sanitizeMarkdownText(rawContent, 8000);

    await onSubmit({
      title: safeTitle,
      content: safeContent,
      imageUrl: attachedMedia || undefined,
      feeling: selectedFeeling || undefined,
      category: selectedCategory,
      isProtected
    });

    setTitle('');
    setContent('');
    setHistoryPast([]);
    setHistoryFuture([]);
    setViewMode('edit');
    setSelectedFeeling(null);
    setAttachedMedia(null);
    setIsExpanded(false);
    setIsDoodling(false);
    setShowLinkInput(false);
  };

  if (!user) {
    return (
      <div className="glass-card border border-white/10 p-5 mb-6 text-center shadow-lg">
        <p className="text-sm text-white/60 mb-3">
          {pickLang(lang, {
            ru: 'Войдите в аккаунт, чтобы публиковать посты и делиться активностями',
            en: 'Sign in to share posts and publish activities',
            by: 'Увайдзіце ў акаўнт, каб публікаваць пасты і дзяліцца актыўнасцямі',
            de: 'Melden Sie sich an, um Beiträge und Aktivitäten zu teilen',
            fr: 'Connectez-vous pour publier des posts et partager vos activités',
            zh: '登录账号即可发布帖子和分享动态'
          })}
        </p>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('openEmailLogin'))}
          className="px-6 py-2.5 bg-gradient-to-r from-[#e04343] to-amber-500 text-white font-black text-xs uppercase tracking-wider rounded-2xl hover:brightness-110 transition-all shadow-[0_0_20px_rgba(224,67,67,0.3)] cursor-pointer"
        >
          {pickLang(lang, { ru: 'Войти в аккаунт', en: 'Sign In', by: 'Увайсці ў акаўнт', de: 'Anmelden', fr: 'Se connecter', zh: '登录' })}
        </button>
      </div>
    );
  }

  return (
    <div className="glass-card border border-white/15 hover:border-[#e04343]/35 transition-all p-4 sm:p-5 mb-6 relative overflow-visible">
      <div className="flex items-start gap-3">
        <img
          src={user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=1c1528&color=fff`}
          alt={user.displayName || 'User'}
          className="w-10 sm:w-11 h-10 sm:h-11 shrink-0 aspect-square rounded-full border-2 border-white/15 object-cover mt-0.5"
        />

        <div className="flex-1 min-w-0">
          {!isExpanded ? (
            <div
              onClick={() => setIsExpanded(true)}
              className="w-full glass-panel border border-white/12 hover:border-[#e04343]/40 rounded-2xl py-3 px-4 text-white/55 hover:text-white/85 text-sm cursor-pointer transition-all flex items-center justify-between"
            >
              <span className="truncate">
                {(() => {
                  const firstName = user.displayName?.split(' ')[0] || pickLang(lang, { ru: 'Путник', en: 'Traveler', by: 'Вандроўнік', de: 'Reisender', fr: 'Voyageur', zh: '开拓者' });
                  return pickLang(lang, {
                    ru: `Что у вас нового, ${firstName}?`,
                    en: `What's on your mind, ${firstName}?`,
                    by: `Што ў вас новага, ${firstName}?`,
                    de: `Was gibt es Neues, ${firstName}?`,
                    fr: `Quoi de neuf, ${firstName} ?`,
                    zh: `有什么新鲜事，${firstName}？`
                  });
                })()}
              </span>
              <Sparkles size={16} className="text-[#e04343] shrink-0 ml-2" />
            </div>
          ) : (
            <div className="space-y-3">
              {/* Top Meta Controls: Category, Feeling, Public */}
              <div className="flex flex-wrap items-center gap-2">
                {selectedFeeling && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill border border-[#e04343]/30 text-xs font-bold text-[#ff7a7a]">
                    <span>{selectedFeeling}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedFeeling(null)}
                      className="hover:text-white ml-1 text-xs cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                )}

                <div className="relative" ref={categoryDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                    className="glass-pill border border-white/15 hover:border-[#e04343]/60 rounded-xl px-3 py-1.5 text-xs font-bold text-white/90 focus:outline-none transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <span>
                      {(() => {
                        const found = categories.find(c => c.id === selectedCategory);
                        return found ? pickLang(lang, found.label) : pickLang(lang, categories[0].label);
                      })()}
                    </span>
                    <ChevronDown size={12} className={`text-white/50 transition-transform ${showCategoryDropdown ? 'rotate-180 text-[#e04343]' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {showCategoryDropdown && (
                      <motion.div
                        initial={{ opacity: 0, y: 5, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 5, scale: 0.96 }}
                        className="absolute left-0 top-full mt-1.5 z-40 glass-dropdown border border-white/15 rounded-2xl shadow-2xl p-1.5 w-48 space-y-0.5"
                      >
                        {categories.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedCategory(c.id);
                              setShowCategoryDropdown(false);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-between cursor-pointer ${
                              selectedCategory === c.id
                                ? 'bg-[#e04343]/20 text-[#ff6b6b]'
                                : 'text-white/75 hover:text-white hover:bg-white/10'
                            }`}
                          >
                            <span>{pickLang(lang, c.label)}</span>
                            {selectedCategory === c.id && <Check size={12} className="text-[#ff6b6b]" />}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="ml-auto text-[11px] text-white/45 flex items-center gap-1">
                  <Globe size={12} /> {pickLang(lang, { ru: 'Публично', en: 'Public', by: 'Публічна', de: 'Öffentlich', fr: 'Public', zh: '公开' })}
                </div>
              </div>

              {/* Title Input */}
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={pickLang(lang, {
                  ru: 'Заголовок темы (по желанию)...',
                  en: 'Post title (optional)...',
                  by: 'Загаловак тэмы (па жаданні)...',
                  de: 'Beitragstitel (optional)...',
                  fr: 'Titre du post (optionnel)...',
                  zh: '帖子标题（可选）...'
                })}
                className="w-full glass-input px-3.5 py-2.5 text-sm font-bold text-white placeholder-white/40 focus:outline-none"
              />

              {/* Rich Markdown Formatting Toolbar */}
              <MarkdownEditorToolbar
                textareaRef={contentTextareaRef}
                content={content}
                onChange={handleContentChange}
                viewMode={viewMode}
                setViewMode={setViewMode}
                lang={lang}
                onUndo={handleUndo}
                onRedo={handleRedo}
                canUndo={historyPast.length > 0}
                canRedo={historyFuture.length > 0}
              />

              {/* Editor / Split / Live Preview Body */}
              <div className={viewMode === 'split' ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : ''}>
                {(viewMode === 'edit' || viewMode === 'split') && (
                  <textarea
                    ref={contentTextareaRef}
                    value={content}
                    onChange={(e) => handleContentChange(e.target.value)}
                    placeholder={pickLang(lang, {
                      ru: 'Поделитесь новостью, теорией или гайдом... Поддерживается Markdown (**жирный**, *курсив*, > цитата, # заголовок, `код`).',
                      en: 'Share a thought, lore theory, or guide... Supports Markdown (**bold**, *italic*, > quote, # heading, `code`).',
                      by: 'Падзяліцеся навіной, тэорыяй або гайдам... Падтрымліваецца Markdown (**тоўсты**, *курсіў*, > цытата, # загаловак, `код`).',
                      de: 'Teilen Sie Neuigkeiten, Theorien oder Guides... Markdown wird unterstützt (**fett**, *kursiv*, > Zitat, # Überschrift, `Code`).',
                      fr: 'Partagez une actu, théorie ou guide... Markdown pris en charge (**gras**, *italique*, > citation, # titre, `code`).',
                      zh: '分享动态、理论或攻略... 支持 Markdown（**粗体**、*斜体*、> 引用、# 标题、`代码`）。'
                    })}
                    className="w-full glass-input p-3.5 text-sm text-white placeholder-white/40 focus:outline-none min-h-[140px] resize-y leading-relaxed"
                  />
                )}

                {(viewMode === 'preview' || viewMode === 'split') && (
                  <div className="glass-panel border border-white/15 rounded-2xl p-3.5 min-h-[140px] max-h-[340px] overflow-y-auto custom-scrollbar">
                    {content.trim() ? (
                      <MarkdownRenderer content={content} />
                    ) : (
                      <p className="text-xs text-white/40 italic">
                        {pickLang(lang, {
                          ru: 'Предпросмотр форматирования появится здесь...',
                          en: 'Formatted preview will appear here...',
                          by: 'Папярэдні прагляд фарматавання з’явіцца тут...',
                          de: 'Die formatierte Vorschau erscheint hier...',
                          fr: 'L’aperçu formaté apparaîtra ici...',
                          zh: '排版预览将在此处显示...'
                        })}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Inline Media URL Input */}
              {showLinkInput && (
                <div className="glass-panel border border-white/15 rounded-2xl p-2.5 flex items-center gap-2">
                  <LinkIcon size={14} className="text-sky-400 shrink-0 ml-1" />
                  <input
                    type="url"
                    value={linkUrlInput}
                    onChange={(e) => setLinkUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (linkUrlInput.trim()) {
                          setAttachedMedia(linkUrlInput.trim());
                          setLinkUrlInput('');
                          setShowLinkInput(false);
                        }
                      } else if (e.key === 'Escape') {
                        setShowLinkInput(false);
                      }
                    }}
                    placeholder={pickLang(lang, {
                      ru: 'Вставьте ссылку на YouTube, видео или фото...',
                      en: 'Paste YouTube or image URL...',
                      by: 'Устаўце спасылку на YouTube, відэа ці фота...',
                      de: 'YouTube-, Video- oder Bild-URL einfügen...',
                      fr: 'Collez une URL YouTube, vidéo ou image...',
                      zh: '粘贴 YouTube、视频或图片链接...'
                    })}
                    className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder-white/40 focus:outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (linkUrlInput.trim()) {
                        setAttachedMedia(linkUrlInput.trim());
                        setLinkUrlInput('');
                        setShowLinkInput(false);
                      }
                    }}
                    disabled={!linkUrlInput.trim()}
                    className="px-3 py-1.5 rounded-xl bg-[#ff4d4d] text-white text-xs font-black disabled:opacity-40 cursor-pointer"
                  >
                    {pickLang(lang, { ru: 'Добавить', en: 'Add', by: 'Дадаць', de: 'Hinzufügen', fr: 'Ajouter', zh: '添加' })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLinkInput(false)}
                    className="p-1.5 rounded-xl text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Attached Media Preview */}
              {attachedMedia && (
                <div className="relative max-w-sm glass-panel border border-white/15 rounded-2xl p-2 group">
                  <MediaViewer url={attachedMedia} maxHeight="max-h-[200px]" />
                  <button
                    type="button"
                    onClick={() => setAttachedMedia(null)}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-lg hover:bg-red-600 transition-colors z-10 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Doodle Drawing Pad */}
              {isDoodling && (
                <div className="glass-panel border border-[#ff4d4d]/35 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase text-white tracking-wider flex items-center gap-1.5">
                      <PaletteIcon size={14} className="text-[#ff4d4d]" />
                      {pickLang(lang, { ru: 'Нарисуйте дудл', en: 'Aha Doodle Pad', by: 'Намалюйце дудл', de: 'Aha Doodle-Pad', fr: 'Ardoise Doodle Aha', zh: '阿哈涂鸦板' })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsDoodling(false)}
                      className="text-white/50 hover:text-white cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 items-center">
                    <canvas
                      ref={doodleCanvasRef}
                      width={320}
                      height={200}
                      onMouseDown={startDoodling}
                      onMouseMove={drawDoodle}
                      onMouseUp={stopDoodling}
                      onMouseLeave={stopDoodling}
                      onTouchStart={startDoodling}
                      onTouchMove={drawDoodle}
                      onTouchEnd={stopDoodling}
                      className="bg-black/40 border border-white/15 rounded-2xl cursor-crosshair touch-none w-full max-w-[320px] h-[200px]"
                    />
                    <div className="space-y-3 w-full sm:w-auto">
                      <div className="flex flex-wrap gap-1.5">
                        {['#ff4d4d', '#4da6ff', '#4dff88', '#ffff4d', '#ff4dff', '#ffffff', '#0d0b14'].map(color => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setDoodleColor(color)}
                            className={`w-6 h-6 rounded-full border transition-all cursor-pointer ${doodleColor === color ? 'scale-110 border-white ring-2 ring-[#ff4d4d]/40' : 'border-white/25'}`}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={clearDoodle}
                          className="px-3 py-1.5 glass-pill hover:bg-white/15 rounded-xl text-xs font-bold text-white/75 cursor-pointer"
                        >
                          {pickLang(lang, { ru: 'Очистить', en: 'Clear', by: 'Ачысціць', de: 'Löschen', fr: 'Effacer', zh: '清除' })}
                        </button>
                        <button
                          type="button"
                          onClick={saveDoodle}
                          className="px-4 py-1.5 bg-[#ff4d4d] text-white hover:bg-white hover:text-zinc-950 rounded-xl text-xs font-black cursor-pointer transition-colors"
                        >
                          {pickLang(lang, { ru: 'Прикрепить', en: 'Attach', by: 'Прымацаваць', de: 'Anhängen', fr: 'Joindre', zh: '附加' })}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Action Bar */}
      <div className="border-t border-white/10 mt-4 pt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <input
            type="file"
            id="fb-post-file-upload"
            className="hidden"
            accept="image/*,video/*"
            onChange={handleFileUpload}
            disabled={isUploading}
          />
          <label
            htmlFor="fb-post-file-upload"
            onClick={() => setIsExpanded(true)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-white/75 hover:text-white glass-pill border border-white/10 hover:bg-white/15 cursor-pointer transition-all ${isUploading ? 'opacity-50' : ''}`}
          >
            <Camera size={16} className="text-emerald-400" />
            <span className="hidden sm:inline">{pickLang(lang, { ru: 'Фото / Видео', en: 'Photo / Video', by: 'Фота / Відэа', de: 'Foto / Video', fr: 'Photo / Vidéo', zh: '图片 / 视频' })}</span>
          </label>

          <button
            type="button"
            onClick={() => {
              setIsExpanded(true);
              setShowFeelingPicker(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-white/75 hover:text-white glass-pill border border-white/10 hover:bg-white/15 transition-all cursor-pointer"
          >
            <Smile size={16} className="text-amber-400" />
            <span className="hidden sm:inline">{pickLang(lang, { ru: 'Чувство / Статус', en: 'Feeling / Activity', by: 'Пачуццё / Статус', de: 'Gefühl / Aktivität', fr: 'Humeur / Activité', zh: '心情 / 状态' })}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsExpanded(true);
              setIsDoodling(!isDoodling);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-white/75 hover:text-white glass-pill border border-white/10 hover:bg-white/15 transition-all cursor-pointer"
          >
            <PaletteIcon size={16} className="text-pink-400" />
            <span className="hidden sm:inline">{pickLang(lang, { ru: 'Дудл', en: 'Doodle', by: 'Дудл', de: 'Kritzelei', fr: 'Doodle', zh: '涂鸦' })}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsExpanded(true);
              setShowLinkInput((prev) => !prev);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-white/75 hover:text-white glass-pill border border-white/10 hover:bg-white/15 transition-all cursor-pointer"
          >
            <LinkIcon size={16} className="text-sky-400" />
            <span className="hidden sm:inline">{pickLang(lang, { ru: 'Ссылка', en: 'Link', by: 'Спасылка', de: 'Link', fr: 'Lien', zh: '链接' })}</span>
          </button>

          <button
            type="button"
            onClick={() => handleGenerateAiPost('meme')}
            disabled={isGeneratingAi}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-fuchsia-300 hover:text-white glass-pill bg-gradient-to-r from-fuchsia-600/20 to-purple-600/20 hover:from-fuchsia-600/35 hover:to-purple-600/35 border border-fuchsia-500/30 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            title={pickLang(lang, { ru: 'Сгенерировать пост с Аха-ИИ', en: 'Generate post with Aha AI', by: 'Згенераваць пост з Аха-ІІ', de: 'Beitrag mit Aha-KI erstellen', fr: 'Générer un post avec Aha IA', zh: '用阿哈 AI 生成帖子' })}
          >
            <Sparkles size={16} className={`text-fuchsia-400 ${isGeneratingAi ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {isGeneratingAi
                ? pickLang(lang, { ru: 'Генерация...', en: 'Generating...', by: 'Генерацыя...', de: 'Wird erstellt...', fr: 'Génération...', zh: '生成中...' })
                : pickLang(lang, { ru: 'Аха-ИИ Пост', en: 'Aha AI Post', by: 'Аха-ІІ Пост', de: 'Aha-KI Beitrag', fr: 'Post Aha IA', zh: '阿哈 AI 帖' })}
            </span>
          </button>
        </div>

        {isExpanded && (
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => {
                setIsExpanded(false);
                setShowLinkInput(false);
              }}
              className="px-3 py-2 text-xs font-bold text-white/55 hover:text-white transition-colors cursor-pointer"
            >
              {pickLang(lang, { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' })}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={(!content.trim() && !title.trim() && !attachedMedia) || isSubmitting || isUploading}
              className="px-5 py-2 bg-gradient-to-r from-[#e04343] to-amber-500 text-white font-black text-xs uppercase tracking-wider rounded-2xl hover:brightness-110 transition-all disabled:opacity-50 shadow-[0_0_20px_rgba(224,67,67,0.3)] flex items-center gap-1.5 active:scale-95 cursor-pointer"
            >
              {isSubmitting ? (
                <span>...</span>
              ) : (
                <>
                  <Send size={13} />
                  <span>{pickLang(lang, { ru: 'Опубликовать', en: 'Post', by: 'Апублікаваць', de: 'Veröffentlichen', fr: 'Publier', zh: '发布' })}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Feeling Picker Modal */}
      {showFeelingPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm glass-modal border border-white/20 rounded-3xl p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Smile size={18} className="text-[#e04343]" />
                {pickLang(lang, { ru: 'Как вы себя чувствуете?', en: 'How are you feeling?', by: 'Як вы сябе адчуваеце?', de: 'Wie fühlen Sie sich?', fr: 'Comment vous sentez-vous ?', zh: '你现在感觉如何？' })}
              </h4>
              <button
                type="button"
                onClick={() => setShowFeelingPicker(false)}
                className="text-white/50 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5 max-h-[300px] overflow-y-auto pr-1">
              {feelingsList.map((f) => {
                const labelText = pickLang(lang, f.label);
                return (
                  <button
                    key={f.emoji + f.label.ru}
                    type="button"
                    onClick={() => {
                      setSelectedFeeling(`${f.emoji} ${labelText}`);
                      setShowFeelingPicker(false);
                    }}
                    className="flex items-center gap-3 p-2.5 rounded-2xl glass-panel hover:bg-[#ff4d4d]/15 hover:border-[#ff4d4d]/40 border border-white/10 text-left text-xs font-bold text-white transition-all cursor-pointer"
                  >
                    <span className="text-xl">{f.emoji}</span>
                    <span>{labelText}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
