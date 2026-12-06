import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, FastForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { neonAudio } from '../game/audio';

interface ComicIntroProps {
  onComplete: () => void;
}

const PANEL = (name: string) => `./comic/${name}.jpg`;

/** Drives a CSS variable (--beat, 0..1) from the soundtrack so the comic page pulses with the music. */
function useMusicBeat(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const el = ref.current;
      if (el) {
        const m = neonAudio.levels();
        el.style.setProperty('--beat', m.beat.toFixed(3));
        el.style.setProperty('--bass', m.bass.toFixed(3));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ref]);
}

interface ComicCutoutProps {
  src: string;
  pos?: string;
  className?: string;
  label?: string;
  labelColor?: string;
  delay?: number;
  tilt?: string;
}

function ComicCutout({
  src,
  pos = '50% 50%',
  className = '',
  label,
  labelColor = '#facc15',
  delay = 0,
  tilt = '0deg',
}: ComicCutoutProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.86, y: 24, rotate: -3 }}
      animate={{ opacity: 1, scale: 1, y: 0, rotate: tilt }}
      transition={{ duration: 0.32, delay, ease: [0.16, 1, 0.3, 1] }}
      className={`comic-cut relative overflow-hidden bg-[#120e29] border-4 border-[#07070e] shadow-[8px_8px_0px_#07070e] ${className}`}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className="w-full h-full object-cover comic-beat-img"
        style={{ objectPosition: pos }}
      />
      <div className="absolute inset-0 halftone-bg pointer-events-none opacity-60" />
      {label && (
        <div
          className="absolute top-3 left-3 px-3 py-1 font-display text-sm tracking-wider text-[#070711] border-2 border-[#07070e] shadow-[3px_3px_0px_#07070e] -skew-x-6"
          style={{ backgroundColor: labelColor }}
        >
          {label}
        </div>
      )}
    </motion.div>
  );
}

const TOTAL_SCENES = 4;

