import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/context/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#090d16',
          900: '#0f1624',
          850: '#141d2f',
          800: '#1a253a',
          700: '#24324c',
        },
      },
    },
  },
  plugins: [],
};

export default config;
