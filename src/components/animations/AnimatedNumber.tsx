import React, { useEffect, useRef, useState } from 'react';
import { animate } from 'animejs';
import { prefersReducedMotion } from '../../lib/animeEffects';

interface AnimatedNumberProps {
  value: number;
  className?: string;
  locale?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  className = '',
  locale = 'fa-IR',
}) => {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    if (prefersReducedMotion()) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const proxy = { val: currentRef.current };
    const anim = animate(proxy, {
      val: value,
      duration: 380,
      ease: 'outCubic',
      onUpdate: () => {
        const rounded = Math.round(proxy.val);
        currentRef.current = rounded;
        setDisplayValue(rounded);
      },
      onComplete: () => {
        currentRef.current = value;
        setDisplayValue(value);
      },
    });

    return () => {
      anim.pause();
    };
  }, [value]);

  return (
    <span className={`tabular-nums ${className}`}>
      {locale ? displayValue.toLocaleString(locale) : displayValue}
    </span>
  );
};
