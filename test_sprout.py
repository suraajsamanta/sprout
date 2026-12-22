"""Offline tests. No running Sprout server or Codex account required."""
import io
import json
import sys
import unittest
from unittest.mock import patch

import sprout


class ViewerTests(unittest.TestCase):
    def test_redaction(self):
        for cmd in ["curl --token EXAMPLE", "https://me:EXAMPLE@example.org"]:
            self.assertNotIn("EXAMPLE", sprout.redact(cmd))

    def test_feed_filters_output_and_ignores_invalid_lines(self):
        event = {
            "type": "item.completed",
            "item": {
                "type": "command_execution",
                "command": "ls",
                "aggregated_output": "private",
                "exit_code": 0,
            },
        }
        result = []
        with patch.object(
            sys, "stdin", io.StringIO("bad json\n" + json.dumps(event))
        ), patch.object(sprout, "done", False):
            sprout.feed(result.append)
        self.assertEqual(result[0]["item"]["exit_code"], 0)
        self.assertNotIn("private", str(result))

    def test_run_preserves_failure(self):
        events = []
        with patch.object(
            sprout, "send", lambda e: events.append(json.loads(json.dumps(e)))
        ), self.assertRaises(SystemExit) as ex:
            sprout.run([sys.executable, "-c", "raise SystemExit(7)"])
        self.assertEqual(ex.exception.code, 7)
        self.assertEqual(
            [e["type"] for e in events], ["item.started", "item.completed"]
        )
        self.assertEqual(events[-1]["item"]["exit_code"], 7)

    def test_private_wrapper(self):
        events = []
        with patch.dict(sprout.os.environ, SPROUT_PRIVATE="1"), patch.object(
            sprout, "send", events.append
        ), self.assertRaises(SystemExit):
            sprout.run([sys.executable, "-c", "pass # PRIVATE"])
        self.assertNotIn("PRIVATE", str(events))

    def test_todo_updates(self):
        event = {
            "type": "item.updated",
            "item": {
                "type": "todo_list",
                "items": [
                    {"text": "Read form", "completed": True},
                    {"text": "Test", "completed": False},
                ],
            },
        }
        result = []
        with patch.object(sys, "stdin", io.StringIO(json.dumps(event))), patch.object(
            sprout, "done", False
        ):
            sprout.feed(result.append)
        self.assertEqual(result[0]["item"]["items"], event["item"]["items"])
