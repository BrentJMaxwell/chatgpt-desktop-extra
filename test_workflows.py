"""Guard the workflow that supplies the required Gitea check on main."""

from pathlib import Path
import unittest

import yaml


class CompatibilityWorkflowTest(unittest.TestCase):
    def test_signed_check_on_main(self):
        path = Path(__file__).parent / ".gitea/workflows/compatibility.yml"
        # Read scalars as strings so YAML 1.1 does not turn "on" into True.
        workflow = yaml.load(path.read_text(), Loader=yaml.BaseLoader)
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
