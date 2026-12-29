import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        nest: {
          bg: "var(--bg)",
          paper: "var(--paper)",
          surface: "var(--surface)",
          text: "var(--text)",
          muted: "var(--muted)",
          line: "var(--line)",
          accent: "var(--accent)",
          green: "var(--green)",
          blue: "var(--blue)",
          rose: "var(--rose)",
          amber: "var(--amber)",
          lilac: "var(--lilac)",
        },
      },
      borderRadius: {
        nest: "var(--radius)",
      },
    },
  },
  plugins: [],
};

export default config;
