import { create } from "zustand";

export type AppModule =
  | "today"
  | "tasks"
  | "ai"
  | "calendar"
  | "focus"
  | "knowledge"
  | "projects"
  | "finance"
  | "habits"
  | "health"
  | "memory"
  | "email"
  | "integrations";

export type AppPanel =
  "command" | "notifications" | "profile" | "settings" | "assistant" | null;

export type AppModal =
  "focus" | "ask" | "capture" | "calendar" | "create" | null;

type AppState = {
  activeModule: AppModule;
  activePanel: AppPanel;
  activeModal: AppModal;
  assistantDraft: string;
  taskComposerRequestId: number;
  query: string;
  selectedEmailId: string | null;
  theme: "light" | "dark";
  setActiveModule: (module: AppModule) => void;
  setAssistantDraft: (draft: string) => void;
  openPanel: (panel: Exclude<AppPanel, null>) => void;
  closePanel: () => void;
  togglePanel: (panel: Exclude<AppPanel, null>) => void;
  openModal: (modal: Exclude<AppModal, null>) => void;
  closeModal: () => void;
  requestTaskComposer: () => void;
  clearTaskComposerRequest: () => void;
  setQuery: (query: string) => void;
  setSelectedEmailId: (id: string | null) => void;
  setTheme: (theme: "light" | "dark") => void;
};

export const useAppStore = create<AppState>((set) => ({
  activeModule: "today",
  activePanel: null,
  activeModal: null,
  assistantDraft: "",
  taskComposerRequestId: 0,
  query: "",
  selectedEmailId: null,
  theme: "light",
  setActiveModule: (activeModule) =>
    set({ activeModule, activePanel: null, activeModal: null }),
  setAssistantDraft: (assistantDraft) => set({ assistantDraft }),
  openPanel: (activePanel) => set({ activePanel, activeModal: null }),
  closePanel: () => set({ activePanel: null }),
  togglePanel: (panel) =>
    set((state) => ({
      activePanel: state.activePanel === panel ? null : panel,
    })),
  openModal: (activeModal) => set({ activeModal, activePanel: null }),
  closeModal: () => set({ activeModal: null }),
  requestTaskComposer: () =>
    set((state) => ({
      activeModule: "tasks",
      activePanel: null,
      activeModal: null,
      taskComposerRequestId: state.taskComposerRequestId + 1,
    })),
  clearTaskComposerRequest: () => set({ taskComposerRequestId: 0 }),
  setQuery: (query) => set({ query }),
  setSelectedEmailId: (selectedEmailId) => set({ selectedEmailId }),
  setTheme: (theme) => set({ theme }),
}));
