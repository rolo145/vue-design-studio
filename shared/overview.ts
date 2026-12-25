export type RecentDesign = { name: string; screens: number; updatedAt: number };
export type RecentCanvas = { path: string; round: string; updatedAt: number };
export type HomeData = { project: string; designs: RecentDesign[]; recent: RecentCanvas[] };
export type SystemOverview = {
  components: number;
  documented: number;
  usedIn: { folder: string; screens: number }[];
};
