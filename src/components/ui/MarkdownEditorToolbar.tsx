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
  const isRu = lang === 'ru' || lang === 'by';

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
        insertSyntax('**', '**', isRu ? 'жирный текст' : 'bold text');
      } else if (key === 'i') {
        e.preventDefault();
        insertSyntax('*', '*', isRu ? 'курсив' : 'italic text');
      }
    };

    textarea.addEventListener('keydown', handleKeyDown);
    return () => textarea.removeEventListener('keydown', handleKeyDown);
  }, [textareaRef, onUndo, onRedo, canUndo, canRedo, insertSyntax, isRu]);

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
              title={`${t.undoBtn || (isRu ? 'Отменить' : 'Undo')} (Ctrl+Z)`}
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className={`${btnClass} disabled:opacity-30 disabled:pointer-events-none`}
              title={`${t.redoBtn || (isRu ? 'Повторить' : 'Redo')} (Ctrl+Y)`}
            >
              <Redo2 size={15} />
            </button>
            <div className="w-px h-5 bg-white/12 mx-1 shrink-0" />
          </>
        )}

        <button
          type="button"
          onClick={() => insertSyntax('**', '**', isRu ? 'жирный текст' : 'bold text')}
          className={btnClass}
          title={isRu ? 'Жирный (Ctrl+B)' : 'Bold (Ctrl+B)'}
        >
          <Bold size={15} />
        </button>

        <button
          type="button"
          onClick={() => insertSyntax('*', '*', isRu ? 'курсив' : 'italic text')}
          className={btnClass}
          title={isRu ? 'Курсив (Ctrl+I)' : 'Italic (Ctrl+I)'}
        >
          <Italic size={15} />
        </button>

        <button
          type="button"
          onClick={() => insertSyntax('~~', '~~', isRu ? 'зачеркнутый' : 'strikethrough')}
          className={btnClass}
          title={isRu ? 'Зачёркнутый (~~текст~~)' : 'Strikethrough (~~text~~)'}
        >
          <Strikethrough size={15} />
        </button>

        <div className="w-px h-5 bg-white/12 mx-1 shrink-0" />

        <button
          type="button"
          onClick={() => insertLinePrefix('# ')}
          className={`${btnClass} font-black text-[11px] min-w-[28px]`}
          title={isRu ? 'Заголовок H1 (# )' : 'Heading 1 (# )'}
        >
          H1
        </button>
        <button
          type="button"
          onClick={() => insertLinePrefix('## ')}
          className={`${btnClass} font-black text-[11px] min-w-[28px]`}
          title={isRu ? 'Заголовок H2 (## )' : 'Heading 2 (## )'}
        >
          H2
        </button>
        {!compact && (
          <button
            type="button"
            onClick={() => insertLinePrefix('### ')}
            className={`${btnClass} font-black text-[11px] min-w-[28px]`}
            title={isRu ? 'Заголовок H3 (### )' : 'Heading 3 (### )'}
          >
            H3
          </button>
        )}

        <div className="w-px h-5 bg-white/12 mx-1 shrink-0" />

        <button
          type="button"
          onClick={() => insertLinePrefix('> ')}
          className={btnClass}
          title={isRu ? 'Цитата (> Цитата)' : 'Blockquote (> Quote)'}
        >
          <Quote size={15} />
        </button>
        <button
          type="button"
          onClick={() => insertLinePrefix('- ')}
          className={btnClass}
          title={isRu ? 'Список (- Элемент)' : 'Bullet List (- Item)'}
        >
          <List size={15} />
        </button>
        <button
          type="button"
          onClick={() => insertLinePrefix('1. ')}
          className={btnClass}
          title={isRu ? 'Нумерованный список (1. Элемент)' : 'Numbered List (1. Item)'}
        >
          <ListOrdered size={15} />
        </button>

        <div className="w-px h-5 bg-white/12 mx-1 shrink-0" />

        <button
          type="button"
          onClick={() => insertSyntax('`', '`', isRu ? 'код' : 'code')}
          className={`${btnClass} font-mono text-[11px] font-bold`}
          title={isRu ? 'Инлайн-код (`код`)' : 'Inline Code (`code`)'}
        >
          {'</>'}
        </button>

        <button
          type="button"
          onClick={() => insertSyntax('```\n', '\n```', isRu ? '// код' : '// code')}
          className={btnClass}
          title={isRu ? 'Блок кода (``` код ```)' : 'Code Block (``` code ```)'}
        >
          <Code size={15} />
        </button>

        <button
          type="button"
          onClick={() => insertSyntax('[', '](https://example.com)', isRu ? 'Текст ссылки' : 'Link Title')}
          className={btnClass}
          title={isRu ? 'Ссылка ([текст](url))' : 'Link ([text](url))'}
        >
          <Link size={15} />
        </button>

        {!compact && (
          <button
            type="button"
            onClick={() => insertSyntax(
              '\n| ' + (isRu ? 'Параметр' : 'Feature') + ' | ' + (isRu ? 'Значение' : 'Value') + ' |\n| --- | --- |\n| ',
              ' | ... |\n',
              isRu ? 'Пример' : 'Sample'
            )}
            className={btnClass}
            title={isRu ? 'Таблица' : 'Table'}
          >
            <Table size={15} />
          </button>
        )}

        <button
          type="button"
          onClick={() => insertSyntax('\n---\n')}
          className={btnClass}
          title={isRu ? 'Разделитель (---)' : 'Horizontal Rule (---)'}
        >
          <Minus size={15} />
        </button>

        {showMediaInsert && onInsertMedia && (
          <button
            type="button"
            onClick={onInsertMedia}
            className={btnClass}
            title={isRu ? 'Вставить медиа в текст' : 'Insert media into text'}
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
          title={isRu ? 'Редактировать разметку' : 'Edit Markdown'}
        >
          <Edit3 size={13} />
          <span>{isRu ? 'Редактор' : 'Write'}</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('split')}
          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            viewMode === 'split'
              ? 'bg-[#ff4d4d] text-white shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title={isRu ? 'Раздельный экран (Редактор + Просмотр)' : 'Split View'}
        >
          <Columns size={13} />
          <span>{isRu ? 'Сплит' : 'Split'}</span>
        </button>

        <button
          type="button"
          onClick={() => setViewMode('preview')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            viewMode === 'preview'
              ? 'bg-[#ff4d4d] text-white shadow-sm'
              : 'text-white/60 hover:text-white'
          }`}
          title={isRu ? 'Предпросмотр Markdown' : 'Preview'}
        >
          <Eye size={13} />
          <span>{isRu ? 'Просмотр' : 'Preview'}</span>
        </button>
      </div>
    </div>
  );
};
