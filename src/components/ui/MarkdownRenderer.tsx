import React, { useState, useEffect, useRef, useMemo, createContext, useContext, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { Copy, Check, ExternalLink, X, Maximize2, Hash, SlidersHorizontal, ChevronLeft, ChevronRight, WrapText } from 'lucide-react';
import { ALLOWED_IFRAME_HOSTS, isSafeUrl, sanitizeMarkdownText } from '../../utils/sanitizer';
import { KuruVideoPlayer } from './KuruVideoPlayer';
import { LazyImage } from './LazyImage';

interface MarkdownRendererProps {
  content: string;
  className?: string;
  allowHtml?: boolean;
}

const PreContext = createContext<boolean>(false);

const MARKDOWN_SANITIZE_SCHEMA = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames || []),
    'video',
    'source',
    'iframe',
    'mark',
    's',
  ],
  attributes: {
    ...defaultSchema.attributes,
    '*': ['className', 'class', 'title'],
    a: ['href', 'target', 'rel', 'title'],
    img: ['src', 'alt', 'width', 'height', 'loading', 'decoding', 'title'],
    video: ['src', 'controls', 'autoplay', 'loop', 'muted', 'poster', 'width', 'height'],
    source: ['src', 'type'],
    iframe: ['src', 'width', 'height', 'frameBorder', 'frameborder', 'allow', 'allowFullScreen', 'allowfullscreen', 'sandbox', 'title'],
    code: ['className'],
    pre: ['className'],
  },
  protocols: {
    ...defaultSchema.protocols,
    src: ['http', 'https', 'data'],
    href: ['http', 'https', 'mailto', 'tel'],
  },
};

