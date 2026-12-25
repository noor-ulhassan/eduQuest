import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useScroll, useTransform } from "motion/react";
import HeroSection from "./components/HeroSection";
import FeaturesSection from "./components/FeaturesSection";
import UserStats from "@/components/user/UserStatus";
import Streak from "./components/streak";
import DraggableCards from "./components/draggableCards";
import AchievementsCard from "./components/AchievementsCard";
// import BadgesCard from "./components/BadgesCard"; // Temporarily hidden for viva
import CompetitionStats from "./components/CompetitionStats";
import DailyQuests from "./components/DailyQuests";
import DailyGoal from "./components/DailyGoal";
import DivisionCard from "./components/DivisionCard";
import Gems from "@/components/gamification/Gems";
import ShopDialog from "@/components/gamification/ShopDialog";
import WeekResultDialog from "@/components/gamification/WeekResultDialog";
import { useOverview } from "@/features/gamification/useGamification";
import { toast } from "sonner";
import { DottedGlowBackground } from "@/components/ui/dotted-glow-background";
import { GoogleGeminiEffect } from "@/components/ui/google-gemini-effect";
import { InfiniteMovingCards } from "@/components/ui/infinite-moving-cards";
import { MacbookScroll } from "@/components/ui/macbook-scroll";
import { StickyScroll } from "@/components/ui/sticky-scroll-reveal";
import SmartSuggestion from "./components/SmartSuggestion";

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

const QUOTES = [
  {
    quote: "No cap, consistency hits different fr. Show up daily or stay mid.",
    name: "The Daily Grind",
    title: "Mindset",
  },
  {
    quote: "Main character energy means solving what others choose to skip.",
    name: "EduQuest Dev",
    title: "Challenge Accepted",
  },
  {
    quote: "Skill issue? Touch grass. Then come back and touch code.",
    name: "Reality Check",
    title: "Debugging Life",
  },
  {
    quote:
      "Built different means literally built through 1000 problems, no shortcuts.",
    name: "Hustle Mode",
    title: "XP Farm",
  },
  {
    quote:
      "The algorithm doesn't care about your excuses, bestie. It only sees results.",
    name: "Code Truth",
    title: "Brutal Honesty",
  },
  {
    quote:
      "Slay the bug, not the vibe. Your code should go full send every time.",
    name: "Debug Mode",
    title: "Dev Life",
  },
  {
    quote:
      "Lowkey grinding > loudly quitting. Let the leaderboard do the talking.",
    name: "Silent Achiever",
    title: "The Long Game",
  },
  {
    quote: "Your future self is literally waiting for you to start rn. No cap.",
    name: "Time Capsule",
    title: "Future You",
  },
  {
    quote: "We don't gatekeep knowledge here — we gatekeep mediocrity. Period.",
    name: "EduQuest",
    title: "Community Code",
  },
  {
    quote: "Being mid is temporary, skill is forever. Just keep shipping fr.",
    name: "Growth Arc",
    title: "Dev Wisdom",
  },
];

