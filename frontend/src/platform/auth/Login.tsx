import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'

const DEMO_ACCOUNTS = [
  { username: 'admin',    role: 'System Administrator' },
  { username: 'officer',  role: 'Department Officer' },
  { username: 'engineer', role: 'Engineer' },
  { username: 'operator', role: 'Operator' },
  { username: 'viewer',   role: 'Viewer' },
]

const HIGHLIGHTS = [
  { icon: 'M12 5c5 0 9 4 10 7-1 3-5 7-10 7S3 15 2 12c1-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', title: 'AI Road Monitoring', desc: 'Computer-vision surveillance across the entire road network' },
  { icon: 'M12 3l8 4v5c0 4.6-3.2 8.4-8 9-4.8-.6-8-4.4-8-9V7l8-4z', title: 'Accident Prevention', desc: 'In-vehicle drowsiness, distraction & collision intelligence' },
  { icon: 'M12 3a9 9 0 1 0 9 9h-9V3z', title: 'Government Decision Support', desc: 'Risk scores, black spots and AI-prioritized actions' },
  { icon: 'M12 2 3 14h7l-1 8 9-12h-7l1-8z', title: 'Emergency Response', desc: 'Live dispatch coordination with hospitals, police & fire' },
  { icon: 'M3 21V8l7-5 7 5v13h-4v-6H7v6H3z M17 21h4v-9l-4-3v12z', title: 'Transportation Intelligence', desc: 'Traffic density, fleet and infrastructure analytics' },
]