export const extractPlainText = (raw: string): string => {
  if (!raw) return '';
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s+/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const CodeBlockWrapper: React.FC<{
  children?: React.ReactNode;
  [key: string]: any;
}> = ({ children }) => {
  const [copied, setCopied] = useState(false);
  const [canScroll, setCanScroll] = useState(false);
  const [scrollPercent, setScrollPercent] = useState(0);
  const [isWordWrap, setIsWordWrap] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);

  let language = '';
  let textContent = '';

  const extractCodeInfo = (node: any) => {
    if (!node) return;
    if (React.isValidElement(node)) {
      const p = node.props as any;
      if (p?.className) {
        const match = /language-(\w+)/.exec(p.className);
        if (match) language = match[1];
      }
      if (p?.children) {
        extractCodeInfo(p.children);
      }
    } else if (Array.isArray(node)) {
      node.forEach(extractCodeInfo);
    } else if (typeof node === 'string') {
      textContent += node;
    } else if (typeof node === 'number') {
      textContent += String(node);
    }
  };

  extractCodeInfo(children);

  const cleanText = textContent.replace(/\n$/, '');

  const checkScrollability = useCallback(() => {
    const el = preRef.current;
    if (!el) return;
    const scrollable = el.scrollWidth > el.clientWidth + 4;
    setCanScroll(scrollable);
    if (scrollable) {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 0) {
        setScrollPercent(Math.min(100, Math.max(0, (el.scrollLeft / maxScroll) * 100)));
      }
    } else {
      setScrollPercent(0);
    }
  }, []);

  useEffect(() => {
    checkScrollability();
    const el = preRef.current;
    if (!el) return;

    const ro = new ResizeObserver(() => {
      checkScrollability();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [children, isWordWrap, checkScrollability]);

  const handlePreScroll = () => {
    const el = preRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll > 0) {
      setScrollPercent(Math.min(100, Math.max(0, (el.scrollLeft / maxScroll) * 100)));
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setScrollPercent(val);
    const el = preRef.current;
    if (el) {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 0) {
        el.scrollLeft = (val / 100) * maxScroll;
      }
    }
  };

  const handleScrollStep = (dir: 'left' | 'right') => {
    const el = preRef.current;
    if (!el) return;
    const step = Math.max(120, Math.round(el.clientWidth * 0.45));
    el.scrollBy({ left: dir === 'left' ? -step : step, behavior: 'smooth' });
  };

  const handleCopy = () => {
    if (cleanText) {
      navigator.clipboard.writeText(cleanText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="relative my-4 rounded-2xl overflow-hidden bg-black/50 border border-white/12 shadow-xl group not-prose">
      <div className="flex items-center justify-between px-3 sm:px-4 py-2 bg-white/[0.04] border-b border-white/10 select-none">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
          <div className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
          {language && (
            <span className="ml-2 text-[10px] font-mono font-bold uppercase tracking-wider text-white/60">
              {language}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsWordWrap(prev => !prev)}
            className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
              isWordWrap
                ? 'bg-[#ff4d4d]/20 text-[#ff6b6b] border-[#ff4d4d]/40'
                : 'bg-white/6 hover:bg-white/12 text-white/70 border-white/10'
            }`}
            title={isWordWrap ? 'Выключить перенос строк' : 'Включить перенос строк'}
          >
            <WrapText size={12} className="shrink-0" />
            <span className="hidden sm:inline">{isWordWrap ? 'Wrap on' : 'Wrap'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-white/8 hover:bg-[#ff4d4d] text-white/80 hover:text-white border border-white/10 transition-colors cursor-pointer"
            title="Скопировать код"
          >
            {copied ? (
              <>
                <Check size={12} className="text-emerald-400 group-hover:text-white" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy size={12} />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <PreContext.Provider value={true}>
        <pre
          ref={preRef}
          onScroll={handlePreScroll}
          className={`p-4 sm:p-5 text-xs sm:text-sm font-mono leading-relaxed text-cyan-200 custom-scrollbar-code m-0 bg-transparent border-0 select-text ${
            isWordWrap ? 'whitespace-pre-wrap break-words overflow-x-hidden' : 'overflow-x-auto whitespace-pre'
          }`}
        >
          {children}
        </pre>
      </PreContext.Provider>

      {canScroll && !isWordWrap && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/[0.03] border-t border-white/10 select-none text-[11px]">
          <button
            type="button"
            onClick={() => handleScrollStep('left')}
            className="p-1.5 rounded-lg bg-white/8 hover:bg-[#ff4d4d] text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
            title="Прокрутить код влево"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="flex-1 flex items-center gap-2 min-w-0">
            <SlidersHorizontal size={13} className="text-[#ff4d4d] shrink-0" />
            <div className="relative flex-1 flex items-center">
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={Math.round(scrollPercent)}
                onChange={handleSliderChange}
                className="w-full h-2 bg-white/10 rounded-full appearance-none cursor-ew-resize accent-[#ff4d4d] border border-white/15 focus:outline-none"
                title="Ползунок прокрутки кода"
              />
            </div>
            <span className="text-[10px] font-mono text-white/60 shrink-0 font-bold w-9 text-right tabular-nums">
              {Math.round(scrollPercent)}%
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleScrollStep('right')}
            className="p-1.5 rounded-lg bg-white/8 hover:bg-[#ff4d4d] text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
            title="Прокрутить код вправо"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className = '',
  allowHtml = true,
}) => {
  const [fullscreenImg, setFullscreenImg] = useState<string | null>(null);

  const sanitizedContent = useMemo(() => {
    if (!content) return '';
    return sanitizeMarkdownText(content, 40000);
  }, [content]);

  const generateHeadingId = (text: string) => {
    return 'heading-' + text.toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '-').replace(/^-|-$/g, '');
  };

  const rehypePlugins = useMemo<any[]>(() => {
    return allowHtml
      ? [rehypeRaw, [rehypeSanitize, MARKDOWN_SANITIZE_SCHEMA]]
      : [[rehypeSanitize, MARKDOWN_SANITIZE_SCHEMA]];
  }, [allowHtml]);

  return (
    <>
      <div className={`markdown-content max-w-none space-y-2.5 ${className}`}>
        <Markdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={rehypePlugins}
          components={{
            h1: ({ node, children, ...props }) => {
              const text = String(children);
              const id = generateHeadingId(text);
              return (
                <h1
                  id={id}
                  className="text-xl sm:text-3xl font-black text-white tracking-tight mt-5 mb-2.5 flex items-center gap-2 group scroll-mt-24 border-b border-white/12 pb-2"
                  {...props}
                >
                  <span>{children}</span>
                  <a href={`#${id}`} className="opacity-0 group-hover:opacity-100 text-[#ff4d4d] transition-opacity">
                    <Hash size={17} />
                  </a>
                </h1>
              );
            },
            h2: ({ node, children, ...props }) => {
              const text = String(children);
              const id = generateHeadingId(text);
              return (
                <h2
                  id={id}
                  className="text-lg sm:text-2xl font-black text-white tracking-tight mt-4 mb-2 flex items-center gap-2 group scroll-mt-24"
                  {...props}
                >
                  <span>{children}</span>
                  <a href={`#${id}`} className="opacity-0 group-hover:opacity-100 text-[#ff4d4d] transition-opacity">
                    <Hash size={15} />
                  </a>
                </h2>
              );
            },
            h3: ({ node, children, ...props }) => {
              const text = String(children);
              const id = generateHeadingId(text);
              return (
                <h3
                  id={id}
                  className="text-base sm:text-lg font-bold text-white/95 tracking-tight mt-3.5 mb-1.5 flex items-center gap-2 group scroll-mt-24"
                  {...props}
                >
                  <span>{children}</span>
                  <a href={`#${id}`} className="opacity-0 group-hover:opacity-100 text-[#ff4d4d] transition-opacity">
                    <Hash size={14} />
                  </a>
                </h3>
              );
            },
            h4: ({ node, children, ...props }) => (
              <h4 className="text-base font-bold text-white/85 mt-3 mb-1.5" {...props}>
                {children}
              </h4>
            ),
            h5: ({ node, children, ...props }) => (
              <h5 className="text-sm font-semibold text-white/75 mt-2.5 mb-1" {...props}>
                {children}
              </h5>
            ),
            h6: ({ node, children, ...props }) => (
              <h6 className="text-xs font-semibold uppercase tracking-widest text-white/55 mt-2.5 mb-1" {...props}>
                {children}
              </h6>
            ),

            p: ({ node, children, ...props }) => (
              <p className="text-white/85 font-normal text-sm sm:text-base leading-relaxed my-2 first:mt-0 last:mb-0" {...props}>
                {children}
              </p>
            ),
            strong: ({ node, children, ...props }) => (
              <strong className="font-extrabold text-white" {...props}>
                {children}
              </strong>
            ),
            b: ({ node, children, ...props }) => (
              <strong className="font-extrabold text-white" {...props}>
                {children}
              </strong>
            ),
            em: ({ node, children, ...props }) => (
              <em className="italic text-white/95" {...props}>
                {children}
              </em>
            ),
            i: ({ node, children, ...props }) => (
              <em className="italic text-white/95" {...props}>
                {children}
              </em>
            ),
            del: ({ node, children, ...props }) => (
              <del className="line-through text-white/50" {...props}>
                {children}
              </del>
            ),

            blockquote: ({ node, children, ...props }) => (
              <blockquote
                className="my-3 px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/12 ring-1 ring-[#ff4d4d]/20 text-white/85 italic font-medium"
                {...props}
              >
                {children}
              </blockquote>
            ),

            ul: ({ node, children, ...props }) => (
              <ul className="list-disc list-outside space-y-1.5 my-2.5 text-white/85 pl-5" {...props}>
                {children}
              </ul>
            ),
            ol: ({ node, children, ...props }) => (
              <ol className="list-decimal list-outside space-y-1.5 my-2.5 text-white/85 pl-5 font-medium" {...props}>
                {children}
              </ol>
            ),
            li: ({ node, children, ...props }) => (
              <li className="leading-relaxed marker:text-[#ff4d4d] marker:font-bold" {...props}>
                {children}
              </li>
            ),

            pre: CodeBlockWrapper,

            code: ({ node, className: codeClass, children, ...props }: any) => {
              const isInsidePre = useContext(PreContext);
              if (isInsidePre) {
                return (
                  <code className={codeClass} {...props}>
                    {children}
                  </code>
                );
              }
              return (
                <code
                  className="px-1.5 py-0.5 mx-0.5 rounded-lg bg-white/10 text-[#ff8a8a] font-mono text-xs sm:text-sm border border-white/12 font-semibold inline"
                  {...props}
                >
                  {children}
                </code>
              );
            },

            table: ({ node, children, ...props }) => (
              <div className="overflow-x-auto my-4 rounded-2xl border border-white/15 bg-black/35 custom-scrollbar">
                <table className="w-full text-left border-collapse text-xs sm:text-sm" {...props}>
                  {children}
                </table>
              </div>
            ),
            thead: ({ node, children, ...props }) => (
              <thead className="bg-white/[0.06] border-b border-white/12 text-white font-bold uppercase tracking-wider text-[11px]" {...props}>
                {children}
              </thead>
            ),
            tbody: ({ node, children, ...props }) => (
              <tbody className="divide-y divide-white/10" {...props}>
                {children}
              </tbody>
            ),
            tr: ({ node, children, ...props }) => (
              <tr className="hover:bg-white/[0.04] transition-colors" {...props}>
                {children}
              </tr>
            ),
            th: ({ node, children, ...props }) => (
              <th className="p-3 sm:p-4 text-[#ff6b6b]" {...props}>
                {children}
              </th>
            ),
            td: ({ node, children, ...props }) => (
              <td className="p-3 sm:p-4 text-white/80 font-normal" {...props}>
                {children}
              </td>
            ),

            a: ({ node, href, children, ...props }) => {
              const safeHref = href && isSafeUrl(href) ? href : undefined;
              const isExternal = safeHref?.startsWith('http') || safeHref?.startsWith('//');
              return (
                <a
                  href={safeHref}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className="inline-flex items-center gap-1 text-[#ff6b6b] hover:text-white font-semibold underline decoration-[#ff4d4d]/45 hover:decoration-white transition-colors cursor-pointer"
                  {...props}
                >
                  <span>{children}</span>
                  {isExternal && <ExternalLink size={12} className="opacity-70" />}
                </a>
              );
            },

            img: ({ node, src, alt, width, height, ...props }: any) => {
              if (!src) return null;
              const lowerSrc = String(src).trim().toLowerCase();
              if (!isSafeUrl(src) && (!lowerSrc.startsWith('data:image/') || lowerSrc.startsWith('data:image/svg+xml'))) {
                return null;
              }
              const attrWidth = width || (node?.properties?.width as string | number | undefined);
              const attrHeight = height || (node?.properties?.height as string | number | undefined);
              const computedRatio = (attrWidth && attrHeight) ? `${attrWidth} / ${attrHeight}` : undefined;

              return (
                <span className="block my-4 group/img relative rounded-2xl overflow-hidden border border-white/15 bg-black/35 cursor-pointer">
                  <LazyImage
                    src={src}
                    alt={alt || 'Content Media'}
                    width={attrWidth}
                    height={attrHeight}
                    aspectRatio={computedRatio}
                    onClick={() => setFullscreenImg(src)}
                    showZoomCursor={true}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 90vw, 900px"
                    className="w-full max-h-[520px] object-cover rounded-2xl group-hover/img:scale-[1.01] transition-transform duration-300"
                    containerClassName="w-full min-h-[140px] sm:min-h-[200px]"
                    {...props}
                  />
                  <button
                    type="button"
                    onClick={() => setFullscreenImg(src)}
                    className="absolute bottom-3 right-3 z-30 bg-black/65 hover:bg-black/85 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 opacity-85 group-hover/img:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Maximize2 size={13} className="text-[#ff6b6b] shrink-0" />
                    <span>Открыть</span>
                  </button>
                  {alt && (
                    <span className="block text-center text-xs text-white/55 py-2 italic bg-white/[0.03] border-t border-white/10">
                      {alt}
                    </span>
                  )}
                </span>
              );
            },

            iframe: ({ node, src, ...props }: any) => {
              if (!src) return null;
              try {
                const url = new URL(src, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
                if (!ALLOWED_IFRAME_HOSTS.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) {
                  return null;
                }
              } catch {
                return null;
              }
              return (
                <iframe
                  src={src}
                  sandbox="allow-scripts allow-same-origin allow-presentation"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-video rounded-2xl my-4 border border-white/15 bg-black"
                  allowFullScreen
                  {...props}
                />
              );
            },

            video: ({ node, src, ...props }: any) => {
              if (src && isSafeUrl(src)) {
                return (
                  <span className="block my-4">
                    <KuruVideoPlayer src={src} isCompact={false} />
                  </span>
                );
              }
              return <video controls className="w-full rounded-2xl my-4 bg-black" {...props} />;
            },

            hr: ({ node, ...props }) => (
              <hr className="my-5 border-t border-white/12" {...props} />
            ),
          }}
        >
          {sanitizedContent}
        </Markdown>
      </div>

      {typeof document !== 'undefined' && document.body && createPortal(
        <AnimatePresence>
          {fullscreenImg && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
              onClick={() => setFullscreenImg(null)}
            >
              <button
                type="button"
                onClick={() => setFullscreenImg(null)}
                className="absolute top-4 right-4 p-3 bg-white/10 hover:bg-[#ff4d4d] text-white rounded-full transition-colors cursor-pointer z-[100000]"
                title="Close"
              >
                <X size={24} />
              </button>
              <motion.img
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0 }}
                transition={{ duration: 0.18 }}
                src={fullscreenImg}
                className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl border border-white/15"
                onClick={(e) => e.stopPropagation()}
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
};
