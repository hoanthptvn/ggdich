import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Draggable } from 'gsap/Draggable';
import { Flip } from 'gsap/Flip';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, Draggable, Flip);
}

export function usePopupWindow() {
  const [isMaximized, setIsMaximized] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const translatorRef = useRef<HTMLDivElement>(null);
  const centerDivRef = useRef<HTMLDivElement>(null);
  const rightDivRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  const w = window as any;

  useGSAP(() => {
    if (!translatorRef.current) return;

    // Intro Animation (Premium Expo out)
    gsap.set(translatorRef.current, { xPercent: -50, yPercent: -50 });
    gsap.fromTo(translatorRef.current,
      { scale: 0.8, opacity: 0 },
      {
        scale: 1,
        opacity: 1,
        duration: 0.6,
        ease: 'expo.out'
      }
    );

    // Draggable Logic
    Draggable.create(translatorRef.current, {
      type: 'x,y',
      bounds: containerRef.current,
      edgeResistance: 0.85,
      trigger: '.c-translator__drag-handle',
      dragClickables: false,
      onDragStart: () => {
        isDraggingRef.current = true;
      },
      onDragEnd: () => {
        isDraggingRef.current = false;
      }
    });
  }, { scope: containerRef });

  useEffect(() => {
    const centerEl = centerDivRef.current;
    const rightEl = rightDivRef.current;
    const stop = (e: Event) => e.stopPropagation();

    if (centerEl) {
      centerEl.addEventListener('mousedown', stop);
      centerEl.addEventListener('pointerdown', stop);
      centerEl.addEventListener('touchstart', stop);
    }
    if (rightEl) {
      rightEl.addEventListener('mousedown', stop);
      rightEl.addEventListener('pointerdown', stop);
      rightEl.addEventListener('touchstart', stop);
    }

    return () => {
      if (centerEl) {
        centerEl.removeEventListener('mousedown', stop);
        centerEl.removeEventListener('pointerdown', stop);
        centerEl.removeEventListener('touchstart', stop);
      }
      if (rightEl) {
        rightEl.removeEventListener('mousedown', stop);
        rightEl.removeEventListener('pointerdown', stop);
        rightEl.removeEventListener('touchstart', stop);
      }
    };
  }, []);

  useEffect(() => {
    if (!w.ipcRenderer) return;
    const handleRestore = () => setIsMaximized(false);

    const handleUpdatePosition = () => {
      if (!translatorRef.current) return;

      // Always center on the current display when triggered via IPC
      gsap.set(translatorRef.current, {
        left: '50%',
        top: '50%',
        xPercent: -50,
        yPercent: -50,
        x: 0,
        y: 0,
        opacity: 0,
        scale: 0.7,
        width: '',
        height: ''
      });

      // Play premium intro animation
      gsap.to(translatorRef.current, {
        scale: 1,
        opacity: 1,
        duration: 0.5,
        ease: 'expo.out',
        onComplete: () => {
          Draggable.get(translatorRef.current)?.update();
        }
      });
    };

    const unsub1 = w.ipcRenderer.on('window-restored', handleRestore);
    const unsub2 = w.ipcRenderer.on('update-position', handleUpdatePosition);
    return () => {
      if (typeof unsub1 === 'function') unsub1();
      if (typeof unsub2 === 'function') unsub2();
    };
  }, []);

  const handleHide = () => {
    if (!translatorRef.current) return;

    // Outro Animation (Fast Expo in)
    gsap.to(translatorRef.current, {
      scale: 0.9,
      opacity: 0,
      duration: 0.2,
      ease: 'expo.in',
      onComplete: () => {
        if (w.ipcRenderer) w.ipcRenderer.send('hide-window');

        // Reset state for next open
        setTimeout(() => {
          setIsMaximized(false);
          gsap.set(translatorRef.current, { clearProps: 'all' });
        }, 50);
      }
    });
  };

  const toggleMaximize = () => {
    setIsMaximized(prev => {
      const next = !prev;
      if (!next && translatorRef.current) {
        // Wait for CSS transition to finish before updating Draggable
        setTimeout(() => {
          Draggable.get(translatorRef.current)?.update();
        }, 450);
      }
      return next;
    });
  };

  return {
    isMaximized,
    containerRef,
    translatorRef,
    centerDivRef,
    rightDivRef,
    handleHide,
    toggleMaximize
  };
}
