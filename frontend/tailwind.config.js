/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // AgentPay Hub brand colors
        'brand-dark': '#0A0A1A',
        'brand-navy': '#12122A',
        'brand-card': '#1A1A3A',
        'brand-border': '#2A2A4A',
        'brand-cyan': '#00C8FF',
        'brand-purple': '#9B59FF',
        'brand-green': '#00FF88',
        'brand-pink': '#FF59B3',
        'brand-text': '#E0E0FF',
        'brand-muted': '#8892AA',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      animation: {
        'pulse-glow': 'pulse-glow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-up': 'slide-up 0.3s ease-out',
      },
      keyframes: {
        'pulse-glow': {
          '0%, 100%': { opacity: 1, boxShadow: '0 0 20px rgba(0, 200, 255, 0.5)' },
          '50%': { opacity: 0.8, boxShadow: '0 0 10px rgba(0, 200, 255, 0.3)' },
        },
        'slide-up': {
          '0%': { transform: 'translateY(10px)', opacity: 0 },
          '100%': { transform: 'translateY(0)', opacity: 1 },
        },
      },
    },
  },
  plugins: [],
};
