/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        felt: {
          950: '#05110e',
          900: '#071a15',
          800: '#0b2a22',
          700: '#10392e',
        },
        ink: {
          950: '#070b0a',
          900: '#0c1311',
          800: '#121d1a',
          700: '#1a2a25',
        },
        gold: {
          300: '#f4d58d',
          400: '#eec168',
          500: '#e2a83e',
        },
      },
      boxShadow: {
        'felt': 'inset 0 1px 0 rgba(255,255,255,0.06), 0 24px 60px -24px rgba(0,0,0,0.8)',
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"Microsoft YaHei"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'actor-breathe': {
          '0%, 100%': {
            boxShadow: '0 0 0 1px rgba(238, 193, 104, 0.75), 0 0 18px -2px rgba(226, 168, 62, 0.45)',
          },
          '50%': {
            boxShadow: '0 0 0 2px rgba(244, 213, 141, 0.95), 0 0 30px 2px rgba(226, 168, 62, 0.7)',
          },
        },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
      },
      animation: {
        'actor-breathe': 'actor-breathe 1.8s ease-in-out infinite',
        'fade-up': 'fade-up 0.22s ease-out both',
        'pulse-soft': 'pulse-soft 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
