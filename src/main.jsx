import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AudioLines,
  VolumeX,
  Volume2,
  Heart,
  Plus,
  Play,
  Pause,
  RotateCcw,
  Languages,
  ChevronDown,
  KeyRound,
  Copy,
  Share2,
  UsersRound,
  Check,
  LockKeyhole,
  CircleHelp,
  HandHeart,
  PenLine,
  Music2,
  Images,
  LogOut,
  Fingerprint,
  UserPlus,
  Disc3,
  MapPin,
  Headphones,
} from 'lucide-react'
import QR from 'qrcode'
import { useRoom } from './useRoom.js'
import { clean, format } from './link.js'
import { translate, languages } from './strings.js'
import config from './config.js'
import { Sky, Dialog, Sketch, Keepsake } from './components.jsx'
import './style.css'
const today = (now = new Date()) =>
  new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
function Brand() {
  return (
    <div className="brand">
      <svg
        viewBox="0 0 46 40"
        width="40"
        height="36"
        aria-hidden="true"
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
      >
        <path stroke="#ff92ae" d="M22 34C16 29 1 20 3.6 10.9C5.9 2 15.4 2.6 21.2 9.8L29 19.3" />
        <path stroke="#dbb6ff" d="M16.4 20.5L26 8.2C33 .1 45 5.3 42.2 15.9C40.2 23.5 29.4 30 22 34" />
      </svg>
      <span>One Heart</span>
    </div>
  )
}
function Sound({ t, api }) {
  return (
    <button
      className="round"
      aria-label={t('sound')}
      aria-pressed={api.audible}
      title={t('sound')}
      onClick={() => {
        api.sound(!api.audible)
        api.notify(api.audible ? 'soundOff' : 'soundOn', '', 1300)
      }}
    >
      {api.audible ? <Volume2 size={20} /> : <VolumeX size={19} />}
    </button>
  )
}
function Language({ lang, on, t }) {
  return (
    <label className="language">
      <Languages aria-hidden size={18} />
      {lang.toUpperCase()}
      <ChevronDown aria-hidden size={14} />
      <select aria-label={t('language')} onChange={(e) => on(e.target.value)} value={lang}>
        {languages.map(([id, label]) => (
          <option value={id} key={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
function Profile({ api, t }) {
  const p = api.self,
    [form, data] = useState({
      name: p.name,
      city: p.city,
      to: p.to,
      note: p.note,
      since: api.room.since || '',
    })
  function props(k, max) {
    return { value: form[k], maxLength: max, onChange: (e) => data({ ...form, [k]: e.target.value }) }
  }
  async function update(e) {
    e.preventDefault()
    let { since, ...profile } = form
    if (await api.send({ type: 'profile', profile, since })) {
      api.setPanel('')
      api.notify('saved')
    }
  }
  return (
    <form onSubmit={update}>
      <div className="split">
        <label>
          {t('name')}
          <input {...props('name', 24)} placeholder={t('you')} />
        </label>
        <label>
          {t('to')}
          <input {...props('to', 24)} placeholder={t('partner')} />
        </label>
      </div>
      <label>
        {t('city')}
        <input {...props('city', 28)} placeholder={t('opt')} />
      </label>
      <label>
        {t('date')}
        <input type="date" {...props('since', 10)} min="1900-01-01" max={today()} />
      </label>
      <label>
        {t('message')}
        <textarea rows="2" placeholder="♡" {...props('note', 120)} />
      </label>
      <p className="fine">{api.room.solo ? t('demoNote') : t('shared')}</p>
      <button className="primary wide">{t('save')}</button>
    </form>
  )
}
function Invite({ api, t }) {
  const code = api.room.code,
    url = location.origin + '/#room=' + code,
    [src, setSrc] = useState(''),
    [copy, last] = useState('')
  useEffect(() => {
    QR.toDataURL(url, {
      width: 420,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: { dark: '#161125', light: '#fff8ef' },
    }).then(setSrc)
  }, [])
  async function save(str, id) {
    if (id === 'share' && navigator.share) {
      try {
        await navigator.share({ text: config.title, url })
        return
      } catch (e) {
        if (e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(str)
      last(id)
      setTimeout(() => last(''), 1750)
    } catch {
      const field = document.createElement('textarea')
      field.value = str
      field.style.cssText = 'position:fixed;left:0;top:0;opacity:0'
      document.querySelector('dialog .inside').appendChild(field)
      field.focus()
      field.select()
      let copied = false
      try {
        copied = document.execCommand('copy')
      } catch {}
      field.remove()
      if (copied) {
        last(id)
        setTimeout(() => last(''), 1750)
      } else window.prompt(t('copy'), str)
    }
  }
  let priv = __HOSTED__
  return (
    <>
      <p className="small">{t('inviteHint')}</p>
      <div className="qrcode">{src && <img src={src} width="164" height="164" alt="Room QR" />}</div>
      <button className="secret" title={t('copyCode')} onClick={() => save(code, 'code')}>
        {format(code)} {copy === 'code' ? <Check size={19} /> : <Copy size={18} />}
      </button>
      <div className="row">
        <button className="primary" onClick={() => save(url, 'url')}>
          {copy === 'url' ? <Check size={19} /> : <Copy size={18} />}
          {copy === 'url' ? t('copied') : t('copy')}
        </button>
        {navigator.share && (
          <button className="secondary" onClick={() => save(url, 'share')}>
            <Share2 size={18} />
            {t('share')}
          </button>
        )}
      </div>
      <p className="fine">{t(priv ? 'privateHost' : 'restriction')}</p>
    </>
  )
}
function Music({ api, t }) {
  const m = api.room.music
  const fire = (index, on = true, reset = true) => {
    api.sound(true)
    api.send({ type: 'music', index, on, reset })
  }
  return (
    <>
      <p className="small">{t('sync')}</p>
      <div className="record">
        <Disc3 size={68} strokeWidth={1} className={m.on && api.audible ? 'spin' : ''} />
      </div>
      {config.tracks.map((name, i) => (
        <button key={i} className="track" aria-pressed={m.index === i} onClick={() => fire(i)}>
          <Music2 size={18} />
          {name}
          {m.index === i && <Check size={17} />}
        </button>
      ))}
      <div className="row">
        <button className="primary" onClick={() => fire(m.index, !m.on, false)}>
          {m.on ? <Pause size={18} /> : <Play size={18} />}
          {t(m.on ? 'pause' : 'play')}
        </button>
        <button className="secondary" title={t('replay')} onClick={() => fire(m.index)}>
          <RotateCcw size={18} />
          {t('replay')}
        </button>
      </div>
      <label>
        {t('level')}
        <input
          type="range"
          min="0"
          max="1"
          step=".02"
          value={api.vol}
          onChange={(e) => api.level(+e.target.value)}
        />
      </label>
      <button className="link" onClick={() => api.sound(!api.audible)}>
        {api.audible ? <VolumeX size={18} /> : <Volume2 size={18} />}
        {t(api.audible ? 'mute' : 'unlock')}
      </button>
      {navigator.vibrate && (
        <label className="switch">
          <input
            type="checkbox"
            checked={api.vibrate}
            onChange={(e) => api.setVibrate(e.target.checked)}
          />
          {t('vibrate')}
        </label>
      )}
    </>
  )
}
function Popup({ api, t, lang, names, days }) {
  const { panel: p, setPanel: show } = api
  let close = () => show('')
  if (!p) return null
  return (
    <Dialog
      key={p}
      title={t(
        {
          personal: 'personal',
          invite: 'shareTitle',
          draw: 'art',
          leave: 'leave',
          help: 'help',
          join: 'join',
          music: 'mood',
          card: 'moments',
        }[p],
      )}
      close={close}
      label={t('close')}
      extra={p}
    >
      {api.toast && (
        <p className="feedback" role="status">
          {t(api.toast.key)} {api.toast.name}
        </p>
      )}
      {p === 'join' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            api.enter('join')
          }}
        >
          <label>
            {t('code')}
            <input
              className="code"
              aria-label={t('code')}
              value={format(api.input).trim()}
              onChange={(e) => api.setInput(clean(e.target.value))}
              autoCapitalize="characters"
              spellCheck="false"
              autoComplete="off"
              maxLength={11}
              placeholder="ABCDE 23456"
              autoFocus
              required
            />
          </label>
          <button className="primary wide" disabled={api.busy || api.input.length !== 10}>
            {api.busy ? t('trying') : t('enter')}
          </button>
          <p className="fine">{t(__HOSTED__ ? 'privateHost' : 'private')}</p>
        </form>
      )}
      {p === 'help' && (
        <>
          <p>{t('tips')}</p>
          <p>{t('tip2')}</p>
          <p className="fine">{t('archive')}</p>
          {__HOSTED__ && <p className="fine">{t('privateHost')}</p>}
          <button className="primary wide" onClick={close}>
            {t('close')}
          </button>
        </>
      )}
      {p === 'invite' && <Invite api={api} t={t} />}
      {p === 'personal' && <Profile t={t} api={api} />}
      {p === 'draw' && <Sketch api={api} t={t} />}
      {p === 'music' && <Music api={api} t={t} />}
      {p === 'card' && <Keepsake api={api} t={t} names={names} days={days} language={lang} />}
      {p === 'leave' && (
        <>
          <p>{t(api.room?.me === 0 ? 'leaveHint' : 'leaveGuest')}</p>
          <div className="row">
            <button className="secondary" onClick={close}>
              {t('cancel')}
            </button>
            <button className="primary" onClick={api.closeRoom}>
              {t('leave')}
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
function App() {
  const api = useRoom(),
    { room: r, setPanel: open, self, peer, paired, active } = api
  const [lang, select] = useState(() => {
    try {
      return localStorage.heartLanguage || config.language
    } catch {
      return config.language
    }
  })
  const t = (k) => translate(lang, k)
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = config.title
    try {
      localStorage.heartLanguage = lang
    } catch {}
  }, [lang])
  const langPicker = <Language t={t} lang={lang} on={select} />
  const solo = r?.solo,
    peerDown = peer?.held > api.clock()
  const days = r?.since
    ? Math.max(0, Math.round((Date.parse(today()) - Date.parse(r.since)) / 86400000))
    : null
  const names = (i) =>
    r.people[i]?.name ||
    r.people[1 - i]?.to ||
    (i === r.me ? t('you') : t(solo ? 'soloName' : 'partner'))
  const status = api.offline
    ? t('reconnect')
    : solo
      ? t('solo')
      : paired
        ? t('present')
        : peer
          ? t('away')
          : t('private')
  const action = !paired && !solo ? 'waiting' : api.local ? 'stay' : peerDown ? 'their' : 'idle'
  const hint =
    !peer && !solo ? t('shareFirst') : api.local ? t('waitingTouch') : solo ? t('mirrored') : t('touch')
  const name = peer?.name || self?.to
  const hug = async () => {
    if (!paired && !solo) {
      if (!peer) open('invite')
      else api.notify('alone')
      return
    }
    if (await api.send({ type: 'hug' })) api.notify('hugged', name ? '· ' + name : '')
  }
  return (
    <div
      className={
        'sky ' +
        (!r ? 'landing' : 'room') +
        (active ? ' unified' : '') +
        (lang !== 'en' ? ' translated' : '')
      }
    >
      <div className="landscape" aria-hidden="true" />
      <div className="glint" aria-hidden="true" />
      <header>
        <Brand />
        <div className="head-actions">
          {langPicker}
          <Sound t={t} api={api} />
          {!r ? (
            <button className="round" onClick={() => open('help')} aria-label={t('help')}>
              <CircleHelp size={19} />
            </button>
          ) : (
            <button
              className="round"
              onClick={() => (solo ? api.closeRoom() : open('leave'))}
              aria-label={t('leave')}
            >
              <LogOut size={18} />
            </button>
          )}
        </div>
      </header>
      <main>
        {!r ? (
          <div className="intro">
            <h1>
              {t('lead')} <em>{t('end')}</em>
            </h1>
            <p>{t('intro')}</p>
          </div>
        ) : (
          <div className="intro">
            <div className="status">
              <span className={api.offline ? 'dim' : paired && !solo ? 'on' : ''} />
              {status}
              {!solo && (
                <button className="invite-link" onClick={() => open('invite')}>
                  <UserPlus size={16} />
                  {t('invite')}
                </button>
              )}
            </div>
            <h1 aria-live="polite">
              {active ? (
                <>
                  {t('together')} <em>{t('same')}</em> <i className="emoji">❤️</i>
                </>
              ) : (
                <>
                  {t(action)}
                  {action === 'idle' && <span className="pink">.</span>}
                </>
              )}
            </h1>
            <p className="hint">{active ? peer?.note || t('again') : hint}</p>
          </div>
        )}
        <Sky api={api} t={t} landing={!r} />
        {!r ? (
          <div className="begin">
            <div className="actions">
              <button className="primary" onClick={() => api.enter('create')} disabled={api.busy}>
                <Plus strokeWidth={2.45} size={20} />
                {t(api.busy ? 'trying' : 'create')}
              </button>
              <button className="secondary" onClick={() => open('join')} disabled={api.busy}>
                <KeyRound strokeWidth={1.9} size={19} />
                {t('join')}
              </button>
            </div>
            <button className="link demo" onClick={() => api.enter('solo')} disabled={api.busy}>
              <Play size={15} fill="currentColor" strokeWidth={1.3} />
              {t('test')}
            </button>
          </div>
        ) : (
          <div className="together">
            <div className="couple">
              {[0, 1].map((i) => (
                <React.Fragment key={i}>
                  {i === 1 && (
                    <div className="pulse">
                      {active ? <AudioLines size={25} /> : <Heart size={17} />}
                    </div>
                  )}
                  <div className={'person side' + i + (r.people[i]?.down ? ' down' : '')}>
                    <strong>
                      <i />
                      <bdi>{names(i)}</bdi>
                    </strong>
                    {r.people[i]?.city && (
                      <span>
                        <MapPin size={12} />
                        <bdi>{r.people[i]?.city}</bdi>
                      </span>
                    )}
                  </div>
                </React.Fragment>
              ))}
            </div>
            {days !== null && (
              <button onClick={() => open('personal')} className="counter">
                {days} {t(days === 1 ? 'oneDay' : 'days')}
              </button>
            )}
            <div className="dock">
              {[
                [HandHeart, 'send', hug],
                [PenLine, 'draw', () => open('draw')],
                [Music2, 'tune', () => open('music')],
                [UsersRound, 'story', () => open('personal')],
                [Images, 'card', () => open('card')],
              ].map(([Icon, k, click]) => (
                <button
                  key={k}
                  className={
                    (api.freshArt && k === 'draw') || (k === 'tune' && r.music.on) ? 'notify' : ''
                  }
                  onClick={click}
                >
                  <Icon size={21} strokeWidth={1.8} />
                  <span>{t(k)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
      <footer>
        {!r ? (
          <>
            <LockKeyhole size={13} />
            {t('private')}
          </>
        ) : solo ? (
          <>
            <Fingerprint size={15} />
            {t('demoNote')}
          </>
        ) : r.music.on && !api.audible ? (
          <button onClick={() => api.sound(true)}>
            <Headphones size={15} />
            {t('unlock')}
          </button>
        ) : (
          <button onClick={() => open('invite')}>
            <LockKeyhole size={13} />
            {t('code')} · ••••• •••••
          </button>
        )}
      </footer>
      {api.toast && !api.panel && (
        <div role="status" className="toast">
          {t(api.toast.key)} {api.toast.name}
        </div>
      )}
      <Popup t={t} api={api} lang={lang} names={names} days={days} />
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
