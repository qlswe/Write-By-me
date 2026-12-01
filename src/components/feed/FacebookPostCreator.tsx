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
  const isRu = lang === 'ru' || lang === 'by';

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
        meme: isRu
          ? 'Напиши смешной пост для форума Honkai Star Rail про недотёп в масках, Аху или неудачные крутки баннера. Сделай заголовок и текст с эмодзи и Markdown-форматированием.'
          : 'Write a funny Honkai Star Rail forum post about Masked Fools, Aha or unlucky banner warps. Include title and formatted Markdown text.',
        theory: isRu
          ? 'Напиши интригующую безумную теорию по лору HSR про Эонов и Аху. Сделай заголовок и текст с Markdown-форматированием.'
          : 'Write an intriguing wild HSR lore theory about Aeons and Aha. Include title and Markdown text.',
        joy: isRu
          ? 'Напиши короткий манифест чистой Радости и веселья в стиле Ахи для соцсети.'
          : 'Write a short manifesto of Joy in the style of Aha.',
        banner: isRu
          ? 'Напиши пост с отчетом о крутках нового баннера и призывом благословения Ахи.'
          : 'Write a post reporting recent banner warps and asking for Aha blessing.'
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
    { emoji: '🎭', labelRu: 'веселится с Ахой', labelEn: 'feeling joyful with Aha' },
    { emoji: '💡', labelRu: 'размышляет над лором', labelEn: 'pondering deep lore' },
    { emoji: '🔥', labelRu: 'горит азартом круток', labelEn: 'hyped for warps' },
    { emoji: '☕', labelRu: 'отдыхает на Экспрессе', labelEn: 'chilling on Express' },
    { emoji: '🎉', labelRu: 'празднует победу', labelEn: 'celebrating victory' },
    { emoji: '🚀', labelRu: 'бороздит космос', labelEn: 'exploring cosmos' },
    { emoji: '🎮', labelRu: 'проходит Виртуальную Вселенную', labelEn: 'clearing Simulated Universe' },
    { emoji: '🤡', labelRu: 'троллит КММ', labelEn: 'trolling the IPC' },
    { emoji: '✨', labelRu: 'творит шедевр', labelEn: 'creating art' },
    { emoji: '🤯', labelRu: 'в шоке от сюжета', labelEn: 'mind blown by story' }
  ];

  const categories = [
    { id: 'general', labelRu: '💬 Всеобщий', labelEn: '💬 General' },
    { id: 'theories', labelRu: '💡 Теории', labelEn: '💡 Theories' },
    { id: 'memes', labelRu: '🎭 Мемы и Аха', labelEn: '🎭 Memes & Aha' },
    { id: 'events', labelRu: '🎉 Ивенты', labelEn: '🎉 Events' },
    { id: 'art', labelRu: '🎨 Творчество', labelEn: '🎨 Fan Art' },
    { id: 'guides', labelRu: '📖 Гайды', labelEn: '📖 Guides' }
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
        detail: isRu ? 'Ошибка загрузки медиафайла' : 'Failed to upload media file'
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
          {isRu ? 'Войдите в аккаунт, чтобы публиковать посты и делиться активностями' : 'Sign in to share posts and publish activities'}
        </p>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('openEmailLogin'))}
          className="px-6 py-2.5 bg-gradient-to-r from-[#e04343] to-amber-500 text-white font-black text-xs uppercase tracking-wider rounded-2xl hover:brightness-110 transition-all shadow-[0_0_20px_rgba(224,67,67,0.3)] cursor-pointer"
        >
          {isRu ? 'Войти в аккаунт' : 'Sign In'}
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
                {isRu
                  ? `Что у вас нового, ${user.displayName?.split(' ')[0] || 'Путник'}?`
                  : `What's on your mind, ${user.displayName?.split(' ')[0] || 'Traveler'}?`}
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
                      {categories.find(c => c.id === selectedCategory)?.[isRu ? 'labelRu' : 'labelEn'] || '💬 Всеобщий'}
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
                            <span>{isRu ? c.labelRu : c.labelEn}</span>
                            {selectedCategory === c.id && <Check size={12} className="text-[#ff6b6b]" />}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="ml-auto text-[11px] text-white/45 flex items-center gap-1">
                  <Globe size={12} /> {isRu ? 'Публично' : 'Public'}
                </div>
              </div>

              {/* Title Input */}
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isRu ? 'Заголовок темы (по желанию)...' : 'Post title (optional)...'}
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
                    placeholder={isRu
                      ? 'Поделитесь новостью, теорией или гайдом... Поддерживается Markdown (**жирный**, *курсив*, > цитата, # заголовок, `код`).'
                      : 'Share a thought, lore theory, or guide... Supports Markdown (**bold**, *italic*, > quote, # heading, `code`).'}
                    className="w-full glass-input p-3.5 text-sm text-white placeholder-white/40 focus:outline-none min-h-[140px] resize-y leading-relaxed"
                  />
                )}

                {(viewMode === 'preview' || viewMode === 'split') && (
                  <div className="glass-panel border border-white/15 rounded-2xl p-3.5 min-h-[140px] max-h-[340px] overflow-y-auto custom-scrollbar">
                    {content.trim() ? (
                      <MarkdownRenderer content={content} />
                    ) : (
                      <p className="text-xs text-white/40 italic">
                        {isRu ? 'Предпросмотр форматирования появится здесь...' : 'Formatted preview will appear here...'}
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
                    placeholder={isRu ? 'Вставьте ссылку на YouTube, видео или фото...' : 'Paste YouTube or image URL...'}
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
                    {isRu ? 'Добавить' : 'Add'}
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
                      {isRu ? 'Нарисуйте дудл' : 'Aha Doodle Pad'}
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
                          {isRu ? 'Очистить' : 'Clear'}
                        </button>
                        <button
                          type="button"
                          onClick={saveDoodle}
                          className="px-4 py-1.5 bg-[#ff4d4d] text-white hover:bg-white hover:text-zinc-950 rounded-xl text-xs font-black cursor-pointer transition-colors"
                        >
                          {isRu ? 'Прикрепить' : 'Attach'}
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
            <span className="hidden sm:inline">{isRu ? 'Фото / Видео' : 'Photo / Video'}</span>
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
            <span className="hidden sm:inline">{isRu ? 'Чувство / Статус' : 'Feeling / Activity'}</span>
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
            <span className="hidden sm:inline">{isRu ? 'Дудл' : 'Doodle'}</span>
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
            <span className="hidden sm:inline">{isRu ? 'Ссылка' : 'Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleGenerateAiPost('meme')}
            disabled={isGeneratingAi}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold text-fuchsia-300 hover:text-white glass-pill bg-gradient-to-r from-fuchsia-600/20 to-purple-600/20 hover:from-fuchsia-600/35 hover:to-purple-600/35 border border-fuchsia-500/30 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            title={isRu ? 'Сгенерировать пост с Аха-ИИ' : 'Generate post with Aha AI'}
          >
            <Sparkles size={16} className={`text-fuchsia-400 ${isGeneratingAi ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isGeneratingAi ? (isRu ? 'Генерация...' : 'Generating...') : (isRu ? 'Аха-ИИ Пост' : 'Aha AI Post')}</span>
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
              {isRu ? 'Отмена' : 'Cancel'}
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
                  <span>{isRu ? 'Опубликовать' : 'Post'}</span>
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
                {isRu ? 'Как вы себя чувствуете?' : 'How are you feeling?'}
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
              {feelingsList.map((f) => (
                <button
                  key={f.emoji + f.labelRu}
                  type="button"
                  onClick={() => {
                    setSelectedFeeling(`${f.emoji} ${isRu ? f.labelRu : f.labelEn}`);
                    setShowFeelingPicker(false);
                  }}
                  className="flex items-center gap-3 p-2.5 rounded-2xl glass-panel hover:bg-[#ff4d4d]/15 hover:border-[#ff4d4d]/40 border border-white/10 text-left text-xs font-bold text-white transition-all cursor-pointer"
                >
                  <span className="text-xl">{f.emoji}</span>
                  <span>{isRu ? f.labelRu : f.labelEn}</span>
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
