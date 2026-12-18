const test = require('node:test')
const assert = require('node:assert/strict')
const report = require('./tools/report-compatibility.cjs')

const sha = 'ab'.repeat(20)
const bot = {id:-2, login:'gitea-actions'}
const log = [
  'signing.gpg: OK',
  'Checking chatgpt-bin-26.1215.22330-1-x86_64.pkg.tar.zst (' + 'f'.repeat(64) + ')',
  'desktop.pkg: OK',
  'gpgv: verify signatures failed: Unknown system error',
  '##[error]Process completed with exit code 2.',
  'Do not publish this /home/example/private @someone'
].map(line => '2026-12-17T19:18:08.2704739Z ' + line).join('\n')

function fixture() {
  const state = {issues:[], writes:[], event:'schedule', result:'failure', log}
  state.fetch = async (url, options) => {
    const {pathname, searchParams} = new URL(url)
    const path = pathname.replace('/api/v1/repos/brent/chatgpt-desktop-extra', '')
    const id = Number(path.split('/')[3])
    if (path === '/actions/runs/' + id) return Response.json({
      id, event:state.event, head_sha:sha, path:state.path || 'compatibility.yml@refs/heads/main'
    })
    if (path === '/actions/runs/' + id + '/jobs') return Response.json({jobs:[
      {id:42, name:'compatibility', run_id:id, head_sha:sha, conclusion:state.result, steps:state.steps}
    ]})
    if (path === '/actions/jobs/42/logs') return new Response(state.log, {status:state.logStatus || 200})
    if (path === '/issues' && options.method === 'GET') {
      assert.equal(searchParams.get('state'), 'all')
      assert.equal(searchParams.get('type'), 'issues')
      const page = Number(searchParams.get('page'))
      return Response.json(state.issues.slice(page-1,page), {
        headers:{'x-total-count': String(state.count ?? state.issues.length)}, status:state.listStatus || 200
      })
    }
    const data = JSON.parse(options.body)
    state.writes.push(options.method)
    if (state.rejected) return new Response('', {status:409})
    if (path === '/issues' && options.method === 'POST') {
      state.issues.push({number:7,user:bot,content_version:0,state:'open',...data})
    } else {
      assert.equal(path, '/issues/7')
      assert.equal(options.method, 'PATCH')
      const issue = state.issues.find(item => item.number === 7)
      assert.equal(data.content_version, issue.content_version)
      Object.assign(issue, data)
      issue.content_version++
    }
    if (state.lostReply) throw new Error('lost acknowledgement')
    return Response.json(state.issues.find(item => item.number === 7), {status:201})
  }
  state.send = id => report(String(id), sha, 'fixture-token', state.fetch)
  return state
}

test('report a daily failure once, including only safe diagnostics and specific recovery', async () => {
  const f = fixture()
  await f.send(5)
  await f.send(5)
  assert.deepEqual(f.writes, ['POST'])
  const {body} = f.issues[0]
  assert.match(body, /package signature/i)
  assert.match(body, /26\.1215\.22330-1/)
  assert.match(body, /exit (code )?2/i)
  assert.match(body, /actions\/runs\/5/)
  assert.match(body, /\.\/tools\/check-upstream/)
  assert.doesNotMatch(body, /@someone|private|fixture-token|Unknown system error/)
})

test('exclude pushes, pull requests, other workflows, non-main, cancelled and successful checks', async () => {
  for (const patch of [{event:'push'}, {event:'pull_request'}, {event:'workflow_dispatch'},
    {path:'compatibility.yml@refs/heads/development'}, {path:'verify.yml@refs/heads/main'},
    {result:'cancelled'}, {result:'success'}, {result:'skipped'}]) {
    const f = Object.assign(fixture(), patch)
    await f.send(5)
    assert.deepEqual(f.writes, [])
  }
})

test('follow pages and reopen the bot issue, preserving comments and text outside the report', async () => {
  const f = fixture()
  await f.send(5)
  const issue = f.issues[0]
  const human = {...issue, number:8, user:{id:88, login:'user'}}
  f.issues.unshift(human)
  issue.state = 'closed'
  issue.title = 'Renamed'
  issue.body = 'Investigation\n' + issue.body + '\nOwner notes'
  await f.send(5)
  assert.equal(issue.state, 'closed')
  await f.send(7)
  assert.equal(issue.state, 'open')
  await f.send(8)
  await f.send(6)
  assert.deepEqual(f.writes, ['POST','PATCH','PATCH'])
  assert.equal(issue.title, 'Renamed')
  assert.match(issue.body, /^Investigation\n[\s\S]*actions\/runs\/8\)[\s\S]*\nOwner notes$/)
  assert.match(human.body, /actions\/runs\/5/)
  assert.equal(f.issues.length, 2)
})

test('resolve a lost reply by reading once, never reissuing the write', async () => {
  const f = fixture()
  f.lostReply = true
  await f.send(5)
  await f.send(6)
  assert.deepEqual(f.writes, ['POST', 'PATCH'])
  assert.equal(f.issues.length, 1)
  f.rejected = true
  await assert.rejects(f.send(7), /409/)
  assert.deepEqual(f.writes, ['POST', 'PATCH', 'PATCH'])
})

test('an unreadable, incomplete, ambiguous or damaged issue list cannot lead to a new issue', async () => {
  const f = fixture()
  f.listStatus = 403
  await assert.rejects(f.send(5), /403/)
  f.listStatus = 200
  f.count = 1
  await assert.rejects(f.send(5), /Incomplete/)
  f.count = undefined
  await f.send(5)
  f.issues.push({...f.issues[0], number:9})
  await assert.rejects(f.send(6), /Multiple/)
  f.issues.pop()
  f.issues[0].body = 'edited'
  await assert.rejects(f.send(6), /changed/)
  assert.deepEqual(f.writes, ['POST'])
})

test('diagnostics distinguish verification, downloads, runner and UI failures without copying logs', async () => {
  for (const [line,expected] of [
    ['signing.gpg: FAILED', /key mismatch/i],
    ['gpgv: BAD signature', /repository signature/i],
    ['desktop.pkg: FAILED', /package checksum/i],
    ['curl: (22) HTTP error 503', /download/i],
    ['No space left on device', /5 GiB/],
    ['Unexpected repository metadata', /archive format/i],
    ['Missing gallery after repack', /gallery integration/i],
    ['Missing or duplicate model extension after repack', /model picker/i],
    ['unknown', /inspect the failed step/i]
  ]) {
    const f = fixture()
    f.log = line + ' private.example'
    await f.send(5)
    assert.match(f.issues[0].body, expected)
    assert.doesNotMatch(f.issues[0].body, /private\.example/)
  }
  const f = fixture()
  f.logStatus = 403
  f.steps = [{name:'Install Arch tools', conclusion:'failure'}]
  await f.send(5)
  assert.match(f.issues[0].body, /Runner setup/)
  assert.doesNotMatch(f.issues[0].body, /26\.1215/)
})
