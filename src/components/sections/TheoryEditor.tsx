import React, { useState, useRef, useCallback, useMemo } from 'react';
import { motion } from 'motion/react';
import { X, Save, Video, Camera, Link as LinkIcon, Plus, Trash2, Sparkles, HelpCircle, Clock, BookOpen } from 'lucide-react';
import { doc, setDoc, addDoc, collection } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../hooks/useAuth';
import { handleFirestoreError, OperationType } from '../../utils/errorHandlers';
import { translations, Language } from '../../data/translations';
import { vercelFallback } from '../../utils/vercelFallback';
import { generatePrefixedId } from '../../utils/idGenerator';
import { MediaViewer, isVideoMedia, getYouTubeEmbedUrl } from '../ui/MediaViewer';
import { uploadMediaFile, sanitizePayloadForFirestore } from '../../utils/mediaUploader';
import { CustomSelect } from '../ui/CustomSelect';
import { MarkdownEditorToolbar } from '../ui/MarkdownEditorToolbar';
import { MarkdownRenderer } from '../ui/MarkdownRenderer';
import { calculateReadingStats } from '../../utils/time';
import { pickLang, getIntlLocale } from '../../utils/i18nHelpers';

interface TheoryEditorProps {
  theory?: any;
  onClose: () => void;
  lang: Language;
}

const LANGUAGES = ['ru', 'en', 'by', 'de', 'fr', 'zh'];

