#!/usr/bin/env bash
set -euo pipefail

while getopts k:h:s: flag; do
    case "$flag" in
        k) key=$OPTARG ;;
        h) hostname=$OPTARG ;;
        s) service=$OPTARG ;;
    esac
done

if [[ -z "${key:-}" || -z "${hostname:-}" || -z "${service:-}" ]]; then
    printf "\nMissing required parameter.\n"
    printf "  syntax: deployService.sh -k <pem key file> -h <hostname> -s <service>\n\n"
    exit 1
fi

if [[ ! "$service" =~ ^[A-Za-z0-9][A-Za-z0-9_-]*$ ]]; then
    printf "Invalid service name: use letters, numbers, hyphens, and underscores.\n" >&2
    exit 1
fi

if [[ ! -f "$key" ]]; then
    printf "SSH key file not found: %s\n" "$key" >&2
    exit 1
fi

project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
if [[ ! -f "$project_dir/service/dbConfig.json" ]]; then
    printf "MongoDB credentials file not found: service/dbConfig.json\n" >&2
    exit 1
fi

cd "$project_dir"

printf "\n----> Deploying %s to %s\n" "$service" "$hostname"
printf "\n----> Build the distribution package\n"
npm ci
npm run build

if [[ ! -d dist ]]; then
    printf "Frontend build did not produce dist/.\n" >&2
    exit 1
fi

staging_dir="$(mktemp -d "${TMPDIR:-/tmp}/startup-service.XXXXXX")"
trap 'rm -rf -- "$staging_dir"' EXIT
mkdir -p "$staging_dir/public"
cp -R dist/. "$staging_dir/public/"
cp service/index.js service/database.js service/peerProxy.js service/isValidIsoDate.js \
    service/package.json service/package-lock.json "$staging_dir/"
cp service/dbConfig.json "$staging_dir/"

printf "\n----> Replace the service files on the target\n"
ssh -i "$key" "ubuntu@$hostname" \
    "rm -rf -- 'services/$service' && mkdir -p -- 'services/$service'"

printf "\n----> Copy the distribution package to the target\n"
scp -r -i "$key" "$staging_dir/." "ubuntu@$hostname:services/$service"

printf "\n----> Install dependencies and restart the service\n"
ssh -i "$key" "ubuntu@$hostname" \
    "cd 'services/$service' && npm ci && pm2 restart '$service'"

printf "\n----> Deployment complete\n"
