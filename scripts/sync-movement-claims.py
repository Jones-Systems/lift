#!/usr/bin/env python3
"""Keep the separately packaged app and API on one movement claim policy."""
import argparse
from pathlib import Path

root = Path(__file__).resolve().parent.parent
source = root / 'services/api/src/movement-assessments/approvedClaims.ts'
app = root / 'apps/form/src/pose/approvedClaims.ts'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true')
args = parser.parse_args()
expected = b'// Generated from the API claim policy. Edit the source and run the sync script.\n' + source.read_bytes()
if args.check:
    if app.read_bytes() != expected:
        parser.exit(1, 'The app and API movement claim policies differ.\n')
else:
    app.write_bytes(expected)
