"""Tests run on an empty database of their own, never on the real one."""

import os
import tempfile

_folder = tempfile.mkdtemp(prefix="aha-tests-")
os.environ["DATA_DIR"] = _folder
os.environ["DATABASE_URL"] = "sqlite:///" + _folder.replace("\\", "/") + "/test.db"
