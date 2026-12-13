// "Something wrong?" on the Me screen: an email to StudyPack with blanks for
// what happened, and the phone and app version filled in, so a problem report
// says where to look. The student sees all of it before sending.

const first = (re, ua) => re.exec(ua)?.[1]

// "Android 13 · Chrome 131" from a user agent; the start of it if it's unusual.
export function deviceName(ua = '') {
  const ios = first(/iPhone OS ([\d_]+)/, ua)
  const os = /Android [\d.]+/.exec(ua)?.[0] ?? (ios ? `iOS ${ios.replace(/_/g, '.')}` : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '')
  const browsers = [
    ['Opera', /(?:OPR|Opera)\/(\d+)/],
    ['Edge', /Edg\/(\d+)/],
    ['Samsung Internet', /SamsungBrowser\/(\d+)/],
    ['Chrome', /Chrome\/(\d+)/],
    ['Firefox', /Firefox\/(\d+)/],
    ['Safari', /Version\/([\d.]+).*Safari/],
  ]
  const found = browsers.map(([name, re]) => [name, first(re, ua)]).find(([, v]) => v)
  return [os, found && `${found[0]} ${found[1]}`].filter(Boolean).join(' · ') || ua.slice(0, 120)
}

export function feedbackMailto({ email, device = '', version = '', installed = false }) {
  const subject = 'StudyPack: something’s wrong'
  const body = [
    'What happened?',
    '',
    '',
    'What were you trying to do?',
    '',
    '',
    '(A screenshot helps a lot.)',
    '',
    '--',
    `Phone: ${device || 'unknown'}${installed ? ' · installed app' : ''}`,
    `StudyPack version: ${version || 'unknown'}`,
  ].join('\n')
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
