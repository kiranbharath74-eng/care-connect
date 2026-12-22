/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Poppins', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        care: {
          navy: '#0a2540',
          royal: '#1d4ed8',
          cyan: '#06b6d4',
          teal: '#0d9488',
          emerald: '#10b981',
          ice: '#f0f9ff',
          lavender: '#eef2ff',
        },
      },
      boxShadow: {
        glass: '0 8px 32px rgba(10, 37, 64, 0.10)',
        card3d: '0 20px 45px -15px rgba(14, 116, 144, 0.22)',
      },
    },
  },
  plugins: [],
};
