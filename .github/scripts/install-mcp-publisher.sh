#!/usr/bin/env bash
# Downloads mcp-publisher, verifies its Sigstore signature, and extracts the binary into
# the directory given as the first argument (default: the current directory).
# Needs curl, tar and cosign on PATH.
#
# The only place the mcp-publisher version is pinned. To update it, see
# "Update mcp-publisher" in DEVELOPMENT.md.
set -euo pipefail

MCP_PUBLISHER_VERSION=v1.8.21

dest="${1:-.}"
os="$(uname -s | tr '[:upper:]' '[:lower:]')"
arch="$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/')"
archive="mcp-publisher_${os}_${arch}.tar.gz"
base_url="https://github.com/modelcontextprotocol/registry/releases/download/${MCP_PUBLISHER_VERSION}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

curl --fail --location --silent --show-error --output "$work/$archive" "$base_url/$archive"
curl --fail --location --silent --show-error --output "$work/$archive.sigstore.json" "$base_url/$archive.sigstore.json"

# The registry's release workflow signs each archive, so the certificate must name that
# workflow at this tag.
cosign verify-blob \
  --bundle "$work/$archive.sigstore.json" \
  --certificate-identity "https://github.com/modelcontextprotocol/registry/.github/workflows/release.yml@refs/tags/${MCP_PUBLISHER_VERSION}" \
  --certificate-oidc-issuer "https://token.actions.githubusercontent.com" \
  "$work/$archive"

mkdir -p "$dest"
tar -xzf "$work/$archive" -C "$dest" mcp-publisher
echo "Installed mcp-publisher ${MCP_PUBLISHER_VERSION} to ${dest}/mcp-publisher"