export function ComicIntro({ onComplete }: ComicIntroProps) {
  const [scene, setScene] = useState(0);
  const pageRef = useRef<HTMLDivElement | null>(null);
  useMusicBeat(pageRef);

  const advance = () => {
    neonAudio.unlock();
    if (scene < TOTAL_SCENES - 1) {
      neonAudio.playDash();
      setScene((s) => s + 1);
    } else {
      neonAudio.playGravityFlip(true);
      onComplete();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') {
        e.preventDefault();
        advance();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div ref={pageRef} className="comic-beat-page relative w-full h-full overflow-y-auto overflow-x-hidden bg-[#080614] flex flex-col justify-between p-3 sm:p-8 select-none">
      {/* Comic Page Backdrop + Halftone */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background:
            'radial-gradient(circle at 75% 20%, rgba(244,63,142,0.45), transparent 48%), radial-gradient(circle at 20% 80%, rgba(34,211,238,0.35), transparent 50%)',
        }}
      />
      <div className="absolute inset-0 halftone-bg pointer-events-none" />

      {/* Top Strip: Issue Header + Skip Button */}
      <div className="relative z-20 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="bg-[#f43f8e] text-[#070711] px-3 py-1 font-display text-lg tracking-wider border-2 border-[#07070e] shadow-[3px_3px_0px_#07070e]">
            ISSUE #01
          </span>
          <span className="font-mono-num text-xs sm:text-sm text-slate-300">
            PAGE {scene + 1} / {TOTAL_SCENES}
          </span>
        </div>

        <button
          onClick={onComplete}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#16122e] hover:bg-[#241d4a] text-white font-display text-lg tracking-wide comic-panel cursor-pointer"
        >
          SKIP INTRO
          <FastForward className="w-4 h-4 text-[#22d3ee]" />
        </button>
      </div>

      {/* Main Cut-Up Comic Page Stage */}
      <div className="relative z-10 flex-1 flex items-center justify-center my-4">
        <AnimatePresence mode="wait">
          {scene === 0 && (
            <motion.div
              key="scene-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch"
            >
              {/* Cutout 1: Kai Portrait */}
              <ComicCutout
                src={PANEL('kai')}
                pos="50% 18%"
                label="KAI · THE COURIER"
                labelColor="#22d3ee"
                tilt="-1.5deg"
                className="md:col-span-5 h-64 sm:h-80 md:h-[400px]"
              />

              {/* Cutout 2: Skyscraper Rooftop Run + Narration */}
              <div className="md:col-span-7 flex flex-col gap-4">
                <ComicCutout
                  src={PANEL('rooftop')}
                  pos="62% 55%"
                  delay={0.14}
                  tilt="1deg"
                  className="h-44 sm:h-56 md:h-64"
                />

                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="bg-[#fef08a] text-[#07070e] p-4 sm:p-5 border-4 border-[#07070e] shadow-[6px_6px_0px_#f43f8e]"
                >
                  <p className="font-display text-xl sm:text-2xl leading-snug tracking-wide">
                    &ldquo;I WAS JUST ANOTHER ROOFTOP COURIER IN SECTOR 07... UNTIL VANTEX TORE A HOLE IN THE SKY.&rdquo;
                  </p>
                </motion.div>
              </div>
            </motion.div>
          )}

          {scene === 1 && (
            <motion.div
              key="scene-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch"
            >
              <div className="md:col-span-8 relative">
                <ComicCutout
                  src={PANEL('fracture')}
                  pos="50% 38%"
                  label="DIMENSIONAL FRACTURE"
                  labelColor="#f43f8e"
                  tilt="-1deg"
                  className="h-72 sm:h-80 md:h-[410px]"
                />
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.22, type: 'spring' }}
                  className="absolute -bottom-3 right-4 bg-[#22d3ee] text-[#07070e] px-4 py-1.5 font-display text-2xl border-4 border-[#07070e] shadow-[5px_5px_0px_#07070e] rotate-3"
                >
                  KRAK-THOOM!
                </motion.div>
              </div>

              <div className="md:col-span-4 flex flex-col justify-between gap-4">
                <ComicCutout
                  src={PANEL('dimension')}
                  pos="50% 50%"
                  label="REALITY SPLITS"
                  labelColor="#a855f7"
                  delay={0.14}
                  tilt="2deg"
                  className="h-44 md:h-52"
                />

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.26 }}
                  className="bg-white text-[#07070e] p-4 border-4 border-[#07070e] shadow-[6px_6px_0px_#22d3ee]"
                >
                  <p className="font-display text-xl leading-snug">
                    A STRAY ENERGY CORE BONDED TO MY WRIST. NOW GRAVITY ANSWERS TO ME.
                  </p>
                </motion.div>
              </div>
            </motion.div>
          )}

          {scene === 2 && (
            <motion.div
              key="scene-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-5xl space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <ComicCutout
                  src={PANEL('wallrun')}
                  pos="55% 60%"
                  label="01 · WALL RUN"
                  labelColor="#22d3ee"
                  delay={0.05}
                  tilt="-2deg"
                  className="h-56 sm:h-72"
                />
                <ComicCutout
                  src={PANEL('gravity')}
                  pos="50% 50%"
                  label="02 · FLIP GRAVITY"
                  labelColor="#f43f8e"
                  delay={0.16}
                  tilt="1.5deg"
                  className="h-56 sm:h-72"
                />
                <ComicCutout
                  src={PANEL('combat')}
                  pos="50% 50%"
                  label="03 · STRIKE HARD"
                  labelColor="#facc15"
                  delay={0.27}
                  tilt="-1.5deg"
                  className="h-56 sm:h-72"
                />
              </div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.32 }}
                className="bg-[#fef08a] text-[#07070e] px-5 py-3.5 border-4 border-[#07070e] shadow-[6px_6px_0px_#07070e] max-w-3xl mx-auto text-center"
              >
                <p className="font-display text-xl sm:text-2xl tracking-wide">
                  RUN SKYSCRAPERS · INVERT THE CEILINGS · SMASH VANTEX PATROLS
                </p>
              </motion.div>
            </motion.div>
          )}

          {scene === 3 && (
            <motion.div
              key="scene-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-5 items-center"
            >
              <ComicCutout
                src={PANEL('boss')}
                pos="55% 60%"
                label="WARNING // THE SENTINEL"
                labelColor="#f43f8e"
                tilt="-1.5deg"
                className="md:col-span-7 h-72 sm:h-80 md:h-[390px]"
              />

              <div className="md:col-span-5 flex flex-col gap-4">
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.14 }}
                  className="bg-[#16112e] p-5 border-4 border-[#07070e] shadow-[6px_6px_0px_#f43f8e]"
                >
                  <div className="font-display text-3xl text-[#22d3ee]">
                    LEVEL 01: THE NEON DISTRICT
                  </div>
                  <p className="mt-2 text-sm sm:text-base text-slate-200 leading-relaxed">
                    VANTEX deployed THE SENTINEL to lock down the Spire. Race across the skyline and shatter its reactor before the city collapses.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.24 }}
                  className="bg-[#fef08a] text-[#07070e] p-3.5 border-4 border-[#07070e] shadow-[5px_5px_0px_#22d3ee] font-display text-2xl text-center tracking-wider"
                >
                  RUN. FLIP. FIGHT. SURVIVE.
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Controls: Scene Dots + Next / Start Action */}
      <div className="relative z-20 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {Array.from({ length: TOTAL_SCENES }).map((_, i) => (
            <button
              key={i}
              onClick={() => setScene(i)}
              aria-label={`Go to comic panel ${i + 1}`}
              className={`h-3 border-2 border-[#07070e] transition-all cursor-pointer ${
                i === scene ? 'w-10 bg-[#22d3ee]' : 'w-4 bg-[#261f4a]'
              }`}
            />
          ))}
        </div>

        <button
          onClick={advance}
          className="inline-flex items-center gap-2 px-7 py-3 bg-[#22d3ee] hover:bg-[#67e8f9] text-[#070711] font-display text-2xl tracking-wide comic-panel cursor-pointer"
        >
          {scene < TOTAL_SCENES - 1 ? 'NEXT PANEL' : 'DROP INTO LEVEL 01'}
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
