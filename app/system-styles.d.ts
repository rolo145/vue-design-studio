// The design system's stylesheet (system/styles.css or .scss) as text, resolved in nuxt.config.ts.
// The preview pages put it into their own page only.
declare module "#system-styles-inline" {
  const css: string;
  export default css;
}
