/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'moed-indigo': '#4C1D95',    // Violet foncé pour le header
        'moed-lavender': '#F5F3FF',  // Fond clair
        'moed-green': '#10B981',     // Vert pour les boutons et validations
        'moed-card': '#5B21B6',      // Violet intermédiaire pour les cartes
      }
    },
  },
  plugins: [],
}