#!/usr/bin/env bash
# Fails if server.json differs from the given base (default: origin/main) and its version
# is already published to the MCP Registry. Needs git, jq and curl; run it from the
# repository root.
#
# Merging a change to server.json publishes it, and the registry accepts each version only
# once, so ask the registry rather than compare with the base: that also catches a revert
# to an older published version. A lower unpublished version passes, but the registry
# won't mark it latest.
set -euo pipefail

base="${1:-origin/main}"

if git diff --quiet "$base" -- server.json; then
  echo "server.json is unchanged from $base."
  exit 0
fi

name="$(jq -r .name server.json)"
version="$(jq -r .version server.json)"
url="https://registry.modelcontextprotocol.io/v0/servers/$(jq -rn --arg s "$name" '$s|@uri')/versions/$(jq -rn --arg s "$version" '$s|@uri')"
status="$(curl --silent --output /dev/null --write-out '%{http_code}' --max-time 30 "$url" || true)"

case "$status" in
  404)
    echo "$name $version isn't published yet."
    ;;
  200)
    echo "::error file=server.json::$name $version is already published to the MCP Registry, which accepts each version once. Change version to one it doesn't have."
    exit 1
    ;;
  *)
    echo "::error file=server.json::Couldn't check whether $name $version is published (HTTP $status from the MCP Registry)."
    exit 1
    ;;
esac
