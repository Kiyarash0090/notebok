import React, { useEffect, useRef } from 'react';
import lottie, { AnimationItem } from 'lottie-web';
import { prefersReducedMotion } from '../../lib/animeEffects';

interface LottieAnimationProps {
  animationData: Record<string, any>;
  loop?: boolean;
  autoplay?: boolean;
  speed?: number;
  className?: string;
  playKey?: string | number;
  ariaLabel?: string;
}

export const LottieAnimation: React.FC<LottieAnimationProps> = ({
  animationData,
  loop = true,
  autoplay = true,
  speed = 1,
  className = 'w-16 h-16',
  playKey,
  ariaLabel,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<AnimationItem | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduced = prefersReducedMotion();
    // Deep-clone animationData because lottie-web mutates the JSON object in place
    const clonedData = JSON.parse(JSON.stringify(animationData));

    const anim = lottie.loadAnimation({
      container,
      renderer: 'svg',
      loop: reduced ? false : loop,
      autoplay: reduced ? false : autoplay,
      animationData: clonedData,
      rendererSettings: {
        preserveAspectRatio: 'xMidYMid meet',
      },
    });

    anim.setSpeed(speed);
    if (reduced) {
      anim.goToAndStop(Math.max(0, anim.totalFrames - 1), true);
    }

    animRef.current = anim;

    return () => {
      anim.destroy();
      animRef.current = null;
    };
  }, [animationData, loop, autoplay, speed]);

  useEffect(() => {
    if (playKey === undefined || !animRef.current || prefersReducedMotion()) return;
    animRef.current.goToAndPlay(0, true);
  }, [playKey]);

  return (
    <div
      ref={containerRef}
      className={className}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    />
  );
};
