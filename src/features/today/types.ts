export type NextAction = {
  title: string;
  reason: string;
  duration: string;
  impact: string;
  window: string;
};

export type MorningBrief = {
  lines: string[];
  updatedAt: string;
};

export type Priority = {
  id: string;
  title: string;
  estimate: string;
  source: string;
};

export type ScheduleItem = {
  id: string;
  time: string;
  title: string;
  detail: string;
  type: "event" | "focus";
};

export type Weather = {
  temperature: string;
  condition: string;
  note: string;
};

export type QuickAction = {
  label: string;
  icon: "plan" | "add" | "focus" | "ask";
};

export type Momentum = {
  summary: string;
  note: string;
  progress: number;
};

export type TodayData = {
  nextAction: NextAction;
  morningBrief: MorningBrief;
  priorities: Priority[];
  schedule: ScheduleItem[];
  weather: Weather;
  quickActions: QuickAction[];
  momentum: Momentum;
};
