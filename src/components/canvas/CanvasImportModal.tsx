import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, X, Image as ImageIcon, Sliders, Check } from 'lucide-react';
import { Language } from '../../data/translations';
import { processImageToPixels } from '../../utils/canvasUtils';
import { pickLang } from '../../utils/i18nHelpers';

interface CanvasImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (pixels: Record<string, string>, targetSize: number) => void;
  lang: Language;
  currentSize: number;
}

const IMPORT_MODAL_STRINGS: Record<string, { ru: string; en: string; by: string; de: string; fr: string; zh: string }> = {
  'Импорт изображения в пиксель-арт': { ru: 'Импорт изображения в пиксель-арт', en: 'Import Image to Pixel Art', by: 'Імпарт выявы ў піксель-арт', de: 'Bild als Pixel-Art importieren', fr: 'Importer une image en pixel art', zh: '导入图片为像素画' },
  'Преобразование любой картинки в пиксели': { ru: 'Преобразование любой картинки в пиксели', en: 'Convert any photo or graphic into editable pixels', by: 'Пераўтварэнне любой карцінкі ў пікселі', de: 'Beliebige Grafik in bearbeitbare Pixel umwandeln', fr: 'Convertir toute image en pixels modifiables', zh: '将任意图像转换为可编辑像素' },
  'Выбрать другой файл...': { ru: 'Выбрать другой файл...', en: 'Choose another image...', by: 'Абраць іншы файл...', de: 'Anderes Bild wählen...', fr: 'Choisir une autre image...', zh: '选择其他图片...' },
  'Нажмите для загрузки PNG / JPG / WebP': { ru: 'Нажмите для загрузки PNG / JPG / WebP', en: 'Click to upload PNG / JPG / WebP', by: 'Націсніце для загрузкі PNG / JPG / WebP', de: 'Klicken zum Hochladen (PNG / JPG / WebP)', fr: 'Cliquer pour charger PNG / JPG / WebP', zh: '点击上传 PNG / JPG / WebP' },
  'Автоматическая растеризация и квантование': { ru: 'Автоматическая растеризация и квантование', en: 'Automatic pixelation & quantization', by: 'Аўтаматычная растрызацыя і квантаванне', de: 'Automatische Rasterung & Quantisierung', fr: 'Pixellisation et quantification automatiques', zh: '自动像素化与色彩量化' },
  'Размер сетки (Разрешение):': { ru: 'Размер сетки (Разрешение):', en: 'Grid Resolution:', by: 'Памер сеткі (Раздзяленне):', de: 'Rasterauflösung:', fr: 'Résolution de la grille :', zh: '网格分辨率：' },
  'Порог прозрачности:': { ru: 'Порог прозрачности:', en: 'Alpha Threshold:', by: 'Парог празрыстасці:', de: 'Alpha-Schwellenwert:', fr: 'Seuil alpha :', zh: '透明度阈值：' },
  'Распознано пикселей:': { ru: 'Распознано пикселей:', en: 'Pixels detected:', by: 'Распазнана пікселяў:', de: 'Erkannte Pixel:', fr: 'Pixels détectés :', zh: '已识别像素：' },
  'Превью результата': { ru: 'Превью результата', en: 'Live Pixel Preview', by: 'Папярэдні прагляд', de: 'Live-Vorschau', fr: 'Aperçu en direct', zh: '实时像素预览' },
  'Отмена': { ru: 'Отмена', en: 'Cancel', by: 'Адмена', de: 'Abbrechen', fr: 'Annuler', zh: '取消' },
  'Загрузить на холст': { ru: 'Загрузить на холст', en: 'Load onto Canvas', by: 'Загрузіць на палатно', de: 'Auf Leinwand laden', fr: 'Charger sur la toile', zh: '加载到画布' },
};

