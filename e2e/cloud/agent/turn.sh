#!/bin/sh
# The agent's turn command in e2e/cloud/agent-android.sh: no model, no AI account. The daemon hands each message it
# accepts to one run of this, as one JSON line on stdin; the line is kept in /plug/turns.jsonl and the answer, on
# stdout, goes back to the phone as the agent's reply. It tests delivery, not answers.
line=$(cat)
printf '%s\n' "$line" >> /plug/turns.jsonl
echo "Stub turn $(wc -l < /plug/turns.jsonl | tr -d ' '): received."
