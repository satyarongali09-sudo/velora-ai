"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import gsap from "gsap";
import Lenis from "lenis";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Mail,
  Menu,
  MousePointer2,
  Pause,
  Play,
  Sparkles,
  Trophy,
  Volume2,
  Zap,
} from "lucide-react";

import "./style.css";

const navItems = [
  "World",
  "Gallery",
  "Exterior",
  "Specs",
  "Records",
  "Contact",
];

const gallery = [
  {
    title: "Radiator Springs sprint",
    tag: "Desert heat",
    color: "from-red-500 via-orange-400 to-yellow-300",
  },
  {
    title: "Night pit exit",
    tag: "Track lights",
    color: "from-red-700 via-rose-500 to-zinc-200",
  },
  {
    title: "Piston Cup side sweep",
    tag: "Chrome flash",
    color: "from-yellow-300 via-red-500 to-black",
  },
  {
    title: "Thunder alley",
    tag: "Motion blur",
    color: "from-zinc-100 via-red-600 to-orange-500",
  },
  {
    title: "Finish line flare",
    tag: "Victory lap",
    color: "from-orange-300 via-red-500 to-amber-200",
  },
];

const buildTabs = {
  exterior: {
    label: "Exterior",
    title: "A red lacquer shell built for showtime speed.",
    copy: "Layered reflections, race scars, lightning decals, and a grin that reads from the grandstands before the flag even drops.",
    stat: "95",
  },
  interior: {
    label: "Interior",
    title: "A cockpit tuned around instinct and spectacle.",
    copy: "Low-slung controls, telemetry pulses, warm instrument glow, and a driver-first rhythm that keeps every decision close.",
    stat: "03",
  },
  engine: {
    label: "Engine",
    title: "High-compression thunder with clean race manners.",
    copy: "The V8 note is all confidence: quick to spool, eager on exit, and dramatic enough to shake light across the bodywork.",
    stat: "750",
  },
  garage: {
    label: "Garage",
    title: "Crew energy, polished tools, and final-lap ritual.",
    copy: "Every panel, tire, and sponsor mark gets checked under burgundy light before the doors open to the speedway.",
    stat: "07",
  },
};

const specs = [
  ["Body", "Carbon-reinforced race shell", "01"],
  ["Engine", "High-output V8", "02"],
  ["Top speed", "200 MPH+", "03"],
  ["Sprint", "0-60 in 3.2s", "04"],
  ["Horsepower", "750 HP", "05"],
];

const records = [
  "Rookie season disruption",
  "Radiator Springs comeback",
  "World Grand Prix contender",
  "Rust-eze legacy run",
  "Seven Piston Cups",
];

function McQueenCar({ hero = false }: { hero?: boolean }) {
  return (
    <div
      className={hero ? "mcq-car mcq-car-hero" : "mcq-car"}
      aria-hidden="true"
    >
      <div className="mcq-car-shadow" />
      <div className="mcq-car-body">
        <div className="mcq-shine" />
        <div className="mcq-window">
          <span />
          <span />
        </div>
        <div className="mcq-eye mcq-eye-left" />
        <div className="mcq-eye mcq-eye-right" />
        <div className="mcq-smile" />
        <div className="mcq-bolt">95</div>
        <div className="mcq-headlight mcq-headlight-left" />
        <div className="mcq-headlight mcq-headlight-right" />
      </div>
      <div className="mcq-wheel mcq-wheel-front" />
      <div className="mcq-wheel mcq-wheel-back" />
    </div>
  );
}

function EngineModel() {
  return (
    <div className="engine-model" aria-hidden="true">
      <div className="engine-core" />
      <div className="engine-block engine-block-a" />
      <div className="engine-block engine-block-b" />
      <div className="engine-pipe engine-pipe-a" />
      <div className="engine-pipe engine-pipe-b" />
      <div className="engine-pipe engine-pipe-c" />
      <div className="engine-glow" />
    </div>
  );
}

