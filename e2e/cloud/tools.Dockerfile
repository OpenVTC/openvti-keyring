# The HCP job's tools image (hcp-android.sh): the plugin's released Linux binary needs libdbus-1 to load (it keeps its
# keys in files here, VTI_SECURE_STORE=file), and tesseract reads the system prompt's title off the emulator's own
# screenshot, which the secure prompt keeps out of screencap and UiAutomator. Built in the job; nothing is pushed.
FROM ubuntu:24.04
RUN apt-get update \
 && apt-get install -y --no-install-recommends libdbus-1-3 ca-certificates tesseract-ocr tesseract-ocr-eng \
 && rm -rf /var/lib/apt/lists/*
