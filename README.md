# 📊 evaldiff

**1-second local LLM eval & benchmark diff CLI — compare baseline vs. candidate JSON/JSONL eval runs to catch accuracy regressions, latency/token spikes, and newly broken cases before merging prompt or model changes.**

[![CI](https://github.com/farryq/evaldiff/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/evaldiff/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node >= 20](https://img.shields.io/badge/Node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)

## Quick Start

```bash
# Preview immediately with built-in demo runs
npx @farryq/evaldiff --demo

# Compare two JSON/JSONL eval files & fail CI on any regression
npx @farryq/evaldiff baseline.jsonl candidate.jsonl --fail-on-regression

# Export PR-ready Markdown or standalone dark-mode HTML
npx @farryq/evaldiff baseline.jsonl candidate.jsonl --format markdown
npx @farryq/evaldiff baseline.jsonl candidate.jsonl --format html --out eval-diff.html
```

## License

[MIT](LICENSE) © 2026 evaldiff contributors
