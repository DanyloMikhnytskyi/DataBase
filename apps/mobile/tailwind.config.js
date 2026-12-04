/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#00664F',    // Фірмовий темно-зелений TGTG
          dark: '#004D3C',       // Глибокий смарагдовий
          light: '#E6F0ED',      // Світло-м'ятний фон
          accent: '#EB6D53',     // Коралово-помаранчевий (бейджі цін та знижок)
          cream: '#F8F5E9',      // Теплий кремовий
          card: '#FFFFFF',
          text: '#111827',
          subtext: '#6B7280',
        },
      },
    },
  },
  plugins: [],
};