export const CanvasImportModal: React.FC<CanvasImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
  lang,
  currentSize,
}) => {
  const loc = (ru: string, en: string) => pickLang(lang, IMPORT_MODAL_STRINGS[ru] || { ru, en, by: ru, de: en, fr: en, zh: en });

  const [selectedImageSrc, setSelectedImageSrc] = useState<string | null>(null);
  const [targetSize, setTargetSize] = useState<number>(currentSize || 32);
  const [alphaThreshold, setAlphaThreshold] = useState<number>(50);
  const [previewPixels, setPreviewPixels] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageElementRef = useRef<HTMLImageElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      setSelectedImageSrc(src);
      loadImageAndProcess(src, targetSize, alphaThreshold);
    };
    reader.readAsDataURL(file);
  };

  const loadImageAndProcess = (src: string, size: number, threshold: number) => {
    setIsProcessing(true);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageElementRef.current = img;
      const res = processImageToPixels(img, size, threshold);
      setPreviewPixels(res);
      setIsProcessing(false);
    };
    img.src = src;
  };

  const handleSizeChange = (sz: number) => {
    setTargetSize(sz);
    if (selectedImageSrc) {
      loadImageAndProcess(selectedImageSrc, sz, alphaThreshold);
    }
  };

  const handleThresholdChange = (val: number) => {
    setAlphaThreshold(val);
    if (selectedImageSrc) {
      loadImageAndProcess(selectedImageSrc, targetSize, val);
    }
  };

  const handleApply = () => {
    if (Object.keys(previewPixels).length === 0) return;
    onImport(previewPixels, targetSize);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, y: 15 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 15 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal border border-white/15 rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl relative text-white"
          >
            <button
              onClick={onClose}
              className="absolute top-6 right-6 p-2 rounded-full glass-pill text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-[#ff4d4d]/15 rounded-2xl border border-[#ff4d4d]/30 text-[#ff4d4d]">
                <Upload size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black text-white uppercase tracking-wider">
                  {loc('Импорт изображения в пиксель-арт', 'Import Image to Pixel Art')}
                </h3>
                <p className="text-xs text-white/55 font-bold uppercase tracking-wider">
                  {loc('Преобразование любой картинки в пиксели', 'Convert any photo or graphic into editable pixels')}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-white/20 hover:border-[#ff4d4d] rounded-2xl p-6 text-center cursor-pointer transition-all glass-panel hover:bg-white/[0.08]"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png, image/jpeg, image/webp, image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <ImageIcon className="w-10 h-10 text-white/50 mx-auto mb-2" />
                <p className="text-sm font-bold text-white/90">
                  {selectedImageSrc
                    ? loc('Выбрать другой файл...', 'Choose another image...')
                    : loc('Нажмите для загрузки PNG / JPG / WebP', 'Click to upload PNG / JPG / WebP')}
                </p>
                <p className="text-[11px] text-white/45 mt-1 uppercase font-mono tracking-wider">
                  {loc('Автоматическая растеризация и квантование', 'Automatic pixelation & quantization')}
                </p>
              </div>

              {selectedImageSrc && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 glass-panel p-4 rounded-2xl border border-white/15">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-white/55 mb-1.5">
                        {loc('Размер сетки (Разрешение):', 'Grid Resolution:')}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[16, 24, 32, 48, 64].map((sz) => (
                          <button
                            key={sz}
                            onClick={() => handleSizeChange(sz)}
                            className={`px-2.5 py-1 text-xs font-black rounded-xl transition-all tabular-nums cursor-pointer ${
                              targetSize === sz
                                ? 'bg-[#ff4d4d] text-white'
                                : 'glass-pill text-white/65 hover:text-white border border-white/15'
                            }`}
                          >
                            {sz}x{sz}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-white/55 mb-1">
                        <span>{loc('Порог прозрачности:', 'Alpha Threshold:')}</span>
                        <span className="font-mono text-[#ff4d4d] tabular-nums">{alphaThreshold}</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="254"
                        value={alphaThreshold}
                        onChange={(e) => handleThresholdChange(Number(e.target.value))}
                        className="w-full accent-[#ff4d4d] cursor-pointer"
                      />
                    </div>

                    <div className="text-[10px] text-white/55 font-mono">
                      {loc('Распознано пикселей:', 'Pixels detected:')}{' '}
                      <span className="text-[#ff4d4d] font-bold tabular-nums">{Object.keys(previewPixels).length}</span>
                    </div>
                  </div>

                  {/* Right: Live Preview Box */}
                  <div className="flex flex-col items-center justify-center p-2 glass-card rounded-2xl border border-white/10">
                    <p className="text-[10px] font-black uppercase tracking-widest text-white/55 mb-2">
                      {loc('Превью результата', 'Live Pixel Preview')}
                    </p>
                    <div className="w-32 h-32 bg-black/50 border border-white/15 rounded-xl overflow-hidden relative shadow-inner">
                      {isProcessing ? (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-6 h-6 border-2 border-[#ff4d4d] border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : (
                        <div
                          className="grid w-full h-full"
                          style={{
                            gridTemplateColumns: `repeat(${targetSize}, 1fr)`,
                            gridTemplateRows: `repeat(${targetSize}, 1fr)`,
                          }}
                        >
                          {Array.from({ length: targetSize * targetSize }).map((_, idx) => {
                            const x = idx % targetSize;
                            const y = Math.floor(idx / targetSize);
                            const color = previewPixels[`${x},${y}`];
                            return (
                              <div
                                key={idx}
                                style={{ backgroundColor: color || 'transparent' }}
                                className="w-full h-full"
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 flex gap-3 justify-end">
              <button
                onClick={onClose}
                className="px-5 py-2.5 glass-pill hover:bg-white/15 text-white/75 hover:text-white font-black uppercase text-xs rounded-2xl transition-all cursor-pointer"
              >
                {loc('Отмена', 'Cancel')}
              </button>
              <button
                onClick={handleApply}
                disabled={Object.keys(previewPixels).length === 0}
                className="px-6 py-2.5 bg-[#ff4d4d] hover:bg-[#ff6666] disabled:opacity-40 disabled:cursor-not-allowed text-white font-black uppercase text-xs rounded-2xl transition-all shadow-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Check size={16} />
                {loc('Загрузить на холст', 'Load onto Canvas')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
