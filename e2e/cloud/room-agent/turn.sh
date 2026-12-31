#!/bin/sh
# The agent's turn command in e2e/cloud/room-agent-android.sh: no model, no AI account. The daemon hands each chat
# message it accepts to one run of this, as one JSON line on stdin (a room offer arrives this way too, as a control
# event); the line is kept in /plug/turns.jsonl. Room mentions never come here: the daemon answers those by running
# `claude` itself (the stand-in beside this file).
line=$(cat)
printf '%s\n' "$line" >> /plug/turns.jsonl
echo "Stub turn $(wc -l < /plug/turns.jsonl | tr -d ' '): received."
