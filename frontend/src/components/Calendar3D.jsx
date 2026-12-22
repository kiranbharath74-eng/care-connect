import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Calendar3D({ selectedDate, onSelectDate, workingDays = [0, 1, 2, 3, 4, 5] }) {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (first.getDay() + 6) % 7;

    const list = [];
    for (let i = 0; i < startOffset; i += 1) {
      list.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateObj = new Date(viewYear, viewMonth, day);
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      const iso = `${yyyy}-${mm}-${dd}`;
      const dow = (dateObj.getDay() + 6) % 7; // 0=Mon..6=Sun
      const isPast = dateObj < today;
      const isWorking = workingDays.includes(dow);
      list.push({ day, iso, isPast, isWorking, dow });
    }
    return list;
  }, [viewYear, viewMonth, today, workingDays]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, rotateX: 8 }}
      animate={{ opacity: 1, rotateX: 0 }}
      transition={{ duration: 0.35 }}
      style={{ perspective: 900 }}
      className="rounded-2xl bg-gradient-to-br from-slate-900 via-care-navy to-sky-950 text-white p-5 shadow-card3d border border-cyan-400/20"
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold">
            Interactive 3D Schedule
          </span>
          <h4 className="font-display font-bold text-lg">{monthLabel}</h4>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-cyan-200/80 mb-2">
        {WEEKDAYS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} />;
          const disabled = cell.isPast || !cell.isWorking;
          const isSelected = selectedDate === cell.iso;

          return (
            <motion.button
              key={cell.iso}
              type="button"
              disabled={disabled}
              whileHover={!disabled ? { scale: 1.08, translateZ: 10 } : undefined}
              whileTap={!disabled ? { scale: 0.95 } : undefined}
              onClick={() => onSelectDate(cell.iso)}
              className={`h-10 rounded-xl text-sm font-semibold transition-all relative ${
                isSelected
                  ? 'bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950 shadow-lg ring-2 ring-white'
                  : disabled
                    ? 'bg-white/5 text-slate-500 cursor-not-allowed opacity-45'
                    : 'bg-white/10 text-white hover:bg-cyan-500/30 border border-white/10'
              }`}
            >
              {cell.day}
            </motion.button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between text-[11px] text-cyan-200/80 border-t border-white/10 pt-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Available day
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-white/20 inline-block" /> Off / Past
        </span>
      </div>
    </motion.div>
  );
}
