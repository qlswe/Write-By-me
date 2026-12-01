import React, { useEffect, useCallback } from 'react';
import {
  Bold,
  Italic,
  Quote,
  List,
  ListOrdered,
  Code,
  Link,
  Table,
  Eye,
  Edit3,
  Columns,
  Minus,
  ImagePlus,
  Undo2,
  Redo2,
  Strikethrough,
} from 'lucide-react';
import { Language, translations } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';

interface MarkdownEditorToolbarProps {
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  content: string;
  onChange: (newContent: string) => void;
  viewMode: 'edit' | 'preview' | 'split';
  setViewMode: (mode: 'edit' | 'preview' | 'split') => void;
  lang?: Language;
  showMediaInsert?: boolean;
  onInsertMedia?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  compact?: boolean;
}

export const MarkdownEditorToolbar: React.FC<MarkdownEditorToolbarProps> = ({
  textareaRef,
  content,
  onChange,
  viewMode,
  setViewMode,
  lang = 'ru',
  showMediaInsert = false,
  onInsertMedia,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  compact = false,
}) => {
  const t = translations[lang] || translations.ru;

  const boldPlaceholder = pickLang(lang, {
    ru: 'жирный текст',
    en: 'bold text',
    by: 'тлусты тэкст',
    de: 'fetter Text',
    fr: 'texte en gras',
    zh: '粗体文本',
  });
  const italicPlaceholder = pickLang(lang, {
    ru: 'курсив',
    en: 'italic text',
    by: 'курсіў',
    de: 'kursiver Text',
    fr: 'texte en italique',
    zh: '斜体文本',
  });

  const insertSyntax = useCallback((before: string, after: string = '', defaultText: string = '') => {
    const textarea = textareaRef?.current;
    if (!textarea) {
      onChange(content + before + defaultText + after);
      return;
    }

    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? content.length;
    const selectedText = content.substring(start, end) || defaultText;
    const replacement = before + selectedText + after;
    const newContent = content.substring(0, start) + replacement + content.substring(end);

    onChange(newContent);

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + before.length,
        start + before.length + selectedText.length
      );
    });
  }, [textareaRef, content, onChange]);

  const insertLinePrefix = useCallback((prefix: string) => {
    const textarea = textareaRef?.current;
    if (!textarea) {
      onChange(content ? `${content}\n${prefix}` : prefix);
      return;
    }

    const start = textarea.selectionStart ?? content.length;
    const lineStart = content.lastIndexOf('\n', start - 1) + 1;
    const newContent = content.substring(0, lineStart) + prefix + content.substring(lineStart);
    onChange(newContent);

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  }, [textareaRef, content, onChange]);

  useEffect(() => {
    const textarea = textareaRef?.current;
    if (!textarea) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const isCmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;
      if (!isCmdOrCtrl) return;

      const key = e.key.toLowerCase();
      if (key === 'z') {
        if (e.shiftKey) {
          if (onRedo && canRedo) {
            e.preventDefault();
            onRedo();
          }
        } else if (onUndo && canUndo) {
          e.preventDefault();
          onUndo();
        }
      } else if (key === 'y') {
        if (onRedo && canRedo) {
          e.preventDefault();
          onRedo();
        }
      } else if (key === 'b') {
        e.preventDefault();
        insertSyntax('**', '**', boldPlaceholder);
      } else if (key === 'i') {
        e.preventDefault();
        insertSyntax('*', '*', italicPlaceholder);
      }
    };

    textarea.addEventListener('keydown', handleKeyDown);
    return () => textarea.removeEventListener('keydown', handleKeyDown);
  }, [textareaRef, onUndo, onRedo, canUndo, canRedo, insertSyntax, boldPlaceholder, italicPlaceholder]);

  const btnClass =
    'p-1.5 sm:p-2 rounded-xl text-white/75 hover:text-white hover:bg-white/12 transition-colors cursor-pointer shrink-0 flex items-center justify-center';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 p-2 glass-panel border border-white/15 rounded-2xl mb-2">
      <div className="flex flex-wrap items-center gap-0.5 sm:gap-1 min-w-0">
        {(onUndo || onRedo) && (
          <>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className={`${btnClass} disabled:opacity-30 disabled:pointer-events-none`}
              title={`${t.undoBtn || pickLang(lang, { ru: 'Отменить', en: 'Undo', by: 'Адмяніць', de: 'Rückgängig', fr: 'Annuler', zh: '撤销' })} (Ctrl+Z)`}
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className={`${btnClass} disabled:opacity-30 disabled:pointer-events-none`}
              title={`${t.redoBtn || pickLang(lang, { ru: 'Повторить', en: 'Redo', by: 'Паўтарыць', de: 'Wiederholen', fr: 'Rétablir', zh: '重做' })} (Ctrl+Y)`}
            >
              <Redo2 size={15} />
            </button>
            <div className="w-px h-5 bg-white/12 mx-1 shrink-0" />
          </>
        )}

        <button
          type="button"
          onClick={() => insertSyntax('**', '**', boldPlaceholder)}
          className={btnClass}
          title={pickLang(lang, {
            ru: 'Жирный (Ctrl+B)',
            en: 'Bold (Ctrl+B)',
            by: 'Тлусты (Ctrl+B)',
            de: 'Fett (Ctrl+B)',
            fr: 'Gras (Ctrl+B)',
            zh: '粗体 (Ctrl+B)',
          })}
        >
          <Bold size={15} />
        </button>

        <button
          type="button"
          onClick={() => insertSyntax('*', '*', italicPlaceholder)}
          className={btnClass}
          title={pickLang(lang, {
            ru: 'Курсив (Ctrl+I)',
            en: 'Italic (Ctrl+I)',
            by: 'Курсіў (Ctrl+I)',
            de: 'Kursiv (Ctrl+I)',
            fr: 'Italique (Ctrl+I)',
            zh: '斜体 (Ctrl+I)',
          })}
        >
          <Italic size={15} />
        </button>

        <button
          type="button"
          onClick={() => insertSyntax('~~', '~~', pickLang(lang, { ru: 'зачеркнутый', en: 'strikethrough', by: 'закрэслены', de: 'durchgestrichen', fr: 'barré', zh: '删除线文本' }))}
          className={btnClass}
          title={pickLang(lang, {
            ru: 'Зачёркнутый (~~текст~~)',
            en: 'Strikethrough (~~text~~)',
            by: 'Закрэслены (~~тэкст~~)',
            de: 'Durchgestrichen (~~Text~~)',
            fr: 'Barré (~~texte~~)',
            zh: '删除线 (~~文本~~)',
          })}
        >
          <Strikethrough size={15} />
        </button>

        <div className="w-px h-5 bg-white/12 mx-1 shrink-0" />

        <button
          type="button"
          onClick={() => insertLinePrefix('# ')}
          className={`${btnClass} font-black text-[11px] min-w-[28px]`}
          title={pickLang(lang, { ru: 'Заголовок H1 (# )', en: 'Heading 1 (# )', by: 'Загаловак H1 (# )', de: 'Überschrift H1 (# )', fr: 'Titre H1 (# )', zh: '一级标题 (# )' })}
        >
          H1
        </button>
        <button
          type="button"
          onClick={() => insertLinePrefix('## ')}
          className={`${btnClass} font-black text-[11px] min-w-[28px]`}
          title={pickLang(lang, { ru: 'Заголовок H2 (## )', en: 'Heading 2 (## )', by: 'Загаловак H2 (## )', de: 'Überschrift H2 (## )', fr: 'Titre H2 (## )', zh: '二级标题 (## )' })}
        >
          H2
        </button>
        {!compact && (
          <button
            type="button"
            onClick={() => insertLinePrefix('### ')}
            className={`${btnClass} font-black text-[11px] min-w-[28px]`}
            title={pickLang(lang, { ru: 'Заголовок H3 (### )', en: 'Heading 3 (### )', by: 'Загаловак H3 (### )', de: 'Überschrift H3 (### )', fr: 'Titre H3 (### )', zh: '三级标题 (### )' })}
          >
            H3
          </button>
        )}

        <div className="w-px h-5 bg-white/12 mx-1 shrink-0" />

        <button
          type="button"
          onClick={() => insertLinePrefix('> ')}
          className={btnClass}
          title={pickLang(lang, { ru: 'Цитата (> Цитата)', en: 'Blockquote (> Quote)', by: 'Цытата (> Цытата)', de: 'Zitat (> Zitat)', fr: 'Citation (> Texte)', zh: '引用 (> 引用)' })}
        >
          <Quote size={15} />
        </button>
        <button
          type="button"
          onClick={() => insertLinePrefix('- ')}
          className={btnClass}
          title={pickLang(lang, { ru: 'Список (- Элемент)', en: 'Bullet List (- Item)', by: 'Спіс (- Элемент)', de: 'Aufzählung (- Punkt)', fr: 'Liste à puces (- Élément)', zh: '无序列表 (- 项目)' })}
        >
          <List size={15} />
        </button>
        <button
          type="button"
          onClick={() => insertLinePrefix('1. ')}
          className={btnClass}
          title={pickLang(lang, { ru: 'Нумерованный список (1. Элемент)', en: 'Numbered List (1. Item)', by: 'Нумараваны спіс (1. Элемент)', de: 'Nummerierte Liste (1. Punkt)', fr: 'Liste numérotée (1. Élément)', zh: '有序列表 (1. 项目)' })}
        >
          <ListOrdered size={15} />
        </button>

        <div className="w-px h-5 bg-white/12 mx-1 shrink-0" />

        <button
          type="button"
          onClick={() => insertSyntax('`', '`', pickLang(lang, { ru: 'код', en: 'code', by: 'код', de: 'Code', fr: 'code', zh: '代码' }))}
          className={`${btnClass} font-mono text-[11px] font-bold`}
          title={pickLang(lang, { ru: 'Инлайн-код (`код`)', en: 'Inline Code (`code`)', by: 'Інлайн-код (`код`)', de: 'Inline-Code (`Code`)', fr: 'Code en ligne (`code`)', zh: '行内代码 (`代码`)' })}
        >
          {'</>'}
        </button>

        <button
          type="button"
          onClick={() => insertSyntax('```\n', '\n```', pickLang(lang, { ru: '// код', en: '// code', by: '// код', de: '// Code', fr: '// code', zh: '// 代码' }))}
          className={btnClass}
          title={pickLang(lang, { ru: 'Блок кода (``` код ```)', en: 'Code Block (``` code ```)', by: 'Блок кода (``` код ```)', de: 'Codeblock (``` Code ```)', fr: 'Bloc de code (``` code ```)', zh: '代码块 (``` 代码 ```)' })}
        >
          <Code size={15} />
        </button>

        <button
          type="button"
          onClick={() => insertSyntax('[', '](https://example.com)', pickLang(lang, { ru: 'Текст ссылки', en: 'Link Title', by: 'Тэкст спасылкі', de: 'Linktitel', fr: 'Texte du lien', zh: '链接标题' }))}
          className={btnClass}
          title={pickLang(lang, { ru: 'Ссылка ([текст](url))', en: 'Link ([text](url))', by: 'Спасылка ([тэкст](url))', de: 'Link ([Text](url))', fr: 'Lien ([texte](url))', zh: '链接 ([文本](url))' })}
        >
          <Link size={15} />
        </button>

        {!compact && (
          <button
            type="button"
            onClick={() => insertSyntax(
              `\n| ${pickLang(lang, { ru: 'Параметр', en: 'Feature', by: 'Параметр', de: 'Merkmal', fr: 'Paramètre', zh: '参数' })} | ${pickLang(lang, { ru: 'Значение', en: 'Value', by: 'Значэнне', de: 'Wert', fr: 'Valeur', zh: '值' })} |\n| --- | --- |\n| `,
              ' | ... |\n',
              pickLang(lang, { ru: 'Пример', en: 'Sample', by: 'Прыклад', de: 'Beispiel', fr: 'Exemple', zh: '示例' })
            )}
            className={btnClass}
            title={pickLang(lang, { ru: 'Таблица', en: 'Table', by: 'Табліца', de: 'Tabelle', fr: 'Tableau', zh: '表格' })}
          >
            <Table size={15} />
          </button>
        )}

        <button
          type="button"
          onClick={() => insertSyntax('\n---\n')}
          className={btnClass}
          title={pickLang(lang, { ru: 'Разделитель (---)', en: 'Horizontal Rule (---)', by: 'Падзяляльнік (---)', de: 'Trennlinie (---)', fr: 'Séparateur (---)', zh: '分割线 (---)' })}
        >
          <Minus size={15} />
        </button>

        {showMediaInsert && onInsertMedia && (
          <button
            type="button"
            onClick={onInsertMedia}
            className={btnClass}
            title={pickLang(lang, { ru: 'Вставить медиа в текст', en: 'Insert media into text', by: 'Уставіць медыя ў тэкст', de: 'Medien in Text einfügen', fr: 'Insérer un média', zh: '在文本中插入媒体' })}
          >
            <ImagePlus size={15} className="text-emerald-400" />
          </button>
        )}
      </div>

      {/* View Switcher (Edit / Split / Preview) */}
      <div className="flex items-center gap-1 bg-black/35 p-1 rounded-xl border border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => setViewMode('edit')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            viewMode === 'edit'
              ? 'bg-[#ff4d4d] text-white shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title={pickLang(lang, { ru: 'Редактировать разметку', en: 'Edit Markdown', by: 'Рэдагаваць разметку', de: 'Markdown bearbeiten', fr: 'Modifier le Markdown', zh: '编辑 Markdown' })}
        >
          <Edit3 size={13} />
          <span>{pickLang(lang, { ru: 'Редактор', en: 'Write', by: 'Рэдактар', de: 'Editor', fr: 'Éditer', zh: '编辑' })}</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('split')}
          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            viewMode === 'split'
              ? 'bg-[#ff4d4d] text-white shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title={pickLang(lang, { ru: 'Раздельный экран (Редактор + Просмотр)', en: 'Split View', by: 'Падзелены экран', de: 'Geteilte Ansicht', fr: 'Vue partagée', zh: '分屏视图' })}
        >
          <Columns size={13} />
          <span>{pickLang(lang, { ru: 'Сплит', en: 'Split', by: 'Спліт', de: 'Geteilt', fr: 'Divisé', zh: '分屏' })}</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('preview')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            viewMode === 'preview'
              ? 'bg-[#ff4d4d] text-white shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title={pickLang(lang, { ru: 'Предпросмотр Markdown', en: 'Preview', by: 'Перадпрагляд Markdown', de: 'Vorschau', fr: 'Aperçu', zh: '预览' })}
        >
          <Eye size={13} />
          <span>{pickLang(lang, { ru: 'Просмотр', en: 'Preview', by: 'Прагляд', de: 'Vorschau', fr: 'Aperçu', zh: '预览' })}</span>
        </button>
      </div>
    </div>
  );
};