const HomePage = () => {
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const greeting = useMemo(getGreeting, []);
  const firstName = user?.name?.split(" ")[0] || "there";
  const { data: overview } = useOverview();
  const [shopOpen, setShopOpen] = useState(false);

  // Quests finished before a reset but never collected are paid automatically
  const carried = overview?.carried;
  useEffect(() => {
    if (!carried) return;
    toast.success(`Collected ${carried.xp} XP from ${carried.count === 1 ? "a quest" : `${carried.count} quests`} you finished earlier.`);
  }, [carried]);

  const geminiRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: geminiRef,
    offset: ["start start", "end start"],
  });
  const pathLengths = [
    useTransform(scrollYProgress, [0, 0.8], [0.2, 1.2]),
    useTransform(scrollYProgress, [0, 0.8], [0.15, 1.2]),
    useTransform(scrollYProgress, [0, 0.8], [0.1, 1.2]),
    useTransform(scrollYProgress, [0, 0.8], [0.05, 1.2]),
    useTransform(scrollYProgress, [0, 0.8], [0, 1.2]),
  ];

  return (
    <div className={`min-h-screen ${user ? "dark bg-[#0f0f0f]" : "bg-white"}`}>
      {user ? (
        <main className="relative flex-grow w-full pb-12 sm:pb-16 overflow-hidden">
          {/* Aceternity animated dot-glow background */}
          <DottedGlowBackground
            color="rgba(255,255,255,0.45)"
            glowColor="rgba(63,72,239,0.95)"
            gap={28}
            radius={1.5}
            opacity={0.55}
            speedMin={0.3}
            speedMax={0.9}
            speedScale={0.85}
          />
          {/* Radial glow — top-centre */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse 70% 45% at 50% 0%, rgba(63,72,239,0.14) 0%, transparent 70%)",
            }}
          />
          {/* Greeting */}
          <div className="relative z-10 max-w-[1350px] mx-auto px-4 sm:px-6 pt-4 pb-1 mb-5 flex items-center justify-between gap-4">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-metallic">
              {greeting},{" "}
              <span className="text-metallic-orange font-extrabold">
                {firstName}
              </span>
            </h1>
            <button
              onClick={() => setShopOpen(true)}
              aria-label="Open the gem shop"
              className="shrink-0 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-4 py-1.5 text-sm transition-colors hover:bg-cyan-300/20"
            >
              <Gems amount={user.gems || 0} />
            </button>
          </div>
          <ShopDialog open={shopOpen} onOpenChange={setShopOpen} overview={overview} />
          <WeekResultDialog result={overview?.lastWeek} />

          {/* Stats + Cards: three columns only once they actually fit; between
              phones and that, the course card sits above the two side columns */}
          <div className="relative z-10 max-w-[1350px] mx-auto flex flex-col md:flex-row md:flex-wrap min-[1360px]:flex-nowrap items-center md:items-start justify-center gap-6 lg:gap-8 px-4 sm:px-6 mt-3">
            {/* Left Column */}
            <div className="w-full md:w-[340px] flex flex-col gap-6 items-center lg:items-start shrink-0">
              <div className="w-full max-w-[340px] space-y-4">
                <UserStats />
                <DailyGoal />
                <Streak onOpenShop={() => setShopOpen(true)} />
                <DivisionCard />
              </div>
            </div>

            {/* Center Column */}
            <div className="w-full md:order-first min-[1360px]:order-none min-[1360px]:w-auto flex justify-center overflow-x-hidden shrink-0">
              <DraggableCards />
            </div>

            {/* Right Column */}
            <div className="w-full md:w-[340px] flex flex-col gap-6 items-center lg:items-start shrink-0">
              <div className="w-full max-w-[340px] space-y-4">
                <AchievementsCard />
                <SmartSuggestion />
              </div>
            </div>
          </div>

          {/* Daily & Weekly Quests */}
          <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 mt-8">
            <DailyQuests />
          </div>
          {/* Competition Stats */}

          {/* Hall of Fame */}
        </main>
      ) : (
        <>
          <HeroSection />

          {/* MacBook Scroll — product showcase */}
          <div className="bg-[#171717] overflow-hidden">
            <MacbookScroll
              title={
                <span className="text-white font-inter font-bold text-3xl md:text-4xl leading-snug">
                  Code. Test. Submit.{" "}
                  <span className="text-orange-400">All in the browser.</span>
                </span>
              }
              src="/terminal.avif"
              showGradient={false}
            />
          </div>

          {/* Google Gemini Effect — scroll-driven path animation */}
          <div
            ref={geminiRef}
            className="h-[400vh] bg-[#171717] relative overflow-clip"
          >
            <GoogleGeminiEffect
              pathLengths={pathLengths}
              className=""
              titleClassName="font-inter text-metallic text-xl md:text-6xl"
              descriptionClassName="font-inter text-metallic text-sm md:text-2xl"
              title="Stop Watching. Start Building."
              description="EduQuest turns passive study into active mastery. Escape the 10-hour tutorial trap and build real-world skills through an immersive, interactive coding environment. Compete on global leaderboards, get live feedback, and prove your expertise."
              buttonText="Start for Free →"
              onButtonClick={() => navigate("/signup")}
            />
          </div>

          {/* Features */}
          <div className="bg-[#171717]">
            <FeaturesSection />
          </div>
          {/* Infinite Moving Cards — Gen-Z motivational quotes */}
          <div className="dark bg-[#0f0f0f] py-14 overflow-hidden">
            <p className="text-center text-zinc-600 text-[10px] font-bold uppercase tracking-widest mb-8">
              What the grind sounds like
            </p>
            <InfiniteMovingCards items={QUOTES} direction="left" speed="slow" />
          </div>

          {/* Sticky Scroll Reveal — deep feature showcase */}
          <div className="bg-[#0f0f0f] py-20 px-4 sm:px-8">
            <div className="max-w-5xl mx-auto mb-12 text-center">
              <p className="text-[10px] font-inter font-bold uppercase tracking-widest text-metallic-orange mb-3">
                How It Works
              </p>
              <h2 className="text-3xl sm:text-4xl font-inter font-bold text-metallic leading-tight">
                From zero to leaderboard.
                <br />
                <span className="text-metallic-orange">
                  One problem at a time.
                </span>
              </h2>
            </div>
            <div className="max-w-5xl mx-auto">
              <StickyScroll
                content={[
                  {
                    title: "Pick your weapon.",
                    description:
                      "Choose from 9 languages — Python, JavaScript, Java, C, C++, TypeScript, React, HTML, CSS. Every environment is pre-configured. No setup. No npm install. Just code.",
                    badge: "Step 01 — Environment",
                    content: (
                      <div className="flex flex-col items-center justify-center h-full gap-3 p-6">
                        {[
                          "Python",
                          "JavaScript",
                          "Java",
                          "C++",
                          "TypeScript",
                          "React",
                        ].map((lang, i) => (
                          <div
                            key={lang}
                            className="w-full flex items-center justify-between px-4 py-2 rounded-lg bg-white/5 border border-white/8"
                          >
                            <span className="font-inter text-sm font-semibold text-metallic">
                              {lang}
                            </span>
                            <span className="text-[10px] font-inter text-metallic-orange uppercase tracking-widest">
                              {i < 3 ? "Available" : "+ More"}
                            </span>
                          </div>
                        ))}
                      </div>
                    ),
                  },
                  {
                    title: "Solve. Not watch.",
                    description:
                      "Real challenges. Real test cases. The editor runs your code against hidden inputs and tells you exactly what failed. Fix it. Resubmit. Repeat. That's how you actually improve.",
                    badge: "Step 02 — Practice",
                    content: (
                      <div className="flex flex-col justify-center h-full p-6 gap-4">
                        <div className="bg-black/40 rounded-lg p-4 font-mono text-xs text-green-400 border border-green-500/20">
                          <p className="text-zinc-500 mb-1">
                            {"// Your solution"}
                          </p>
                          <p>{"def two_sum(nums, target):"}</p>
                          <p className="pl-4">{"seen = {}"}</p>
                          <p className="pl-4">
                            {"for i, n in enumerate(nums):"}
                          </p>
                          <p className="pl-8 text-orange-400">{"..."}</p>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-inter">
                          <span className="w-2 h-2 rounded-full bg-green-400"></span>
                          <span className="text-green-400 font-semibold">
                            3/3 test cases passed
                          </span>
                        </div>
                      </div>
                    ),
                  },
                  {
                    title: "Rank up. Stand out.",
                    description:
                      "Every solved challenge earns XP. XP builds rank. Rank unlocks harder problems. The ladder goes: Bronze → Silver → Gold → Grandmaster. Each tier is a proof of skill, not time spent.",
                    badge: "Step 03 — Rank",
                    content: (
                      <div className="flex flex-col justify-center h-full p-6 gap-4">
                        {[
                          ["Grandmaster", "#f97316", "95%"],
                          ["Gold", "#eab308", "72%"],
                          ["Silver", "#94a3b8", "48%"],
                          ["Bronze", "#b45309", "25%"],
                        ].map(([tier, color, w]) => (
                          <div key={tier}>
                            <div className="flex justify-between mb-1">
                              <span
                                className="text-xs font-inter font-bold"
                                style={{ color }}
                              >
                                {tier}
                              </span>
                              <span className="text-xs font-inter text-zinc-500">
                                {w}
                              </span>
                            </div>
                            <div className="w-full bg-white/5 rounded-full h-1.5">
                              <div
                                className="h-1.5 rounded-full"
                                style={{ width: w, background: color }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ),
                  },
                  {
                    title: "Compete. Dominate.",
                    description:
                      "Enter a live room with a code and face another developer head-to-head. Same problem, same timer. First to pass all test cases wins. Voice chat included. No excuses.",
                    badge: "Step 04 — Compete",
                    content: (
                      <div className="flex flex-col justify-center h-full p-6 gap-5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-inter text-zinc-400">
                            Live Match
                          </span>
                          <span className="flex items-center gap-1.5 text-xs font-inter font-bold text-orange-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse"></span>
                            04:12
                          </span>
                        </div>
                        {[
                          ["You", 75, "bg-orange-500"],
                          ["Opponent", 43, "bg-blue-500"],
                        ].map(([name, pct, cls]) => (
                          <div key={name}>
                            <div className="flex justify-between text-xs font-inter mb-1">
                              <span className="text-metallic">{name}</span>
                              <span className="text-zinc-500">{pct}%</span>
                            </div>
                            <div className="w-full bg-white/5 rounded-full h-2">
                              <div
                                className={`${cls} h-2 rounded-full transition-all duration-700`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                        <p className="text-[10px] font-inter text-metallic-orange uppercase tracking-widest">
                          You&apos;re ahead — close it out.
                        </p>
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default HomePage;
