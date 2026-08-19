import { create } from "zustand";

type SidebarState = {
  isCollapsed: boolean;
  setCollapsed: (isCollapsed: boolean) => void;
};

export const useSidebarStore = create<SidebarState>((set) => ({
  isCollapsed: false,
  setCollapsed: (isCollapsed) => set({ isCollapsed }),
}));
