/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          900: '#1e3a8a',
        },
        brand: {
          dark: '#0f172a',
          navy: '#1e293b',
          blue: '#2563eb',
          green: '#16a34a',
          light: '#f8fafc',
        },
        // Theme-aware surface tokens — one variable flip (see globals.css)
        // covers both light and dark instead of a `dark:` class per element.
        canvas:      'var(--canvas)',
        surface:     'var(--surface)',
        'surface-2': 'var(--surface-2)',
        'surface-3': 'var(--surface-3)',
        ink:         'var(--ink)',
        'ink-muted': 'var(--ink-muted)',
        line:        'var(--line)',
        'line-2':    'var(--line-2)',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px rgba(15, 23, 42, 0.06)',
        card: '0 8px 30px rgba(37, 99, 235, 0.12)',
        glow: '0 10px 30px rgba(37, 99, 235, 0.35)',
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
      },
    },
  },
  plugins: [],
};