/** Grand government building — single civic landmark with animated road */
function SmartCityScene() {
  return (
    <svg viewBox="0 0 800 440" fill="none" className="w-full" aria-hidden>
      <defs>
        <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#1D4ED8" stopOpacity="0.28" />
          <stop offset="1" stopColor="#060C18" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="bldgMain" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#1E3A8A" /><stop offset="1" stopColor="#0D1B30" />
        </linearGradient>
        <linearGradient id="bldgWing" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#172554" /><stop offset="1" stopColor="#0A1628" />
        </linearGradient>
        <linearGradient id="domeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#2563EB" /><stop offset="1" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="road2" x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="#3B82F6" stopOpacity="0" />
          <stop offset="0.5" stopColor="#3B82F6" stopOpacity="0.9" />
          <stop offset="1" stopColor="#3B82F6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ground2" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#112240" /><stop offset="1" stopColor="#060C18" />
        </linearGradient>
        <radialGradient id="glowBlue2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
        </radialGradient>
        <filter id="glow2"><feGaussianBlur stdDeviation="4" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <filter id="softGlow2"><feGaussianBlur stdDeviation="2.5" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>

      {/* Sky */}
      <ellipse cx="400" cy="180" rx="420" ry="220" fill="url(#sky2)" />
      {/* Ground glow */}
      <ellipse cx="400" cy="318" rx="340" ry="55" fill="url(#glowBlue2)" />

      {/* ── GOVERNMENT BUILDING ── */}

      {/* Back side wings */}
      <rect x="90" y="182" width="138" height="138" rx="2" fill="url(#bldgWing)" stroke="rgba(59,130,246,0.22)" strokeWidth="0.8"/>
      <rect x="572" y="182" width="138" height="138" rx="2" fill="url(#bldgWing)" stroke="rgba(59,130,246,0.22)" strokeWidth="0.8"/>
      {/* Wing windows */}
      {([90,572] as number[]).map((wx,wi) =>
        Array.from({length:5}).map((_,r) =>
          Array.from({length:4}).map((_,c) => (
            <rect key={`w${wi}-${r}-${c}`} x={wx+13+c*28} y={194+r*24} width="16" height="13" rx="2"
              fill={(wi+r+c)%3===0 ? 'rgba(59,130,246,0.55)' : (r+c)%4===0 ? 'rgba(52,211,153,0.38)' : 'rgba(99,132,199,0.16)'} />
          ))
        )
      )}
      {/* Wing cornices */}
      <rect x="85"  y="179" width="148" height="7" rx="2" fill="rgba(29,78,216,0.55)"/>
      <rect x="567" y="179" width="148" height="7" rx="2" fill="rgba(29,78,216,0.55)"/>

      {/* Main central block */}
      <rect x="198" y="100" width="404" height="222" rx="3" fill="url(#bldgMain)" stroke="rgba(59,130,246,0.42)" strokeWidth="1"/>
      {/* Glass sheen */}
      <rect x="200" y="102" width="58" height="218" rx="2" fill="rgba(59,130,246,0.055)"/>

      {/* Main windows 7x7 */}
      {Array.from({length:7}).map((_,r) =>
        Array.from({length:7}).map((_,c) => (
          <rect key={`m${r}-${c}`} x={216+c*50} y={114+r*26} width="28" height="18" rx="3"
            fill={(r*7+c)%5===0 ? 'rgba(59,130,246,0.72)' : (r+c)%4===0 ? 'rgba(52,211,153,0.5)' : (r*3+c)%7===0 ? 'rgba(147,197,253,0.42)' : 'rgba(99,132,199,0.18)'} />
        ))
      )}

      {/* Cornice */}
      <rect x="193" y="97" width="414" height="9" rx="2" fill="rgba(37,99,235,0.65)"/>

      {/* 8 grand columns */}
      {([220,268,316,364,412,460,508,556] as number[]).map((cx,i) => (
        <g key={i}>
          <rect x={cx} y={240} width="14" height="82" rx="2" fill="rgba(30,58,138,0.88)" stroke="rgba(59,130,246,0.32)" strokeWidth="0.5"/>
          <rect x={cx-3} y={236} width="20" height="7" rx="1.5" fill="rgba(37,99,235,0.8)"/>
          <rect x={cx-3} y={320} width="20" height="5" rx="1.5" fill="rgba(37,99,235,0.7)"/>
        </g>
      ))}

      {/* Entablature */}
      <rect x="211" y="228" width="374" height="14" rx="2" fill="rgba(29,78,216,0.85)" stroke="rgba(59,130,246,0.5)" strokeWidth="0.7"/>

      {/* Pediment triangle */}
      <path d="M208 228 L400 152 L592 228 Z" fill="rgba(30,58,138,0.72)" stroke="rgba(59,130,246,0.45)" strokeWidth="1"/>
      <path d="M252 228 L400 166 L548 228 Z" fill="rgba(37,99,235,0.16)"/>

      {/* Dome base */}
      <ellipse cx="400" cy="150" rx="60" ry="13" fill="rgba(30,58,138,0.88)" stroke="rgba(59,130,246,0.5)" strokeWidth="0.8"/>
      {/* Dome body */}
      <path d="M340 150 Q340 78 400 68 Q460 78 460 150 Z" fill="url(#domeGrad)" stroke="rgba(99,162,255,0.5)" strokeWidth="1"/>
      {/* Dome highlight */}
      <path d="M356 146 Q356 92 400 82 Q400 92 400 146 Z" fill="rgba(147,197,253,0.1)"/>
      {/* Oculus */}
      <ellipse cx="400" cy="88" rx="17" ry="9" fill="rgba(59,130,246,0.28)" stroke="rgba(147,197,253,0.48)" strokeWidth="0.8"/>

      {/* Flag pole */}
      <rect x="398.5" y="20" width="3" height="50" fill="rgba(147,197,253,0.7)"/>
      <path d="M401.5 20 L430 28 L401.5 38 Z" fill="#3B82F6">
        <animate attributeName="d" values="M401.5 20 L430 28 L401.5 38 Z;M401.5 20 L432 26 L401.5 34 Z;M401.5 20 L430 28 L401.5 38 Z" dur="2.5s" repeatCount="indefinite"/>
      </path>
      <circle cx="400" cy="18" r="3.5" fill="#34D399" filter="url(#glow2)">
        <animate attributeName="opacity" values="1;0.3;1" dur="2s" repeatCount="indefinite"/>
      </circle>

      {/* Steps 4 levels */}
      <rect x="158" y="320" width="484" height="10" rx="1" fill="rgba(30,58,138,0.6)" stroke="rgba(59,130,246,0.28)" strokeWidth="0.5"/>
      <rect x="170" y="315" width="460" height="7"  rx="1" fill="rgba(37,99,235,0.42)"/>
      <rect x="184" y="310" width="432" height="7"  rx="1" fill="rgba(37,99,235,0.32)"/>
      <rect x="198" y="305" width="404" height="7"  rx="1" fill="rgba(37,99,235,0.22)"/>

      {/* Ground */}
      <rect x="0" y="328" width="800" height="112" fill="url(#ground2)"/>

      {/* Road */}
      <rect x="0" y="330" width="800" height="26" fill="rgba(10,22,40,0.97)"/>
      <line x1="0" y1="343" x2="800" y2="343" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="22 16"/>
      <rect y="338" height="3" width="800" fill="url(#road2)">
        <animate attributeName="x" values="-400;800" dur="4s" repeatCount="indefinite"/>
      </rect>

      {/* Side streets */}
      <path d="M168 440 L218 330 M632 440 L582 330" stroke="rgba(99,132,199,0.14)" strokeWidth="14"/>
      <path d="M168 440 L218 330 M632 440 L582 330" stroke="rgba(6,12,24,0.95)" strokeWidth="10"/>

      {/* AI camera L */}
      <g className="gov-float">
        <rect x="150" y="272" width="4" height="60" fill="rgba(99,132,199,0.45)"/>
        <rect x="140" y="258" width="26" height="16" rx="4" fill="#0A1628" stroke="rgba(52,211,153,0.75)" strokeWidth="1"/>
        <circle cx="159" cy="266" r="3.2" fill="#34D399" filter="url(#softGlow2)">
          <animate attributeName="opacity" values="1;0.25;1" dur="1.8s" repeatCount="indefinite"/>
        </circle>
        <path d="M162 274 L198 322 H126 Z" fill="rgba(52,211,153,0.07)"/>
      </g>

      {/* AI camera R */}
      <g className="gov-float-slow">
        <rect x="646" y="276" width="4" height="56" fill="rgba(99,132,199,0.45)"/>
        <rect x="636" y="262" width="26" height="16" rx="4" fill="#0A1628" stroke="rgba(52,211,153,0.75)" strokeWidth="1"/>
        <circle cx="655" cy="270" r="3.2" fill="#34D399" filter="url(#softGlow2)">
          <animate attributeName="opacity" values="1;0.25;1" dur="2.2s" repeatCount="indefinite"/>
        </circle>
      </g>

      {/* Traffic signal */}
      <g className="gov-float-slow">
        <rect x="488" y="276" width="5" height="56" fill="rgba(99,132,199,0.4)"/>
        <rect x="479" y="253" width="23" height="35" rx="4" fill="#060C18" stroke="rgba(99,132,199,0.5)" strokeWidth="0.8"/>
        <circle cx="490" cy="262" r="3.8" fill="#DC2626">
          <animate attributeName="opacity" values="1;0.35;1" dur="3s" repeatCount="indefinite"/>
        </circle>
        <circle cx="490" cy="272" r="3.8" fill="#F59E0B"/>
        <circle cx="490" cy="282" r="3.8" fill="#22c55e">
          <animate attributeName="opacity" values="0.3;1;0.3" dur="3s" repeatCount="indefinite"/>
        </circle>
      </g>

      {/* Gov car L->R */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="-100 0;900 0" dur="11s" repeatCount="indefinite"/>
        <rect x="0" y="316" width="58" height="17" rx="5" fill="#1D4ED8"/>
        <path d="M10 316 Q14 303 21 301 H39 Q46 303 50 316 Z" fill="#1E40AF" stroke="rgba(99,132,199,0.5)" strokeWidth="0.8"/>
        <path d="M14 315 Q18 307 22 305 H38 Q42 307 46 315 Z" fill="rgba(147,197,253,0.4)"/>
        <circle cx="14" cy="334" r="5.8" fill="#060C18" stroke="rgba(147,197,253,0.6)" strokeWidth="1.5"/>
        <circle cx="44" cy="334" r="5.8" fill="#060C18" stroke="rgba(147,197,253,0.6)" strokeWidth="1.5"/>
        <rect x="52" y="319" width="7" height="5" rx="2" fill="rgba(253,224,71,0.95)"/>
        <rect x="0"  y="319" width="4" height="4" rx="1" fill="rgba(220,38,38,0.85)"/>
      </g>

      {/* Emergency R->L */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="900 0;-130 0" dur="15s" repeatCount="indefinite"/>
        <rect x="0" y="334" width="65" height="18" rx="5" fill="#F0F4FF"/>
        <rect x="6" y="319" width="38" height="17" rx="4" fill="#DC2626"/>
        <rect x="19" y="313" width="16" height="9" rx="2.5" fill="#1D4ED8">
          <animate attributeName="fill" values="#1D4ED8;#DC2626;#1D4ED8" dur="0.65s" repeatCount="indefinite"/>
        </rect>
        <circle cx="15" cy="353" r="6" fill="#060C18" stroke="rgba(203,213,225,0.6)" strokeWidth="1.5"/>
        <circle cx="50" cy="353" r="6" fill="#060C18" stroke="rgba(203,213,225,0.6)" strokeWidth="1.5"/>
        <rect x="57" y="337" width="9" height="5" rx="2" fill="rgba(253,224,71,0.85)"/>
      </g>

      {/* Third car delayed */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="-320 0;900 0" dur="19s" repeatCount="indefinite"/>
        <rect x="0" y="318" width="50" height="15" rx="4" fill="#112240"/>
        <path d="M8 318 Q12 308 17 306 H35 Q40 308 44 318 Z" fill="#0D1B30" stroke="rgba(99,132,199,0.4)" strokeWidth="0.8"/>
        <circle cx="12" cy="334" r="5.2" fill="#060C18" stroke="rgba(99,132,199,0.55)" strokeWidth="1.5"/>
        <circle cx="39" cy="334" r="5.2" fill="#060C18" stroke="rgba(99,132,199,0.55)" strokeWidth="1.5"/>
        <rect x="46" y="321" width="5" height="4" rx="1.5" fill="rgba(253,224,71,0.7)"/>
      </g>

      {/* AI network nodes */}
      {([[130,108],[262,76],[400,56],[538,79],[668,110],[332,136],[200,142]] as number[][]).map(([px,py],i) => (
        <g key={i}>
          <circle cx={px} cy={py} r="2.8" fill="rgba(59,130,246,0.75)">
            <animate attributeName="opacity" values="0.4;1;0.4" dur={`${2+i*0.35}s`} repeatCount="indefinite"/>
          </circle>
          {i<6 && <line x1={px} y1={py}
            x2={([[262,76],[400,56],[538,79],[668,110],[332,136],[130,108]] as number[][])[i][0]}
            y2={([[262,76],[400,56],[538,79],[668,110],[332,136],[130,108]] as number[][])[i][1]}
            stroke="rgba(59,130,246,0.15)" strokeWidth="0.8"/>}
        </g>
      ))}
    </svg>
  )
}
export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [authStage, setAuthStage] = useState<string | null>(null)
  const [showDemo, setShowDemo] = useState(false)

  const from = (location.state as { from?: string } | null)?.from ?? '/'

  async function doLogin(user: string, pass: string) {
    setBusy(true); setError(null)
    try {
      setAuthStage('Verifying credentials…')
      await login(user.trim(), pass)
      setAuthStage('Establishing secure session…')
      await new Promise((r) => setTimeout(r, 350))
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.')
      setAuthStage(null)
    } finally { setBusy(false) }
  }

  return (
    <div className="gov-root relative flex min-h-screen overflow-hidden font-sans">
      {/* Full-page animated grid */}
      <div className="gov-hero-grid" />

      {/* ── LEFT HERO ───────────────────────────────── */}
      <div className="relative hidden flex-col lg:flex" style={{width:'62%'}}>
        {/* Platform identity */}
        <div className="gov-fade-in flex items-center gap-5 px-14 pt-12">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl shadow-lg shadow-blue-900/60"
               style={{background:'linear-gradient(145deg,#3B82F6,#1E3A8A)'}}>
            <svg width="36" height="36" viewBox="0 0 32 32" fill="none" aria-hidden>
              <path d="M16 5l9 4v2H7V9l9-4z" fill="#F0F4FF"/>
              <rect x="8" y="12" width="2.5" height="10" fill="#F0F4FF"/>
              <rect x="13.75" y="12" width="2.5" height="10" fill="#F0F4FF"/>
              <rect x="19.5" y="12" width="2.5" height="10" fill="#F0F4FF"/>
              <rect x="6.5" y="23" width="19" height="2.5" fill="#F0F4FF"/>
            </svg>
          </div>
          <div>
            <h1 className="text-[28px] font-bold leading-tight tracking-tight text-gov-text">
              Government Road Safety<br/>Intelligence Platform
            </h1>
            <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-blue-400">
              Powered by NexaSecure AI
            </div>
          </div>
        </div>

        {/* 3-D City scene — big, full-width, centred */}
        <div className="gov-fade-in flex flex-1 items-center justify-center px-8" style={{animationDelay:'100ms'}}>
          <div className="w-full">
            <SmartCityScene />
          </div>
        </div>

        {/* Feature highlights */}
        <div className="gov-stagger grid grid-cols-3 gap-3 px-14 pb-12" style={{animationDelay:'200ms'}}>
          {HIGHLIGHTS.map((h) => (
            <div key={h.title} className="gov-card flex items-start gap-3 px-4 py-3.5">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d={h.icon}/></svg>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-gov-text">{h.title}</div>
                <p className="mt-0.5 text-[10.5px] leading-snug text-gov-muted">{h.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── RIGHT SIGN-IN ────────────────────────────── */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-8 py-10 lg:border-l lg:border-gov-line">
        {/* Accent glow behind card */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[420px] rounded-full"
             style={{background:'radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)'}}/>

        <div className="gov-glass gov-fade-in relative w-full max-w-[420px] rounded-2xl p-8 shadow-2xl"
             style={{animationDelay:'60ms'}}>

          {/* Mobile identity */}
          <div className="mb-6 lg:hidden">
            <div className="text-[16px] font-bold text-gov-text">Government Road Safety Intelligence Platform</div>
            <div className="text-[10.5px] uppercase tracking-[0.2em] text-blue-400">Powered by NexaSecure AI</div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[24px] font-bold text-gov-text">Officer Login</h2>
              <p className="mt-0.5 text-[12.5px] text-gov-muted">Sign in with your department credentials.</p>
            </div>
            <span className="gov-badge gov-badge-crit">Restricted</span>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); doLogin(username, password) }} className="mt-7 space-y-5">
            <div>
              <label className="gov-section-title mb-2 block" htmlFor="grsip-user">Username</label>
              <input id="grsip-user" className="gov-input w-full py-3 text-[14px]"
                value={username} onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. officer" autoComplete="username" autoFocus required />
            </div>
            <div>
              <label className="gov-section-title mb-2 block" htmlFor="grsip-pass">Password</label>
              <input id="grsip-pass" type="password" className="gov-input w-full py-3 text-[14px]"
                value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••" autoComplete="current-password" required />
            </div>

            <div className="flex items-center justify-between text-[12.5px]">
              <label className="flex cursor-pointer items-center gap-2 text-gov-muted">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 accent-blue-500" />
                Remember me
              </label>
              <button type="button"
                onClick={() => setError('Password resets are handled by your department IT administrator.')}
                className="text-blue-400 transition-colors hover:text-blue-300">
                Forgot password?
              </button>
            </div>

            {error && (
              <div className="gov-fade-in rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-[12.5px] text-red-300">{error}</div>
            )}
            {authStage && (
              <div className="gov-fade-in flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-gov-aiSoft px-4 py-2.5 text-[12.5px] text-emerald-300">
                <span className="gov-dot animate-pulse bg-gov-ai" />{authStage}
              </div>
            )}

            <button type="submit" disabled={busy}
              className="gov-btn gov-btn-primary w-full justify-center py-3.5 text-[15px] font-bold disabled:opacity-60">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>
              </svg>
              {busy ? 'Authenticating…' : 'Secure Login'}
            </button>
          </form>

          {/* Demo */}
          <div className="mt-5 border-t border-gov-line pt-4">
            <button type="button" onClick={() => setShowDemo((v) => !v)}
              className="gov-btn gov-btn-ghost w-full justify-center text-[13px]">
              Demo Login
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                className={`transition-transform ${showDemo ? 'rotate-180' : ''}`}>
                <path d="m6 9 6 6 6-6"/>
              </svg>
            </button>
            {showDemo && (
              <div className="gov-fade-in mt-2 space-y-1 rounded-lg border border-gov-line bg-gov-surface p-2">
                {DEMO_ACCOUNTS.map((a) => (
                  <button key={a.username} type="button" disabled={busy}
                    onClick={() => { setUsername(a.username); setPassword('grsip@2026'); doLogin(a.username,'grsip@2026') }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-[12.5px] text-gov-muted transition-colors hover:bg-blue-500/10 hover:text-gov-text disabled:opacity-50">
                    <span className="font-mono font-semibold text-blue-400">{a.username}</span>
                    <span className="text-gov-faint">{a.role}</span>
                  </button>
                ))}
                <p className="px-3 pt-1 text-[10.5px] text-gov-faint">
                  Password: <span className="font-mono text-gov-muted">grsip@2026</span>
                </p>
              </div>
            )}
          </div>

          {/* SSO */}
          <div className="mt-4 flex items-center justify-between rounded-xl border border-gov-line bg-gov-surface px-4 py-3">
            <div>
              <div className="text-[13px] font-semibold text-gov-text">Government SSO</div>
              <div className="text-[10.5px] text-gov-faint">e-Pramaan / DigiLocker single sign-on</div>
            </div>
            <span className="gov-badge gov-badge-warn">Future Integration</span>
          </div>

          <p className="mt-5 text-center text-[10.5px] leading-relaxed text-gov-faint">
            Authorized government personnel only. All access is logged and audited under the IT Act, 2000.
          </p>
        </div>

        <div className="mt-6 text-center text-[10.5px] text-gov-faint">
          Government Road Safety Intelligence Platform · Prototype Version
        </div>
      </div>
    </div>
  )
}
