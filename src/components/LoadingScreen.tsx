import React, { useEffect, useRef } from 'react';
import { BookOpen } from 'lucide-react';
import { motion } from 'motion/react';
import { LottieAnimation } from './animations/LottieAnimation';
import { pulseRingLottie } from '../lib/lottieAnimations';
import { animateLoadingLetters } from '../lib/animeEffects';

const BRAND_LETTERS = ['N', 'I', 'V', 'R', 'A'];

// Full-screen splash shown while the app initializes / loads data.
export const LoadingScreen: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    return animateLoadingLetters(rootRef.current);
  }, []);

  return (
    <motion.div
      ref={rootRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[999] bg-[#F5F6EE] dark:bg-[#12140E] flex flex-col items-center justify-center gap-5"
    >
      <div className="relative flex items-center justify-center w-24 h-24">
        <LottieAnimation
          animationData={pulseRingLottie}
          className="absolute inset-0 w-24 h-24 pointer-events-none"
        />
        <motion.div
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="relative z-10 w-16 h-16 rounded-2xl bg-[#D0E8B2] text-[#1A3700] flex items-center justify-center shadow-lg"
        >
          <BookOpen className="w-8 h-8" />
        </motion.div>
      </div>

      <div className="text-center space-y-1">
        <div
          className="text-xl font-extrabold tracking-widest text-[#1A1C16] dark:text-[#E2E3DC] flex items-center justify-center gap-0.5"
          dir="ltr"
        >
          {BRAND_LETTERS.map((char, idx) => (
            <span key={idx} data-anime="brand-letter" className="inline-block">
              {char}
            </span>
          ))}
        </div>
        <div className="text-xs text-[#5E6258] dark:text-[#8F9285]">Write Learn Remember</div>
      </div>

      <div className="w-7 h-7 rounded-full border-3 border-[#D0E8B2] border-t-transparent animate-spin" />
      <div className="text-[11px] text-[#8F9285] text-center">
        در حال بارگذاری…
        <span className="block mt-0.5 text-[9px]">اگر طول کشید، اتصال اینترنت خود را بررسی کنید.</span>
      </div>
    </motion.div>
  );
};
