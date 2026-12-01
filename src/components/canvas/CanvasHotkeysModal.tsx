import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';
import { Language } from '../../data/translations';
import { pickLang } from '../../utils/i18nHelpers';

interface CanvasHotkeysModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

const HOTKEYS_STRINGS: Record<string, { ru: string; en: string; by: string; de: string; fr: string; zh: string }> = {
  'Горячие клавиши': { ru: 'Горячие клавиши', en: 'Keyboard Shortcuts', by: 'Гарачыя клавішы', de: 'Tastenkürzel', fr: 'Raccourcis clavier', zh: '快捷键' },
  'Быстрое управление инструментами': { ru: 'Быстрое управление инструментами', en: 'Speed up your pixel art workflow', by: 'Хуткае кіраванне інструментамі', de: 'Werkzeuge schneller bedienen', fr: 'Accélérez votre flux pixel art', zh: '快速切换绘图工具' },
  'Понятно': { ru: 'Понятно', en: 'Got it', by: 'Зразумела', de: 'Verstanden', fr: 'Compris', zh: '知道了' },
};

export const CanvasHotkeysModal: React.FC<CanvasHotkeysModalProps> = ({ isOpen, onClose, lang }) => {
  const loc = (ru: string, en: string) => pickLang(lang, HOTKEYS_STRINGS[ru] || { ru, en, by: ru, de: en, fr: en, zh: en });

  const hotkeysList = [
    { key: 'B / P', name: pickLang(lang, { ru: 'Карандаш', en: 'Pencil Tool', by: 'Аловак', de: 'Stift', fr: 'Crayon', zh: '画笔' }), desc: pickLang(lang, { ru: 'Обычное рисование пикселями', en: 'Draw single or brush pixels', by: 'Звычайнае маляванне пікселямі', de: 'Einzelne Pixel oder mit Pinsel zeichnen', fr: 'Dessiner pixel par pixel', zh: '绘制单个或成片像素' }) },
    { key: 'E', name: pickLang(lang, { ru: 'Ластик', en: 'Eraser', by: 'Гумка', de: 'Radierer', fr: 'Gomme', zh: '橡皮擦' }), desc: pickLang(lang, { ru: 'Стирание пикселей', en: 'Erase pixels', by: 'Сціранне пікселяў', de: 'Pixel löschen', fr: 'Effacer des pixels', zh: '擦除像素' }) },
    { key: 'G', name: pickLang(lang, { ru: 'Заливка', en: 'Flood Fill', by: 'Заліўка', de: 'Füllwerkzeug', fr: 'Pot de peinture', zh: '油漆桶' }), desc: pickLang(lang, { ru: 'Заполнить замкнутую область', en: 'Fill connected pixel area', by: 'Запоўніць замкнёную вобласць', de: 'Zusammenhängenden Bereich füllen', fr: 'Remplir une zone fermée', zh: '填充相连像素区域' }) },
    { key: 'S', name: pickLang(lang, { ru: 'Распылитель', en: 'Spray Brush', by: 'Распыляльнік', de: 'Sprühpinsel', fr: 'Aérographe', zh: '喷雾笔' }), desc: pickLang(lang, { ru: 'Неоновые частицы и брызги', en: 'Neon particle splatter', by: 'Неонавыя часціцы і пырскі', de: 'Neon-Partikelsprüher', fr: 'Éclaboussures de particules néon', zh: '霓虹粒子喷洒' }) },
    { key: 'D', name: pickLang(lang, { ru: 'Дизеринг', en: 'Dither Brush', by: 'Дызерынг', de: 'Dither-Pinsel', fr: 'Pinceau tramé', zh: '抖动笔刷' }), desc: pickLang(lang, { ru: 'Шахматный градиент и тени', en: 'Checkerboard shading', by: 'Шахматны градыент і цені', de: 'Schachbrett-Schattierung', fr: 'Ombrage en damier', zh: '棋盘格渐变与阴影' }) },
    { key: 'I', name: pickLang(lang, { ru: 'Пипетка', en: 'Eyedropper', by: 'Піпетка', de: 'Pipette', fr: 'Pipette', zh: '吸管工具' }), desc: pickLang(lang, { ru: 'Взять цвет с холста', en: 'Pick color from canvas', by: 'Узяць колер з палатна', de: 'Farbe von der Leinwand aufnehmen', fr: 'Prélever une couleur sur la toile', zh: '从画布取色' }) },
    { key: 'K', name: pickLang(lang, { ru: 'Замена цвета', en: 'Color Replacer', by: 'Замена колеру', de: 'Farbersetzung', fr: 'Remplacement de couleur', zh: '颜色替换' }), desc: pickLang(lang, { ru: 'Заменить цвет во всем рисунке', en: 'Replace color globally', by: 'Замяніць колер ва ўсім малюнку', de: 'Farbe global ersetzen', fr: 'Remplacer la couleur partout', zh: '全局替换颜色' }) },
    { key: 'L', name: pickLang(lang, { ru: 'Линия', en: 'Line Tool', by: 'Лінія', de: 'Linie', fr: 'Ligne', zh: '直线' }), desc: pickLang(lang, { ru: 'Рисование прямой линии', en: 'Draw straight line', by: 'Маляванне прамой лініі', de: 'Gerade Linie zeichnen', fr: 'Tracer une ligne droite', zh: '绘制直线' }) },
    { key: 'R', name: pickLang(lang, { ru: 'Прямоугольник', en: 'Rectangle', by: 'Прамавугольнік', de: 'Rechteck', fr: 'Rectangle', zh: '矩形' }), desc: pickLang(lang, { ru: 'Контур прямоугольника', en: 'Draw rectangle contour', by: 'Контур прамавугольніка', de: 'Rechteckumriss zeichnen', fr: 'Dessiner un rectangle', zh: '绘制矩形边框' }) },
    { key: 'C', name: pickLang(lang, { ru: 'Окружность', en: 'Circle', by: 'Акружнасць', de: 'Kreis', fr: 'Cercle', zh: '圆形' }), desc: pickLang(lang, { ru: 'Контур круга', en: 'Draw circle contour', by: 'Контур круга', de: 'Kreisumriss zeichnen', fr: 'Dessiner un cercle', zh: '绘制圆形轮廓' }) },
    { key: 'M / Space', name: pickLang(lang, { ru: 'Панорама', en: 'Move / Pan', by: 'Панарама', de: 'Verschieben', fr: 'Déplacer', zh: '平移画布' }), desc: pickLang(lang, { ru: 'Перемещение и перетаскивание', en: 'Pan canvas across viewport', by: 'Перамяшчэнне і перацягванне', de: 'Leinwand im Ansichtsfenster bewegen', fr: 'Déplacer la toile dans la vue', zh: '在视口中拖动画布' }) },
    { key: 'Ctrl + Z', name: pickLang(lang, { ru: 'Отмена', en: 'Undo', by: 'Адмена', de: 'Rückgängig', fr: 'Annuler', zh: '撤销' }), desc: pickLang(lang, { ru: 'Отменить последнее действие', en: 'Undo previous stroke', by: 'Адмяніць апошняе дзеянне', de: 'Letzten Schritt rückgängig machen', fr: 'Annuler la dernière action', zh: '撤销上一步操作' }) },
    { key: 'Ctrl + Y', name: pickLang(lang, { ru: 'Повтор', en: 'Redo', by: 'Паўтор', de: 'Wiederholen', fr: 'Rétablir', zh: '重做' }), desc: pickLang(lang, { ru: 'Повторить отменённое действие', en: 'Redo previously undone stroke', by: 'Паўтарыць адмененае дзеянне', de: 'Rückgängig gemachte Aktion wiederholen', fr: 'Rétablir l’action annulée', zh: '重做已撤销的操作' }) },
    { key: pickLang(lang, { ru: 'Стрелки', en: 'Arrows', by: 'Стрэлкі', de: 'Pfeile', fr: 'Flèches', zh: '方向键' }), name: pickLang(lang, { ru: 'Сдвиг холста', en: 'Shift Pixels', by: 'Зрух палатна', de: 'Pixel verschieben', fr: 'Décaler les pixels', zh: '移动画布像素' }), desc: pickLang(lang, { ru: 'Сдвинуть рисунок на 1px', en: 'Nudge all pixels 1px', by: 'Зрушыць малюнак на 1px', de: 'Alle Pixel um 1px verschieben', fr: 'Décaler tous les pixels de 1px', zh: '将所有像素平移 1px' }) },
  ];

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
            className="glass-modal border border-white/15 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative text-white"
          >
            <button
              onClick={onClose}
              className="absolute top-6 right-6 p-2 rounded-full glass-pill text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-[#ff4d4d]/15 rounded-2xl border border-[#ff4d4d]/30 text-[#ff4d4d]">
                <Keyboard size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black text-white uppercase tracking-wider">
                  {loc('Горячие клавиши', 'Keyboard Shortcuts')}
                </h3>
                <p className="text-xs text-white/55 font-bold uppercase tracking-wider">
                  {loc('Быстрое управление инструментами', 'Speed up your pixel art workflow')}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-2 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
              {hotkeysList.map((item, idx) => (
                <div
                  key={idx}
                  className="glass-panel border border-white/10 p-2.5 rounded-2xl flex items-center justify-between gap-3 hover:border-[#ff4d4d]/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white/90">{item.name}</p>
                    <p className="text-[11px] text-white/50 leading-tight">{item.desc}</p>
                  </div>
                  <kbd className="px-2.5 py-1 glass-pill border border-[#ff4d4d]/40 text-[#ff4d4d] font-mono text-xs font-black rounded-xl shrink-0">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 flex justify-end">
              <button
                onClick={onClose}
                className="px-6 py-2.5 bg-[#ff4d4d] text-white font-black uppercase text-xs rounded-2xl hover:bg-[#ff6666] transition-all cursor-pointer"
              >
                {loc('Понятно', 'Got it')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
