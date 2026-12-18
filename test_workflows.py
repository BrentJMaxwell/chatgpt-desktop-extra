"""Guard the workflow that supplies the required Gitea check on main."""

from pathlib import Path
import unittest

import yaml


class CompatibilityWorkflowTest(unittest.TestCase):
    def setUp(self):
        path = Path(__file__).parent / ".gitea/workflows/compatibility.yml"
        # Read scalars as strings so YAML 1.1 does not turn "on" into True.
        self.workflow = yaml.load(path.read_text(), Loader=yaml.BaseLoader)

    def test_signed_check_on_main(self):
        workflow = self.workflow
        events = workflow["on"]
        self.assertEqual(events.get("pull_request"), {"branches": ["main"]})
        self.assertNotIn("pull_request_target", events)
        self.assertEqual(events["push"]["branches"], ["main"])
        self.assertIn({"cron": "17 19 * * *"}, events["schedule"])

        # Gitea builds the required status name from the workflow and job.
        self.assertEqual(workflow["name"], "Auto: Check OpenAI desktop compatibility")
        job = workflow["jobs"]["compatibility"]
        self.assertEqual(job.get("name", "compatibility"), "compatibility")
        self.assertEqual(workflow["permissions"], {"contents": "read"})
        commands = [line.strip() for step in job["steps"] for line in step.get("run", "").splitlines()]
        self.assertIn("runuser -u tester -- ./tools/check-upstream", commands)

    def test_only_failed_daily_checks_can_write_issues(self):
        jobs = self.workflow["jobs"]
        self.assertNotIn("permissions", jobs["compatibility"])
        self.assertNotIn("continue-on-error", jobs["compatibility"])
        job = jobs["report"]
        self.assertEqual(job["needs"], "compatibility")
        self.assertEqual(job["if"], "always() && github.event_name == 'schedule' && "
                         "github.ref == 'refs/heads/main' && "
                         "github.repository == 'brent/chatgpt-desktop-extra' && "
                         "needs.compatibility.result == 'failure'")
        self.assertEqual(job["concurrency"], {
            "group": "daily-compatibility-issue", "cancel-in-progress": "false"})
        self.assertEqual(job["permissions"], {
            "contents": "read", "actions": "read", "issues": "write"})
        checkout, reporter = job["steps"]
        self.assertEqual(checkout["with"]["persist-credentials"], "false")
        self.assertEqual(reporter["run"], "node tools/report-compatibility.cjs")
        self.assertEqual(reporter["env"], {
            "GITEA_TOKEN": "${{ secrets.GITEA_TOKEN }}",
            "RUN_ID": "${{ github.run_id }}",
            "CHECKED_SHA": "${{ github.sha }}"})