export const TheoryEditor: React.FC<TheoryEditorProps> = ({ theory, onClose, lang }) => {
  const { user } = useAuth();
  const t = translations[lang];
  const [currentLang, setCurrentLang] = useState(lang);
  const [category, setCategory] = useState(theory?.category || 'lore');
  const [mediaUrl, setMediaUrl] = useState<string>(theory?.mediaUrl || '');
  const [mediaUrlInput, setMediaUrlInput] = useState<string>('');
  const [showUrlInput, setShowUrlInput] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'edit' | 'preview' | 'split'>('edit');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = useState<Record<string, string>>(
    typeof theory?.title === 'object' ? theory.title : LANGUAGES.reduce((acc, l) => ({ ...acc, [l]: theory?.title || '' }), {})
  );
  const [summary, setSummary] = useState<Record<string, string>>(
    typeof theory?.summary === 'object' ? theory.summary : LANGUAGES.reduce((acc, l) => ({ ...acc, [l]: theory?.summary || '' }), {})
  );
  const [content, setContent] = useState<Record<string, string>>(
    typeof theory?.content === 'object' ? theory.content : LANGUAGES.reduce((acc, l) => ({ ...acc, [l]: theory?.content || '' }), {})
  );

  const [historyPast, setHistoryPast] = useState<Record<string, string[]>>({});
  const [historyFuture, setHistoryFuture] = useState<Record<string, string[]>>({});

  const handleContentChange = useCallback((newText: string, recordHistory: boolean = true) => {
    const prevText = content[currentLang] || '';
    if (newText === prevText) return;

    if (recordHistory) {
      setHistoryPast(prev => ({
        ...prev,
        [currentLang]: [...(prev[currentLang] || []), prevText].slice(-50)
      }));
      setHistoryFuture(prev => ({
        ...prev,
        [currentLang]: []
      }));
    }

    setContent(prev => ({
      ...prev,
      [currentLang]: newText
    }));
  }, [content, currentLang]);

  const handleUndo = useCallback(() => {
    const past = historyPast[currentLang] || [];
    if (past.length === 0) return;

    const previous = past[past.length - 1];
    const newPast = past.slice(0, past.length - 1);
    const current = content[currentLang] || '';

    setHistoryPast(prev => ({ ...prev, [currentLang]: newPast }));
    setHistoryFuture(prev => ({ ...prev, [currentLang]: [current, ...(prev[currentLang] || [])] }));
    setContent(prev => ({ ...prev, [currentLang]: previous }));
  }, [historyPast, content, currentLang]);

  const handleRedo = useCallback(() => {
    const future = historyFuture[currentLang] || [];
    if (future.length === 0) return;

    const next = future[0];
    const newFuture = future.slice(1);
    const current = content[currentLang] || '';

    setHistoryPast(prev => ({ ...prev, [currentLang]: [...(prev[currentLang] || []), current] }));
    setHistoryFuture(prev => ({ ...prev, [currentLang]: newFuture }));
    setContent(prev => ({ ...prev, [currentLang]: next }));
  }, [historyFuture, content, currentLang]);

  const canUndo = (historyPast[currentLang] || []).length > 0;
  const canRedo = (historyFuture[currentLang] || []).length > 0;

  const readingStats = useMemo(() => {
    return calculateReadingStats(content[currentLang], summary[currentLang], currentLang);
  }, [content, summary, currentLang]);

  const [isSaving, setIsSaving] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: pickLang(lang, {
          ru: 'Размер файла превышает 50 МБ',
          en: 'File size exceeds 50MB',
          by: 'Памер файла перавышае 50 МБ',
          de: 'Dateigröße überschreitet 50 MB',
          fr: 'La taille du fichier dépasse 50 Mo',
          zh: '文件大小超过 50MB',
        }),
      }));
      return;
    }
    setIsUploading(true);
    try {
      const uploadedUrl = await uploadMediaFile(file);
      setMediaUrl(uploadedUrl);
    } catch (err: any) {
      console.error(err);
      window.dispatchEvent(new CustomEvent('aha_toast', {
        detail: err.message || pickLang(lang, {
          ru: 'Ошибка загрузки файла',
          en: 'Error uploading file',
          by: 'Памылка загрузкі файла',
          de: 'Fehler beim Hochladen der Datei',
          fr: 'Erreur lors du téléversement du fichier',
          zh: '文件上传失败',
        }),
      }));
    } finally {
      setIsUploading(false);
    }
  };

  const handleApplyUrl = () => {
    if (!mediaUrlInput.trim()) return;
    setMediaUrl(mediaUrlInput.trim());
    setMediaUrlInput('');
    setShowUrlInput(false);
  };

  const handleInsertMediaTagToContent = () => {
    if (!mediaUrl) return;
    const yt = getYouTubeEmbedUrl(mediaUrl);
    let tag = '';
    if (yt) {
      tag = `\n<div className="my-4 aspect-video"><iframe src="${yt}" className="w-full h-full rounded-2xl" allowFullScreen></iframe></div>\n`;
    } else if (isVideoMedia(mediaUrl)) {
      tag = `\n<video src="${mediaUrl}" controls className="w-full max-h-[500px] rounded-2xl my-4 bg-black"></video>\n`;
    } else {
      tag = `\n<img src="${mediaUrl}" alt="Theory Media" width="1200" height="675" className="w-full max-h-[500px] object-cover rounded-2xl my-4" />\n`;
    }

    setContent(prev => ({
      ...prev,
      [currentLang]: (prev[currentLang] || '') + tag
    }));
  };

  const handleSave = async () => {
    if (!title[currentLang] || !summary[currentLang] || !content[currentLang]) {
      window.dispatchEvent(new CustomEvent('aha_toast', { detail: `${t.fillAllFields}${currentLang}` }));
      return;
    }

    setIsSaving(true);
    try {
      const nextVersion = (theory?.version || theory?._v || 0) + 1;
      const nowIso = new Date().toISOString();
      const rawTheoryData = {
        category,
        title,
        summary,
        content,
        mediaUrl,
        authorUid: user?.uid,
        version: nextVersion,
        _v: nextVersion,
        updatedAt: nowIso
      };

      const theoryData = await sanitizePayloadForFirestore(rawTheoryData);

      let createdDocId = '';
      if (theory?.id) {
        await setDoc(doc(db, 'theories', theory.id), {
          ...theoryData,
          createdAt: theory.createdAt || nowIso
        });
      } else {
        const newDoc = await addDoc(collection(db, 'theories'), {
          ...theoryData,
          createdAt: nowIso
        });
        createdDocId = newDoc.id;
      }

      const finalId = theory?.id || createdDocId;

      if (vercelFallback.isAvailable()) {
        try {
          const uid = finalId || generatePrefixedId('th') + '_' + user?.uid;
          const payload = {
            ...theoryData,
            id: uid,
            createdAt: theory?.createdAt || nowIso
          };
          await vercelFallback.lpush('theories', JSON.stringify(payload));
        } catch (e) {}
      }

      // Dispatch real-time cache busting event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('aha_content_updated', {
          detail: {
            id: finalId,
            type: 'theory',
            version: nextVersion,
            updatedAt: nowIso
          }
        }));
      }

      onClose();
    } catch (error) {
      handleFirestoreError(error, theory?.id ? OperationType.UPDATE : OperationType.CREATE, 'theories');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-[#15101e] rounded-[1.5rem] sm:rounded-[3rem] w-full max-w-4xl max-h-[95vh] sm:max-h-[90vh] overflow-hidden border border-[#3d2b4f]/30 shadow-[0_0_100px_rgba(0,0,0,0.5)] flex flex-col"
      >
        {/* Header */}
        <div className="bg-[#251c35]/50 p-4 sm:p-8 border-b border-[#3d2b4f]/30 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
          <div className="flex items-center justify-between w-full sm:w-auto gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#ff4d4d]/10 flex items-center justify-center border border-[#ff4d4d]/20">
                <Save className="text-[#ff4d4d] w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div>
                <h2 className="text-xl sm:text-3xl font-black text-white uppercase tracking-tighter italic leading-none">
                  {theory ? t.editTheory : t.createTheory}
                </h2>
                <p className="text-[8px] sm:text-xs text-white/40 font-bold uppercase tracking-widest mt-1">{t.archiveProtocol}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="sm:hidden w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-all active:scale-90 shrink-0"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 w-full sm:w-auto">
            <div className="flex bg-[#1A1528] rounded-lg sm:rounded-xl p-0.5 sm:p-1 border border-[#3d2b4f]/30 overflow-x-auto no-scrollbar flex-1 sm:flex-none">
              {LANGUAGES.map(l => (
                <button
                  key={l}
                  onClick={() => setCurrentLang(l as Language)}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[8px] sm:text-[10px] font-black uppercase tracking-widest transition-all shrink-0 flex-1 sm:flex-none ${
                    currentLang === l ? 'bg-[#ff4d4d] text-white' : 'text-white/50 hover:text-white'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            <button
              onClick={onClose}
              className="hidden sm:flex w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 items-center justify-center text-white/60 hover:text-white transition-all active:scale-90 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-8 space-y-6 sm:space-y-8 overflow-y-auto custom-scrollbar flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-widest ml-4">{t.categoryLabel}</label>
              <CustomSelect
                value={category}
                onChange={setCategory}
                options={[
                  { value: 'lore', label: t.filterLore },
                  { value: 'characters', label: t.filterCharacters },
                  { value: 'gameplay', label: t.filterGameplay },
                  { value: 'aha', label: 'AHA Protocol' },
                  { value: 'tech', label: pickLang(lang, { ru: 'Технологии', en: 'Technology', by: 'Тэхналогіі', de: 'Technologie', fr: 'Technologie', zh: '技术' }) },
                  { value: 'archive', label: pickLang(lang, { ru: 'Архив', en: 'Archive', by: 'Архіў', de: 'Archiv', fr: 'Archives', zh: '档案' }) }
                ]}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-widest ml-4">
                {t.titleLabel} <span className="text-[#ff4d4d]">[{currentLang.toUpperCase()}]</span>
              </label>
              <input
                type="text"
                value={title[currentLang] || ''}
                onChange={(e) => setTitle(prev => ({ ...prev, [currentLang]: e.target.value }))}
                className="w-full bg-[#1A1528]/50 border border-[#3d2b4f]/30 rounded-2xl px-6 py-4 text-white font-bold focus:outline-none focus:border-[#ff4d4d] transition-all placeholder:text-white/40"
                placeholder={t.placeholderTitle}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-white/40 uppercase tracking-widest ml-4">
              {t.summaryLabel} <span className="text-[#ff4d4d]">[{currentLang.toUpperCase()}]</span>
            </label>
            <textarea
              value={summary[currentLang] || ''}
              onChange={(e) => setSummary(prev => ({ ...prev, [currentLang]: e.target.value }))}
              className="w-full bg-[#1A1528]/50 border border-[#3d2b4f]/30 rounded-3xl px-6 py-4 text-white font-medium focus:outline-none focus:border-[#ff4d4d] transition-all min-h-[100px] resize-none placeholder:text-white/40"
              placeholder={t.placeholderSummary}
            />
          </div>

          {/* Media Attachment Section (Photo, Video with Kuru Video Player, or YouTube) */}
          <div className="bg-[#1A1528]/80 border border-[#3d2b4f]/40 rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Video className="text-[#ff4d4d]" size={16} />
                {pickLang(lang, {
                  ru: 'Медиа-файлы (Видео / Плеер Kuru / Фото)',
                  en: 'Media Attachment (Video / Kuru Player / Photo)',
                  by: 'Медыя-файлы (Відэа / Плэер Kuru / Фота)',
                  de: 'Medienanhang (Video / Kuru-Player / Foto)',
                  fr: 'Médias joints (Vidéo / Lecteur Kuru / Photo)',
                  zh: '媒体附件（视频 / Kuru 播放器 / 图片）',
                })}
              </span>

              <div className="flex flex-wrap gap-2">
                <input
                  type="file"
                  id="theory-media-file"
                  className="hidden"
                  accept="image/*,video/*"
                  onChange={handleFileUpload}
                  disabled={isUploading}
                />
                <label
                  htmlFor="theory-media-file"
                  className={`bg-[#251c35] border border-[#3d2b4f]/60 hover:border-[#ff4d4d]/50 text-white hover:text-[#ff4d4d] px-4 py-2 rounded-xl text-xs font-black cursor-pointer flex items-center gap-2 transition-all ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <Camera size={14} />
                  {pickLang(lang, {
                    ru: 'Загрузить видео/фото',
                    en: 'Upload Video/Photo',
                    by: 'Загрузіць відэа/фота',
                    de: 'Video/Foto hochladen',
                    fr: 'Importer vidéo/photo',
                    zh: '上传视频/图片',
                  })}
                </label>

                <button
                  type="button"
                  onClick={() => setShowUrlInput(!showUrlInput)}
                  className="bg-[#251c35] border border-[#3d2b4f]/60 hover:border-[#ff4d4d]/50 text-white hover:text-[#ff4d4d] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer"
                >
                  <LinkIcon size={14} />
                  {pickLang(lang, {
                    ru: 'Ссылка (YouTube/MP4)',
                    en: 'Video/Photo URL',
                    by: 'Спасылка (YouTube/MP4)',
                    de: 'Video/Foto-URL',
                    fr: 'Lien vidéo/photo',
                    zh: '视频/图片链接',
                  })}
                </button>

                {mediaUrl && (
                  <button
                    type="button"
                    onClick={handleInsertMediaTagToContent}
                    className="bg-[#ff4d4d]/20 border border-[#ff4d4d]/40 text-[#ff4d4d] hover:bg-[#ff4d4d] hover:text-white px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <Plus size={14} />
                    {pickLang(lang, {
                      ru: 'Вставить плеер в текст',
                      en: 'Embed Player into Text',
                      by: 'Уставіць плэер у тэкст',
                      de: 'Player in Text einfügen',
                      fr: 'Intégrer au texte',
                      zh: '插入正文',
                    })}
                  </button>
                )}
              </div>
            </div>

            {showUrlInput && (
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={mediaUrlInput}
                  onChange={(e) => setMediaUrlInput(e.target.value)}
                  placeholder={pickLang(lang, {
                    ru: 'Вставьте ссылку на YouTube, видео MP4 или Фото',
                    en: 'Paste YouTube, MP4 video or Photo URL',
                    by: 'Устаўце спасылку на YouTube, відэа MP4 або фота',
                    de: 'YouTube-, MP4-Video- oder Foto-URL einfügen',
                    fr: 'Collez une URL YouTube, MP4 ou photo',
                    zh: '粘贴 YouTube、MP4 视频或图片链接',
                  })}
                  className="flex-1 min-w-[200px] bg-[#0d0b14] border border-[#3d2b4f]/60 rounded-xl px-4 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#ff4d4d]"
                />
                <button
                  type="button"
                  onClick={handleApplyUrl}
                  className="bg-[#ff4d4d] text-white font-black text-xs px-4 py-2 rounded-xl hover:bg-white hover:text-[#15101e] transition-all cursor-pointer"
                >
                  {pickLang(lang, { ru: 'ОК', en: 'OK', by: 'ОК', de: 'OK', fr: 'OK', zh: '确定' })}
                </button>
              </div>
            )}

            {mediaUrl && (
              <div className="relative group max-w-xl mx-auto">
                <MediaViewer url={mediaUrl} maxHeight="max-h-[300px]" />
                <button
                  type="button"
                  onClick={() => setMediaUrl('')}
                  className="absolute top-3 right-3 bg-red-600 text-white rounded-full p-2 shadow-xl hover:bg-red-700 transition-all z-10 cursor-pointer"
                  title={pickLang(lang, { ru: 'Удалить медиа', en: 'Remove media', by: 'Выдаліць медыя', de: 'Medien entfernen', fr: 'Supprimer le média', zh: '移除媒体' })}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 ml-4">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-widest">
                {t.contentLabel} <span className="text-[#ff4d4d]">[{currentLang.toUpperCase()}]</span>
              </label>
              <span className="text-[10px] text-white/40 font-mono">
                {pickLang(lang, {
                  ru: 'Поддерживается Markdown и HTML',
                  en: 'Markdown & HTML supported',
                  by: 'Падтрымліваецца Markdown і HTML',
                  de: 'Markdown & HTML unterstützt',
                  fr: 'Markdown et HTML pris en charge',
                  zh: '支持 Markdown 与 HTML',
                })}
              </span>
            </div>

            {/* Markdown Toolbar */}
            <MarkdownEditorToolbar
              textareaRef={textareaRef}
              content={content[currentLang] || ''}
              onChange={handleContentChange}
              viewMode={viewMode}
              setViewMode={setViewMode}
              lang={lang}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={canUndo}
              canRedo={canRedo}
            />

            {/* Content Editor / Preview / Split */}
            <div className="relative">
              {viewMode === 'edit' && (
                <textarea
                  ref={textareaRef}
                  value={content[currentLang] || ''}
                  onChange={(e) => handleContentChange(e.target.value)}
                  className="w-full bg-[#1A1528]/50 border border-[#3d2b4f]/30 rounded-3xl px-6 py-6 text-white font-mono text-sm leading-relaxed focus:outline-none focus:border-[#ff4d4d] transition-all min-h-[350px] placeholder:text-white/40 custom-scrollbar"
                  placeholder={t.placeholderContent || pickLang(lang, {
                    ru: '# Заголовок теории\n\n**Описание** и обоснование.\n\n- Пункт 1\n- Пункт 2',
                    en: '# Theory Title\n\n**Summary** and analysis.\n\n- Point 1\n- Point 2',
                    by: '# Загаловак тэорыі\n\n**Апісанне** і абгрунтаванне.\n\n- Пункт 1\n- Пункт 2',
                    de: '# Theorietitel\n\n**Zusammenfassung** und Begründung.\n\n- Punkt 1\n- Punkt 2',
                    fr: '# Titre de la théorie\n\n**Résumé** et analyse.\n\n- Point 1\n- Point 2',
                    zh: '# 理论标题\n\n**摘要**与推演。\n\n- 要点 1\n- 要点 2',
                  })}
                />
              )}

              {viewMode === 'preview' && (
                <div className="w-full bg-[#120c1b] border border-[#3d2b4f]/50 rounded-3xl p-6 min-h-[350px] max-h-[500px] overflow-y-auto custom-scrollbar">
                  {content[currentLang] ? (
                    <MarkdownRenderer content={content[currentLang]} />
                  ) : (
                    <p className="text-white/30 text-center py-16 italic text-sm">
                      {pickLang(lang, {
                        ru: 'Здесь появится оформленный текст...',
                        en: 'Formatted preview will appear here...',
                        by: 'Тут з’явіцца аформлены тэкст...',
                        de: 'Die formatierte Vorschau erscheint hier...',
                        fr: 'L’aperçu formaté apparaîtra ici...',
                        zh: '排版预览将在此显示...',
                      })}
                    </p>
                  )}
                </div>
              )}

              {viewMode === 'split' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <textarea
                    ref={textareaRef}
                    value={content[currentLang] || ''}
                    onChange={(e) => handleContentChange(e.target.value)}
                    className="w-full bg-[#1A1528]/50 border border-[#3d2b4f]/30 rounded-3xl px-5 py-5 text-white font-mono text-xs sm:text-sm leading-relaxed focus:outline-none focus:border-[#ff4d4d] transition-all min-h-[350px] placeholder:text-white/40 custom-scrollbar"
                    placeholder={t.placeholderContent}
                  />
                  <div className="w-full bg-[#120c1b] border border-[#3d2b4f]/50 rounded-3xl p-5 min-h-[350px] max-h-[500px] overflow-y-auto custom-scrollbar">
                    {content[currentLang] ? (
                      <MarkdownRenderer content={content[currentLang]} />
                    ) : (
                      <p className="text-white/30 text-center py-16 italic text-xs">
                        {pickLang(lang, {
                          ru: 'Здесь появится оформленный текст...',
                          en: 'Formatted preview will appear here...',
                          by: 'Тут з’явіцца аформлены тэкст...',
                          de: 'Die formatierte Vorschau erscheint hier...',
                          fr: 'L’aperçu formaté apparaîtra ici...',
                          zh: '排版预览将在此显示...',
                        })}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-8 bg-[#251c35]/50 border-t border-[#3d2b4f]/30 flex flex-col sm:flex-row justify-between items-center gap-4 sm:gap-6 shrink-0">
          <div
            className="flex flex-wrap items-center gap-3 text-xs bg-[#15101e]/60 px-4 py-2 rounded-2xl border border-white/10"
            title={readingStats.tooltip}
          >
            <div className="flex items-center gap-1.5 font-bold text-[#ff4d4d]">
              <Clock size={14} />
              <span>{readingStats.timeLabel}</span>
            </div>
            <span className="text-white/20">•</span>
            <div className="flex items-center gap-1.5 text-white/70 font-medium">
              <BookOpen size={14} className="text-purple-400" />
              <span>{readingStats.wordCount.toLocaleString(getIntlLocale(lang))} {readingStats.wordsLabel}</span>
            </div>
            <span className="text-white/20 hidden md:inline">•</span>
            <span className="text-[11px] text-white/40 font-mono hidden md:inline">
              {readingStats.charCount.toLocaleString(getIntlLocale(lang))} {pickLang(lang, { ru: 'симв.', en: 'chars', by: 'сімв.', de: 'Zeichen', fr: 'car.', zh: '字符' })}
            </span>
          </div>

          <div className="flex items-center gap-4 sm:gap-6 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              className="w-full sm:w-auto text-[10px] sm:text-xs font-black text-white/60 hover:text-white uppercase tracking-[0.2em] transition-colors py-2"
            >
              {t.cancel}
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="w-full sm:w-auto flex items-center justify-center gap-2 sm:gap-3 bg-[#ff4d4d] text-white px-6 sm:px-10 py-3 sm:py-4 rounded-xl sm:rounded-2xl font-black uppercase tracking-widest text-[10px] sm:text-xs hover:bg-white hover:text-[#15101e] hover:scale-105 active:scale-95 transition-all disabled:opacity-50 shadow-[0_0_30px_rgba(255,77,77,0.3)] cursor-pointer"
            >
              {isSaving ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Save size={20} />
              )}
              {isSaving ? t.saving : t.saveBtn}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
