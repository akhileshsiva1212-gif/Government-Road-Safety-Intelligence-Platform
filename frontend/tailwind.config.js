/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        nexa: {
          bg: '#06030f', // deep indigo-black base (lets the synthwave backdrop glow through)
          panel: 'rgba(255,255,255,0.04)',
          line: 'rgba(255,255,255,0.10)',
          ok: '#34d399',
          warn: '#fbbf24',
          crit: '#fb7185',
          accent: '#22d3ee', // electric cyan
          accent2: '#38bdf8', // sky blue
          accent3: '#a855f7', // violet
          accent4: '#f472b6', // neon pink
        },
        // GRSIP platform palette — "Government Navy" — deep blue-black command centre
        gov: {
          bg: '#060C18',        // deep navy black
          surface: '#0A1628',   // navy surface
          panel: '#0D1B30',     // card panel
          raised: '#112240',    // hover raised
          line: 'rgba(99,132,199,0.18)',
          text: '#F0F4FF',      // cool white
          muted: '#C7D2E8',     // muted text
          faint: '#6B7BA4',     // faint labels
          accent: '#3B82F6',    // government blue
          accentSoft: 'rgba(59,130,246,0.16)',
          ai: '#34D399',
          aiSoft: 'rgba(52,211,153,0.14)',
          cyan: '#22d3ee',
          ok: '#22c55e',
          warn: '#F59E0B',
          orange: '#f97316',
          crit: '#DC2626',
        },
        // Blue ramp maps text-blue-* utilities to the government blue palette
        blue: {
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
          900: '#1E3A8A',
        },
      },
      borderRadius: {
        '2.5xl': '1.25rem',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(255,255,255,0.05), 0 18px 50px -12px rgba(0,0,0,0.8)',
        'glow-ok': '0 0 40px -8px rgba(52,211,153,0.45)',
        'glow-warn': '0 0 40px -8px rgba(251,191,36,0.5)',
        'glow-crit': '0 0 48px -6px rgba(251,113,133,0.6)',
        'glow-accent': '0 0 40px -8px rgba(245,166,35,0.5)',
        'glow-violet': '0 0 40px -8px rgba(168,85,247,0.5)',
        // Layered 3D elevation for tactile card surfaces
        depth:
          'inset 0 1px 0 0 rgba(255,255,255,0.1), inset 0 -2px 0 0 rgba(0,0,0,0.4), 0 6px 20px -8px rgba(0,0,0,0.7), 0 2px 8px -4px rgba(0,0,0,0.5)',
        'depth-hover':
          'inset 0 1px 0 0 rgba(255,255,255,0.15), inset 0 -2px 0 0 rgba(0,0,0,0.45), 0 12px 36px -10px rgba(0,0,0,0.8), 0 0 24px -8px rgba(245,166,35,0.35)',
        'inset-tile':
          'inset 0 1px 0 0 rgba(255,255,255,0.06), inset 0 -3px 6px 0 rgba(0,0,0,0.5)',
      },
      keyframes: {
        pulseSoft: {
          '0%,100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
        floatIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(14px) scale(0.985)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-700px 0' },
          '100%': { backgroundPosition: '700px 0' },
        },
        sheen: {
          '0%': { transform: 'translateX(-120%)' },
          '60%,100%': { transform: 'translateX(220%)' },
        },
        ringPulse: {
          '0%,100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '0.15', transform: 'scale(1.06)' },
        },
      },
      animation: {
        'pulse-soft': 'pulseSoft 1.6s ease-in-out infinite',
        'float-in': 'floatIn 0.35s ease-out both',
        rise: 'rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 2.4s linear infinite',
        sheen: 'sheen 5s ease-in-out infinite',
        'ring-pulse': 'ringPulse 2.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
