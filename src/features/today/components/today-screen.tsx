"use client";

import { motion } from "framer-motion";

import { MorningBrief } from "@/features/today/components/morning-brief";
import { MomentumCard } from "@/features/today/components/momentum-card";
import { NextActionCard } from "@/features/today/components/next-action-card";
import { PriorityGrid } from "@/features/today/components/priority-grid";
import { QuickActions } from "@/features/today/components/quick-actions";
import { Schedule } from "@/features/today/components/schedule";
import { WeatherCard } from "@/features/today/components/weather-card";
import { todayMockData } from "@/features/today/mock-data";

const sectionAnimation = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

export function TodayScreen() {
  return (
    <motion.section
      aria-labelledby="today-heading"
      className="space-y-6"
      initial="hidden"
      animate="visible"
      transition={{ staggerChildren: 0.08, delayChildren: 0.12 }}
    >
      <div className="sr-only">
        <h1 id="today-heading">Today</h1>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <motion.div
          variants={sectionAnimation}
          transition={{ duration: 0.32, ease: "easeOut" }}
          className="xl:col-span-8"
        >
          <NextActionCard action={todayMockData.nextAction} />
        </motion.div>

        <motion.div
          variants={sectionAnimation}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="xl:col-span-4"
        >
          <MorningBrief brief={todayMockData.morningBrief} />
        </motion.div>
      </div>

      <motion.div
        variants={sectionAnimation}
        transition={{ duration: 0.3, ease: "easeOut" }}
      >
        <PriorityGrid priorities={todayMockData.priorities} />
      </motion.div>

      <div className="grid gap-6 xl:grid-cols-12">
        <motion.div
          variants={sectionAnimation}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="xl:col-span-8"
        >
          <Schedule schedule={todayMockData.schedule} />
        </motion.div>

        <motion.aside
          aria-label="Today supporting details"
          variants={sectionAnimation}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="space-y-4 xl:col-span-4"
        >
          <WeatherCard weather={todayMockData.weather} />
          <QuickActions actions={todayMockData.quickActions} />
          <MomentumCard momentum={todayMockData.momentum} />
        </motion.aside>
      </div>
    </motion.section>
  );
}
