import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F6F6F3",
        surface: "#FFFFFF",
        brand: {
          50: "#EAF4F0",
          100: "#D2E8E0",
          200: "#A6D2C2",
          500: "#1F6E58",
          600: "#195A48",
          700: "#154D3E",
          800: "#103D31",
          900: "#0B2E24",
          950: "#071F18",
        },
        flame: {
          50: "#FFF7ED",
          100: "#FFEDD5",
          200: "#FED7AA",
          400: "#FB923C",
          500: "#F97316",
          600: "#EA580C",
          700: "#C2410C",
          800: "#9A3412",
        },
        ink: {
          900: "#101816",
          700: "#34403D",
          500: "#66736F",
          400: "#97A39F",
        },
      },
      borderRadius: {
        "3xl": "1.5rem",
        "4xl": "1.75rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 36, 29, 0.04), 0 6px 18px rgba(15, 36, 29, 0.04)",
        pill: "0 2px 10px rgba(15, 36, 29, 0.06)",
        float: "0 10px 26px rgba(15, 55, 44, 0.16)",
        "flame-glow": "0 8px 24px rgba(234, 88, 12, 0.28)",
      },
      fontFamily: {
        sans: [
          "Plus Jakarta Sans",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "monospace",
        ],
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.96) translateY(6px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "fade-up": "fadeUp 0.28s cubic-bezier(0.22, 1, 0.36, 1) both",
        "scale-in": "scaleIn 0.2s cubic-bezier(0.22, 1, 0.36, 1) both",
        shimmer: "shimmer 1.5s infinite linear",
      },
    },
  },
  plugins: [],
};

export default config;
