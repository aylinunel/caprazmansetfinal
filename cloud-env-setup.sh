#!/bin/bash
# Cloud environment setup script: installs Claude Code skills + tools.
# Every step is guarded so a failure never blocks the session from starting.

S=~/.claude/skills
SRC=~/skill-src
mkdir -p "$S" "$SRC"

# Shallow, sparse clone of one folder from a GitHub repo, pinned to a reviewed commit
# (these files become agent instructions, so never take whatever HEAD is today)
fetch() { # fetch owner/repo path sha
  d="$SRC/${1#*/}"
  [ -d "$d" ] || git clone -q --depth 1 --filter=blob:none --sparse --no-checkout "https://github.com/$1" "$d"
  git -C "$d" fetch -q --depth 1 origin "$3" && git -C "$d" checkout -q "$3" &&
  git -C "$d" sparse-checkout add "$2"
}

# 1. graphify (CLI + skill)
uv tool install graphifyy==0.9.129 || true
fetch Graphify-Labs/graphify graphify 10e7522ede1b4ddd1421bdc6c710988dfe9bc35a && {
  mkdir -p "$S/graphify"
  cp "$SRC/graphify/graphify/skill.md" "$S/graphify/SKILL.md"
  cp -r "$SRC/graphify/graphify/skills/claude/references" "$S/graphify/"
} || true

# 2. karpathy-guidelines: comes from the account's anthropic-skills, nothing to install

# 3. ponytail
fetch DietrichGebert/ponytail skills 386199a97450e45314772049c268b9a7f1312380 && cp -r "$SRC/ponytail/skills/"* "$S/" || true

# 4. background coding agent
fetch openclaw/openclaw skills/coding-agent 025f53eaca93ce89136c9793a34b0b92601755fb && cp -r "$SRC/openclaw/skills/coding-agent" "$S/" || true

# 5. prompt optimizer
fetch affaan-m/ecc skills/prompt-optimizer 4adeee6732a12d1540f49a4d50a38ce8c97f9a53 && cp -r "$SRC/ecc/skills/prompt-optimizer" "$S/" || true

# 6. OpenSpec CLI
npm install -g @fission-ai/openspec@2.3.0 || true

# Tell Claude Code when to use them
grep -q "Skills to use on every task" ~/.claude/CLAUDE.md 2>/dev/null || cat >> ~/.claude/CLAUDE.md <<'EOF'

## Skills to use on every task
- `graphify` for codebase/architecture questions (query graphify-out/ first when it exists).
- `ponytail` on every coding task; `ponytail-review`/`-audit`/`-debt` as needed.
- `anthropic-skills:karpathy-guidelines` when writing or reviewing code.
- `coding-agent` for long-running background coding work.
- `prompt-optimizer` when writing or improving prompts.
- OpenSpec (`openspec` CLI) for spec-driven changes: proposal before implementation.
EOF

exit 0
