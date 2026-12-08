/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Forest-green brand palette for E-Flora BC
        flora: {
          50: '#f0f7f1',
          100: '#dbeddd',
          500: '#3f8a4f',
          600: '#2f6f3d',
          700: '#255832',
          900: '#14301c',
        },
      },
    },
  },
  plugins: [],
};
