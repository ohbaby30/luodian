import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0f172a",
        paper: "#f2f5ff",
        mist: "#e2e8f0",
        apricot: "#ec4899",
        cobalt: "#2563eb",
        moss: "#047857",
        slate: "#475569",
      },
      boxShadow: {
        paper: "4px 4px 0 #0f172a",
      },
    },
  },
  plugins: [],
};

export default config;
