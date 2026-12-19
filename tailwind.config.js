/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        mint: {
          50: '#F4FAF8',
          100: '#E6F4F1',
          200: '#CDEAE4',
          300: '#9DD6CB',
          500: '#5BB5A2',
          600: '#429B88',
        },
        coral: {
          50: '#FFF4F0',
          100: '#FFE5DC',
          200: '#FFC8B6',
          400: '#FF9073',
          500: '#FF7A59',
          600: '#E86140',
        },
        ink: {
          900: '#1F2937',
          600: '#4B5563',
          500: '#6B7280',
          400: '#9CA3AF',
        },
        pastel: {
          mint: '#E3F5EE',
          'mint-text': '#2A7A5E',
          sky: '#E4F1FB',
          'sky-text': '#2B6DA3',
          rose: '#FBE8EE',
          'rose-text': '#A84464',
          lavender: '#EEEAFD',
          'lavender-text': '#5D4DA8',
        },
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'SF Pro Rounded',
          'ui-rounded',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 4px 20px -4px rgba(31, 41, 55, 0.06), 0 1px 3px rgba(31, 41, 55, 0.04)',
        card: '0 2px 12px -2px rgba(31, 41, 55, 0.05), 0 0 1px rgba(31, 41, 55, 0.06)',
        nav: '0 10px 30px -6px rgba(31, 41, 55, 0.12), 0 2px 8px rgba(31, 41, 55, 0.06)',
        coral: '0 8px 20px -4px rgba(255, 122, 89, 0.45)',
      },
    },
  },
  plugins: [],
};
