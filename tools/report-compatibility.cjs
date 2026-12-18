// Only the scheduled failure job receives issue access. Never publish raw logs.
const repo = 'brent/chatgpt-desktop-extra'
const server = 'https://build.maxwell.cloud'
const title = 'Daily signed ChatGPT compatibility check failed'
const start = '<!-- chatgpt-extra:daily-compatibility -->'
const end = '<!-- /chatgpt-extra:daily-compatibility -->'

function diagnose(job, log) {
  const step = job.steps?.find(step => step.conclusion === 'failure')
  if (step?.name === 'Install Arch tools' || step?.name?.includes('actions/checkout')) {
    return ['Runner setup', 'Check the Arch mirrors, runner network and repository checkout. Retry after fixing the runner.']
  }
  if (/No space left on device|ENOSPC/.test(log)) {
    return ['Temporary storage', 'Free at least 5 GiB of temporary space on the runner and retry.']
  }
  if (/signing\.gpg: FAILED/.test(log)) {
    return ['Signing key mismatch', 'Stop. Verify any key rotation independently with OpenAI before reviewing a pin change.']
  }
  if (/desktop\.pkg: FAILED/.test(log)) {
    return ['Package checksum mismatch', 'Discard the suspect download. Compare a fresh download with the signed index before retrying.']
  }
  if (/gpgv: .*?(?:BAD signature|failed|error|can't check|no valid OpenPGP data)/i.test(log)) {
    const what = log.includes('desktop.pkg: OK') ? 'Package signature' : 'Repository signature'
    return [what, 'Check the pinned key and the matching detached signature. Verify a fresh download. Never bypass signature verification.']
  }
  if (/Unexpected repository metadata|bsdtar:/.test(log)) {
    return ['Repository or archive format', 'Inspect the signed index and archive layout. Confirm the filename, hash and desktop paths before changing the checker.']
  }
  if (/Missing gallery after repack/.test(log)) {
    return ['Gallery integration', 'Check the webview entry point and gallery injection in extra.py. Add a fixture for the new layout.']
  }
  if (/Missing or duplicate model extension|SyntaxError:|picker\.cjs.*returned non-zero/.test(log)) {
    return ['Model picker or JavaScript', 'Inspect the repacked menu and picker.cjs. Add a fixture and run node --test test_picker.cjs.']
  }
  if (/curl: \(\d+\)/.test(log)) {
    return ['Download', 'Check DNS, TLS and the OpenAI package repository from the runner. Retry once connectivity returns.']
  }
  return ['Compatibility check', 'Inspect the failed step in the linked run. Check runner health, the upstream package and repack tools.']
}

function render(job, log) {
  const [stage, remedy] = diagnose(job, log)
  const version = log.match(/Checking chatgpt-bin-(\d+(?:\.\d+){2,4}-\d+)-x86_64\.pkg\.tar\.zst /)?.[1]
  const code = log.match(/Process completed with exit code (\d{1,3})\./)?.[1]
  const url = `${server}/${repo}`
  return [
    start, `<!-- run ${job.run_id} -->`,
    `**${stage}** failed during the daily check on \`main\`.`, '',
    `[Run #${job.run_id}](${url}/actions/runs/${job.run_id}) · [Commit ${job.head_sha.slice(0,8)}](${url}/commit/${job.head_sha})`,
    `ChatGPT package \`${version || 'unconfirmed'}\` · Exit code ${code || 'unavailable'}`, '',
    '### What to do', '',
    '1. ' + remedy,
    `2. Run [\`./tools/check-upstream\`](${url}/src/commit/${job.head_sha}/CONTRIBUTING.md#check-the-latest-openai-package) on x86-64 Arch.`,
    '3. Confirm the signed check passes on main before closing this issue.', '',
    'Keep personal data and full logs out of this public issue. Add notes in comments.', end
  ].join('\n')
}

// Include closed issues, and never treat a partial listing as proof of absence.
async function tracker(request) {
  let found
  const seen = new Set()
  let total
  for (let page = 1; ; page++) {
    const response = await request(`/issues?type=issues&state=all&limit=50&page=${page}`)
    const count = response.headers.get('x-total-count')
    if (!/^\d+$/.test(count) || (total !== undefined && total !== Number(count))) {
      throw new Error('Issue count unavailable or changed')
    }
    total = Number(count)
    const issues = await response.json()
    for (const issue of issues) {
      if (!Number.isSafeInteger(issue.number) || seen.has(issue.number)) throw new Error('Invalid issue page')
      seen.add(issue.number)
      if (issue.pull_request) continue
      if (issue.title !== title && !issue.body?.includes(start)) continue
      if (issue.user?.id !== -2 || issue.user.login !== 'gitea-actions') {
        if (!issue.user || issue.user.id === -2 || issue.user.login === 'gitea-actions') {
          throw new Error('Cannot verify the daily tracker owner')
        }
        continue
      }
      if (found) throw new Error('Multiple daily trackers. Resolve them manually.')
      found = issue
    }
    if (seen.size === total) return found
    if (!issues.length || seen.size > total) throw new Error('Incomplete issue listing')
  }
}

async function report(runId, sha, token, send = fetch) {
  if (!token || !/^[1-9]\d*$/.test(runId) || !/^[a-f0-9]{40}$/.test(sha)) throw new Error('Missing run identity or token')
  async function request(path, method = 'GET', data) {
    const result = await send(`${server}/api/v1/repos/${repo}${path}`, {
      method, redirect:'error', signal:AbortSignal.timeout(30000),
      headers:{Authorization:'token ' + token, 'Content-Type':'application/json'},
      body:JSON.stringify(data)
    })
    if (!result.ok) throw new Error(`Gitea ${method} returned HTTP ${result.status}`)
    return result
  }

  const path = '/actions/runs/' + runId
  const run = await (await request(path)).json()
  if (run.id !== Number(runId) || run.head_sha !== sha) throw new Error('Unexpected revision')
  if (run.event !== 'schedule' || run.path !== 'compatibility.yml@refs/heads/main') return
  const {jobs} = await (await request(path + '/jobs')).json()
  const job = jobs.find(j => j.name === 'compatibility' && j.run_id === run.id && j.head_sha === sha)
  if (!job || !Number.isSafeInteger(job.id)) throw new Error('Missing compatibility job')
  if (job.conclusion !== 'failure') return

  const current = await tracker(request)
  let before = '', after = ''
  if (current) {
    const parts = current.body.split(start)
    const [managed, ...tail] = (parts[1] || '').split(end)
    const previous = managed.match(/^\r?\n<!-- run (\d+) -->\r?\n/)
    if (parts.length !== 2 || tail.length !== 1 || !previous || !Number.isInteger(current.content_version)) {
      throw new Error('Daily tracker changed. Check the managed section before retrying.')
    }
    if (Number(previous[1]) >= run.id) return
    before = parts[0]
    after = tail[0]
  }
  // A failed runner may leave no log. The verified job failure still needs attention.
  let log = ''
  try {
    log = await (await request('/actions/jobs/' + job.id + '/logs')).text()
  } catch {
    console.warn('Job log unavailable. Reporting the failed step and run link.')
  }
  const body = before + render(job, log) + after
  // Serialized by the workflow. Never retry an ambiguous create or overwrite a newer edit.
  try {
    const response = current
      ? await request('/issues/' + current.number, 'PATCH', {body, state:'open', content_version:current.content_version})
      : await request('/issues', 'POST', {title, body})
    const saved = await response.json()
    if (saved.body !== body || saved.state !== 'open' || saved.user?.id !== -2) {
      throw new Error('Unexpected issue receipt')
    }
  } catch (error) {
    const saved = await tracker(request)
    if (saved?.body !== body || saved.state !== 'open') throw error
  }
}

module.exports = report
if (require.main === module) {
  const {RUN_ID, CHECKED_SHA, GITEA_TOKEN} = process.env
  report(RUN_ID, CHECKED_SHA, GITEA_TOKEN).catch(() => {
    console.error('Failed to confirm the daily issue. Check the tracker, run details and Actions token permissions before retrying.')
    process.exitCode = 1
  })
}
