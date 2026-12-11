#!/bin/bash
# Demo do Mutirão: sobe o servidor, faz login, lista tarefas e gera rascunho de IA (fallback).
set -e
cd "$(dirname "$0")/../server"
npm run build >/dev/null 2>&1
PORT=3001 DATABASE_PATH=/tmp/mutirao-demo.db node dist/index.js &
PID=$!
trap 'kill $PID' EXIT
sleep 2
echo "== saúde =="
curl -s localhost:3001/api/health; echo
TOKEN=$(curl -s -X POST localhost:3001/api/auth/login -H 'Content-Type: application/json' -d '{"email":"sindica@demo.local","password":"demo1234"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")
echo "== tarefas =="
curl -s localhost:3001/api/tasks -H "Authorization: Bearer $TOKEN" | python3 -m json.tool | head -20
echo "== rascunho de IA (fallback, sem chave) =="
curl -s -X POST localhost:3001/api/tasks/1/ai-draft -H "Authorization: Bearer $TOKEN" | python3 -m json.tool | head -20
