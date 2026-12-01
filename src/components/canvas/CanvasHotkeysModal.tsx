import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';
import { Language } from '../../data/translations';

interface CanvasHotkeysModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export const CanvasHotkeysModal: React.FC<CanvasHotkeysModalProps> = ({ isOpen, onClose, lang }) => {
  const loc = (ru: string, en: string) => (lang === 'ru' ? ru : en);

  const hotkeysList = [
    { key: 'B / P', name: loc('Карандаш', 'Pencil Tool'), desc: loc('Обычное рисование пикселями', 'Draw single or brush pixels') },
    { key: 'E', name: loc('Ластик', 'Eraser'), desc: loc('Стирание пикселей', 'Erase pixels') },
    { key: 'G', name: loc('Заливка', 'Flood Fill'), desc: loc('Заполнить замкнутую область', 'Fill connected pixel area') },
    { key: 'S', name: loc('Распылитель', 'Spray Brush'), desc: loc('Неоновые частицы и брызги', 'Neon particle splatter') },
    { key: 'D', name: loc('Дизеринг', 'Dither Brush'), desc: loc('Шахматный градиент и тени', 'Checkerboard shading') },
    { key: 'I', name: loc('Пипетка', 'Eyedropper'), desc: loc('Взять цвет с холста', 'Pick color from canvas') },
    { key: 'K', name: loc('Замена цвета', 'Color Replacer'), desc: loc('Заменить цвет во всем рисунке', 'Replace color globally') },
    { key: 'L', name: loc('Линия', 'Line Tool'), desc: loc('Рисование прямой линии', 'Draw straight line') },
    { key: 'R', name: loc('Прямоугольник', 'Rectangle'), desc: loc('Контур прямоугольника', 'Draw rectangle contour') },
    { key: 'C', name: loc('Окружность', 'Circle'), desc: loc('Контур круга', 'Draw circle contour') },
    { key: 'M / Space', name: loc('Панорама', 'Move / Pan'), desc: loc('Перемещение и перетаскивание', 'Pan canvas across viewport') },
    { key: 'Ctrl + Z', name: loc('Отмена', 'Undo'), desc: loc('Отменить последнее действие', 'Undo previous stroke') },
    { key: 'Ctrl + Y', name: loc('Повтор', 'Redo'), desc: loc('Повторить отменённое действие', 'Redo previously undone stroke') },
    { key: 'Стрелки', name: loc('Сдвиг холста', 'Shift Pixels'), desc: loc('Сдвинуть рисунок на 1px', 'Nudge all pixels 1px') },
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
