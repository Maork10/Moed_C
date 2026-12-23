/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Rubik Variable"', 'system-ui', 'sans-serif'] },
      colors: {
        night: '#1B0938', // hero, text
        plum: '#35136B', // surfaces on night
        violet: '#5B2BD9', // actions on paper
        lilac: '#B79CFF', // real grades on night
        marker: '#D9FF4A', // highlighter: everything simulated or aimed at
        pen: '#D3212D', // the teacher's red pen: failed grades and errors
        line: '#E7DFFA', // notebook squares and separators
      },
    },
  },
  plugins: [],
}
