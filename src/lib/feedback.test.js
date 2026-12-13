import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deviceName, feedbackMailto } from './feedback.js'

test('deviceName names common phones and browsers', () => {
  assert.equal(deviceName('Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'), 'Android 13 · Chrome 131')
  assert.equal(
    deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1'),
    'iOS 17.2 · Safari 17.2',
  )
  assert.equal(deviceName('Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 OPR/78.0'), 'Android 12 · Opera 78')
  assert.equal(deviceName('something odd'), 'something odd')
})

test('feedbackMailto fills in the phone and version', () => {
  const link = feedbackMailto({ email: 'help@example.com', device: 'Android 13 · Chrome 131', version: 'index-abc.js', installed: true })
  assert.ok(link.startsWith('mailto:help@example.com?subject='))
  const body = decodeURIComponent(link.split('&body=')[1])
  assert.match(body, /^What happened\?/)
  assert.match(body, /Phone: Android 13 · Chrome 131 · installed app/)
  assert.match(body, /StudyPack version: index-abc\.js/)
})
