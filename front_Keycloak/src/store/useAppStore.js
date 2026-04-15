import { create } from 'zustand';

const useAppStore = create((set) => ({
  // Current authenticated user info
  currentUser: null,
  setCurrentUser: (user) => set({ currentUser: user }),

  // Villages selected in the solver form
  selectedVilles: [],
  setSelectedVilles: (villes) => set({ selectedVilles: villes }),
  toggleVille: (ville) =>
    set((state) => {
      const exists = state.selectedVilles.find((v) => v._id === ville._id);
      return {
        selectedVilles: exists
          ? state.selectedVilles.filter((v) => v._id !== ville._id)
          : [...state.selectedVilles, ville],
      };
    }),
  clearSelectedVilles: () => set({ selectedVilles: [] }),

  // Currently displayed route on the map
  activeRoute: null,
  setActiveRoute: (route) => set({ activeRoute: route }),
  clearActiveRoute: () => set({ activeRoute: null }),

  // Map settings
  mapCenter: [31.791, -7.092], // Centre Maroc
  mapZoom: 6,
  setMapCenter: (center, zoom) => set({ mapCenter: center, mapZoom: zoom ?? 9 }),

  // Sidebar open/close
  sidebarOpen: true,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (val) => set({ sidebarOpen: val }),
}));

export default useAppStore;