function MagneticButton({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 18 });
  const sy = useSpring(y, { stiffness: 220, damping: 18 });

  return (
    <motion.button
      ref={ref}
      type="button"
      className={`mcq-button ${className}`}
      style={{ x: sx, y: sy }}
      onMouseMove={(event) => {
        const bounds = ref.current?.getBoundingClientRect();
        if (!bounds) return;
        x.set((event.clientX - bounds.left - bounds.width / 2) * 0.16);
        y.set((event.clientY - bounds.top - bounds.height / 2) * 0.22);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.button>
  );
}

function CursorLight() {
  const [position, setPosition] = useState({ x: -200, y: -200 });

  useEffect(() => {
    const move = (event: MouseEvent) => {
      setPosition({ x: event.clientX, y: event.clientY });
      document.documentElement.style.setProperty("--mx", `${event.clientX}px`);
      document.documentElement.style.setProperty("--my", `${event.clientY}px`);
    };
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);

  return (
    <motion.div
      className="mcq-cursor-light"
      animate={{ x: position.x - 140, y: position.y - 140 }}
      transition={{ type: "spring", stiffness: 110, damping: 28, mass: 0.45 }}
    />
  );
}

function LoadingScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 1900);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          className="mcq-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04, filter: "blur(14px)" }}
          transition={{ duration: 0.7, ease: [0.7, 0, 0.2, 1] }}
        >
          <motion.div
            className="loader-speed"
            initial={{ rotate: -90 }}
            animate={{ rotate: 260 }}
            transition={{ duration: 1.6, ease: [0.2, 0.8, 0.2, 1] }}
          />
          <div className="loader-mark">
            <Zap size={34} />
            <span>Ignition</span>
          </div>
          <motion.div
            className="loader-percent"
            initial={{ width: "8%" }}
            animate={{ width: "100%" }}
            transition={{ duration: 1.65 }}
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export default function McQueenPage() {
  const [activeTab, setActiveTab] =
    useState<keyof typeof buildTabs>("exterior");
  const [soundOn, setSoundOn] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: mainRef });
  const heroY = useTransform(scrollYProgress, [0, 0.22], [0, -120]);
  const heroScale = useTransform(scrollYProgress, [0, 0.2], [1, 0.92]);
  const activeData = buildTabs[activeTab];

  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) return;

    const lenis = new Lenis({
      duration: 1.18,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.1,
    });

    const raf = (time: number) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    const frame = requestAnimationFrame(raf);

    const context = gsap.context(() => {
      gsap.to(".mcq-gsap-streak", {
        xPercent: 160,
        opacity: 0.85,
        duration: 2.4,
        ease: "power3.inOut",
        repeat: -1,
        repeatDelay: 1.1,
      });

      gsap.to(".mcq-orbit-ring", {
        rotate: 360,
        duration: 18,
        ease: "none",
        repeat: -1,
      });
    }, mainRef);

    return () => {
      cancelAnimationFrame(frame);
      context.revert();
      lenis.destroy();
    };
  }, []);

  const particles = useMemo(
    () =>
      Array.from({ length: 34 }, (_, index) => ({
        left: `${(index * 23) % 100}%`,
        delay: `${(index % 9) * 0.4}s`,
        duration: `${7 + (index % 6)}s`,
      })),
    [],
  );

  return (
    <main ref={mainRef} className="mcq-page">
      <LoadingScreen />
      <CursorLight />
      <div className="mcq-noise" />
      <div className="mcq-vignette" />
      <div className="mcq-particles" aria-hidden="true">
        {particles.map((particle, index) => (
          <span
            key={index}
            style={{
              left: particle.left,
              animationDelay: particle.delay,
              animationDuration: particle.duration,
            }}
          />
        ))}
      </div>

      <nav className="mcq-nav" aria-label="Lightning McQueen sections">
        <a
          className="mcq-logo"
          href="#world"
          aria-label="Lightning McQueen home"
        >
          <Zap size={18} />
          <span>McQueen</span>
        </a>
        <div className="mcq-nav-links">
          {navItems.map((item) => (
            <a key={item} href={`#${item.toLowerCase()}`}>
              {item}
            </a>
          ))}
        </div>
        <button
          className="mcq-icon-button"
          type="button"
          aria-label={
            soundOn ? "Pause engine ambience" : "Play engine ambience"
          }
          onClick={() => setSoundOn((value) => !value)}
        >
          {soundOn ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button
          className="mcq-icon-button mcq-menu"
          type="button"
          aria-label="Open menu"
        >
          <Menu size={17} />
        </button>
      </nav>

      <section id="world" className="mcq-section hero-section">
        <motion.div
          className="hero-content"
          style={{ y: heroY, scale: heroScale }}
        >
          <motion.p
            className="section-kicker"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 2, duration: 0.7 }}
          >
            Rust-eze Racing presents
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, clipPath: "inset(0 100% 0 0)" }}
            animate={{ opacity: 1, clipPath: "inset(0 0% 0 0)" }}
            transition={{ delay: 2.12, duration: 0.95, ease: [0.7, 0, 0.2, 1] }}
          >
            Lightning
            <span>McQueen</span>
          </motion.h1>
          <motion.p
            className="hero-copy"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 2.28, duration: 0.75 }}
          >
            A cinematic launch site for the red racer who turned speed, heart,
            and a little Route 66 dust into legend.
          </motion.p>
          <motion.div
            className="hero-actions"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 2.45, duration: 0.6 }}
          >
            <MagneticButton>
              Explore the machine <ArrowRight size={17} />
            </MagneticButton>
            <button
              className="mcq-audio"
              type="button"
              onClick={() => setSoundOn((value) => !value)}
              aria-pressed={soundOn}
            >
              <Volume2 size={16} />
              {soundOn ? "Engine armed" : "Sound off"}
            </button>
          </motion.div>
        </motion.div>
        <motion.div
          className="hero-car-wrap"
          initial={{ opacity: 0, x: 180, rotate: -8, filter: "blur(18px)" }}
          animate={{ opacity: 1, x: 0, rotate: 0, filter: "blur(0px)" }}
          transition={{ delay: 2.05, duration: 1.05, ease: [0.19, 1, 0.22, 1] }}
        >
          <div className="hero-number">95</div>
          <div className="mcq-orbit-ring" />
          <McQueenCar hero />
          <div className="mcq-gsap-streak" />
          <div className="light-sweep" />
          <div className="smoke smoke-a" />
          <div className="smoke smoke-b" />
        </motion.div>
        <aside className="hero-telemetry" aria-label="Race telemetry">
          <span>200 MPH+</span>
          <span>750 HP</span>
          <span>7 Cups</span>
        </aside>
      </section>

      <section id="gallery" className="mcq-section gallery-section">
        <div className="section-heading">
          <p className="section-kicker">Visual archive</p>
          <h2>Gallery</h2>
          <div className="gallery-controls" aria-hidden="true">
            <ChevronLeft size={18} />
            <span>01 / 05</span>
            <ChevronRight size={18} />
          </div>
        </div>
        <div className="gallery-track">
          {gallery.map((item, index) => (
            <motion.article
              className="gallery-card"
              key={item.title}
              initial={{ opacity: 0, y: 60, rotateX: 18 }}
              whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ delay: index * 0.08, duration: 0.7 }}
              whileHover={{ y: -12, rotate: index % 2 ? 2 : -2, scale: 1.04 }}
            >
              <div className={`gallery-image bg-gradient-to-br ${item.color}`}>
                <McQueenCar />
                <span className="gallery-flare" />
              </div>
              <div className="gallery-meta">
                <span>{item.tag}</span>
                <strong>{item.title}</strong>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      <section id="exterior" className="mcq-section build-section">
        <div className="build-tabs" role="tablist" aria-label="McQueen details">
          {(Object.keys(buildTabs) as Array<keyof typeof buildTabs>).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab)}
              >
                {buildTabs[tab].label}
              </button>
            ),
          )}
        </div>
        <div className="build-grid">
          <motion.div
            className="build-car"
            animate={{
              rotateY:
                activeTab === "interior" ? -10 : activeTab === "garage" ? 9 : 0,
            }}
            transition={{ type: "spring", stiffness: 110, damping: 18 }}
          >
            <McQueenCar hero />
            <div className="turntable" />
          </motion.div>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              className="build-copy"
              initial={{ opacity: 0, y: 24, filter: "blur(12px)", scale: 0.98 }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)", scale: 1 }}
              exit={{ opacity: 0, y: -18, filter: "blur(12px)", scale: 0.98 }}
              transition={{ duration: 0.45 }}
            >
              <span className="build-stat">{activeData.stat}</span>
              <h2>{activeData.title}</h2>
              <p>{activeData.copy}</p>
              <MagneticButton className="mcq-button-small">
                Inspect layer <MousePointer2 size={15} />
              </MagneticButton>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      <section id="specs" className="mcq-section specs-section">
        <div className="specs-copy">
          <p className="section-kicker">Precision data</p>
          <h2>Specifications</h2>
          <div className="spec-list">
            {specs.map(([label, value, number], index) => (
              <motion.div
                className="spec-row"
                key={label}
                initial={{ opacity: 0, x: -32 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.45 }}
                transition={{ delay: index * 0.08 }}
              >
                <span>{label}</span>
                <strong>{value}</strong>
                <em>{number}</em>
              </motion.div>
            ))}
          </div>
        </div>
        <div className="engine-stage">
          <EngineModel />
          <div className="hotspot hotspot-a">Torque bloom</div>
          <div className="hotspot hotspot-b">Chrome intake</div>
        </div>
      </section>

      <section id="records" className="mcq-section records-section">
        <div className="record-visual">
          <div className="record-medal">
            <Trophy size={58} />
          </div>
          <McQueenCar />
        </div>
        <div className="records-copy">
          <p className="section-kicker">Legacy lap</p>
          <h2>Records</h2>
          <div className="cup-pill">
            <Trophy size={18} />7 Piston Cups
          </div>
          <div className="timeline">
            {records.map((record, index) => (
              <motion.div
                key={record}
                className="timeline-item"
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.09 }}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>{record}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="mcq-section register-section">
        <div className="register-copy">
          <p className="section-kicker">Pit lane access</p>
          <h2>Register</h2>
          <form
            className="mcq-form"
            onSubmit={(event) => {
              event.preventDefault();
              setSubmitted(true);
            }}
          >
            <label>
              <span>Your name</span>
              <input required name="name" autoComplete="name" />
            </label>
            <label>
              <span>Your pit crew ID</span>
              <input required name="crew" />
            </label>
            <button className="form-submit" type="submit">
              {submitted ? <Check size={17} /> : <Mail size={17} />}
              {submitted ? "Access confirmed" : "Sign up"}
            </button>
          </form>
          <p className="register-footnote">Email: mcqueen@rust-eze.race</p>
        </div>
        <div className="register-card">
          <div className="crew-photo">
            <McQueenCar />
            <div className="crew-avatar crew-a" />
            <div className="crew-avatar crew-b" />
            <div className="crew-avatar crew-c" />
          </div>
          <div className="crew-meta">
            <Headphones size={17} />
            Crew channel live
            <Sparkles size={17} />
          </div>
        </div>
      </section>
    </main>
  );
}
