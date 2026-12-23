/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Heebo Variable"', 'system-ui', 'sans-serif'] },
      colors: {
        'moed-indigo': '#4C1D95',
        'moed-card': '#5B21B6',
        'moed-lavender': '#F5F3FF',
        'moed-green': '#047857',
      },
    },
  },
  plugins: [],
}
