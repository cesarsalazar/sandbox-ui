// The chart series colours, as CSS variables, for code that draws charts
// (d3, Recharts, SVG). They follow the theme, dark mode included, because
// they are var() references rather than hex values. Set them as a style or
// fill; libraries that parse colours themselves (d3.color) can't read them.
//
// Give series these in order, one each, and never cycle: a ninth series goes
// into "Other". A series keeps its colour when a filter hides the others.
export const chartColors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
] as const;
