// A screen lists its states with defineOptions({ states: ["Default", "Error"] }) and gets the one shown as its
// `state` prop; the studio shows them as a switch above the frame.
export {};

declare module "vue" {
  interface ComponentCustomOptions {
    states?: string[];
  }
}
