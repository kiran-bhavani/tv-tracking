"use client";

import { useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, animate, type PanInfo } from 'framer-motion';
import { triggerHaptic } from '@/lib/haptics';

export interface SwipeTrayAction {
  label: string;
  icon: string;
  tone?: 'neutral' | 'warning' | 'danger' | 'primary';
  onClick: () => void;
}

interface SwipeableActionCardProps {
  children: React.ReactNode;
  onSwipeRight?: () => void;
  rightLabel?: string;
  rightIcon?: string;
  leftActions?: SwipeTrayAction[];
  onSwipeLeft?: () => void;
  disabled?: boolean;
  className?: string;
  roundedClassName?: string;
}

const SWIPE_THRESHOLD = 84;

export default function SwipeableActionCard({
  children,
  onSwipeRight,
  rightLabel = 'Watched',
  rightIcon = 'check_circle',
  leftActions,
  onSwipeLeft,
  disabled = false,
  className = '',
  roundedClassName = 'rounded-xl',
}: SwipeableActionCardProps) {
  const x = useMotionValue(0);
  const [trayOpen, setTrayOpen] = useState(false);
  const hapticFiredRef = useRef<'left' | 'right' | null>(null);

  const rightRevealOpacity = useTransform(x, [12, 76], [0, 1]);
  const rightIconScale = useTransform(x, [20, 88], [0.72, 1.08]);
  const leftRevealOpacity = useTransform(x, [-76, -12], [1, 0]);

  const snapTo = (target: number) => {
    animate(x, target, { type: 'spring', stiffness: 420, damping: 32 });
  };

  const handleDrag = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (disabled) return;
    if (onSwipeRight && info.offset.x > SWIPE_THRESHOLD && hapticFiredRef.current !== 'right') {
      hapticFiredRef.current = 'right';
      triggerHaptic('light');
    } else if (
      (leftActions?.length || onSwipeLeft) &&
      info.offset.x < -SWIPE_THRESHOLD &&
      hapticFiredRef.current !== 'left'
    ) {
      hapticFiredRef.current = 'left';
      triggerHaptic('light');
    } else if (Math.abs(info.offset.x) < 40) {
      hapticFiredRef.current = null;
    }
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    hapticFiredRef.current = null;
    if (disabled) {
      snapTo(0);
      return;
    }

    if (onSwipeRight && (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > 520)) {
      triggerHaptic('success');
      snapTo(0);
      setTrayOpen(false);
      onSwipeRight();
      return;
    }

    if ((leftActions?.length || onSwipeLeft) && (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -520)) {
      if (leftActions && leftActions.length > 0) {
        const trayWidth = Math.min(200, leftActions.length * 64 + 12);
        setTrayOpen(true);
        snapTo(-trayWidth);
        return;
      }
      if (onSwipeLeft) {
        triggerHaptic('warning');
        snapTo(0);
        onSwipeLeft();
        return;
      }
    }

    setTrayOpen(false);
    snapTo(0);
  };

  const closeTray = () => {
    setTrayOpen(false);
    snapTo(0);
  };

  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={`relative overflow-hidden ${roundedClassName} touch-pan-y ${className}`}>
      {/* Right Swipe Backdrop (Mark Watched) */}
      {onSwipeRight && (
        <motion.div
          aria-hidden="true"
          style={{ opacity: rightRevealOpacity }}
          className={`absolute inset-0 flex items-center justify-start pl-5 ${roundedClassName} bg-gradient-to-r from-emerald-500/90 via-emerald-500/75 to-teal-500/60 text-white pointer-events-none`}
        >
          <motion.div style={{ scale: rightIconScale }} className="flex items-center gap-2 font-semibold text-sm">
            <span className="material-symbols-rounded text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              {rightIcon}
            </span>
            <span>{rightLabel}</span>
          </motion.div>
        </motion.div>
      )}

      {/* Left Swipe Action Tray */}
      {(leftActions?.length || onSwipeLeft) && (
        <motion.div
          aria-hidden={!trayOpen}
          inert={!trayOpen}
          style={{ opacity: leftRevealOpacity }}
          className={`absolute inset-y-0 right-0 flex items-center justify-end gap-1.5 pr-2.5 pl-6 ${roundedClassName} bg-gradient-to-l from-[var(--md-sys-color-surface-container-high)] via-[var(--md-sys-color-surface-container)] to-transparent`}
        >
          {leftActions?.map((action) => {
            const toneClass =
              action.tone === 'danger'
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/25'
                : action.tone === 'warning'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                  : action.tone === 'primary'
                    ? 'bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)]/40'
                    : 'bg-[var(--bp-surface-subtle)] text-[var(--md-sys-color-on-surface)] border-[var(--bp-divider)] hover:bg-[var(--bp-surface-hover)]';

            return (
              <button
                key={action.label}
                type="button"
                tabIndex={trayOpen ? 0 : -1}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('light');
                  closeTray();
                  action.onClick();
                }}
                className={`flex flex-col items-center justify-center w-14 h-14 rounded-2xl border text-[10px] font-semibold transition-colors ${toneClass}`}
              >
                <span className="material-symbols-rounded text-[18px] mb-0.5">{action.icon}</span>
                <span className="truncate max-w-[48px]">{action.label}</span>
              </button>
            );
          })}
        </motion.div>
      )}

      {/* Foreground Draggable Card */}
      <motion.div
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: leftActions?.length ? -210 : onSwipeLeft ? -130 : 0, right: onSwipeRight ? 140 : 0 }}
        dragElastic={0.22}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        onClick={() => {
          if (trayOpen) closeTray();
        }}
        className="relative z-10 will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}
