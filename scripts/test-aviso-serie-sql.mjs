// Confere (estaticamente) que a migration de aviso único para série compartilhada mantém as garantias combinadas.
// O comportamento real foi validado em transação revertida no banco (ver PR).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sql = readFileSync(new URL('../supabase/migrations/20261212100000_aviso_serie_compartilhada.sql', import.meta.url), 'utf8')
const api = readFileSync(new URL('../src/api.ts', import.meta.url), 'utf8')

assert.match(sql, /planner\.sem_aviso', '1'/, 'criar_compartilhada_rec liga a flag sem_aviso')
assert.match(sql, /current_setting\('planner\.sem_aviso', true\), ''\) <> '1'/, 'criar_compartilhada só avisa sem a flag (avulsa continua avisando)')
assert.match(sql, /on conflict do nothing/, 'aviso da série é único por pessoa')
assert.match(sql, /revoke execute on function public\.avisar_serie_compartilhada from public, anon/)
assert.doesNotMatch(sql, /\bdelete\s+from\b|\btruncate\b|\bdrop\s+table\b/i, 'sem apagar dados existentes')
assert.match(api, /rec\.gerados === 0[\s\S]{0,80}avisar_serie_compartilhada/, 'só a primeira geração da série avisa')
console.log('4 testes aviso-serie-sql ok')
