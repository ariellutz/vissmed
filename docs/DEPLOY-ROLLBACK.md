# Estratégia de Deploy e Rollback — Vissmed

## 1. Pré-Deploy Checklist

- [ ] Backup do banco de dados (`scripts/backup.sh`)
- [ ] Verificar feature flags (`GET /api/master/feature-flags`)
- [ ] Verificar `/healthz` e `/readyz` no ambiente atual
- [ ] Confirmar que `/metrics/prometheus` está respondendo
- [ ] Revisar migrations pendentes (`npx drizzle-kit push`)

## 2. Estratégia de Deploy

### 2.1 Deploy com Feature Flags (Canary)

1. Ativar `maintenanceMode` via API master:
   ```
   PUT /api/master/feature-flags
   { "key": "maintenanceMode", "value": true }
   ```
2. Executar deploy (Replit Deployments)
3. Verificar health checks (`/healthz`, `/readyz`)
4. Desativar `maintenanceMode`:
   ```
   PUT /api/master/feature-flags
   { "key": "maintenanceMode", "value": false }
   ```

### 2.2 Deploy de Features Individuais

Usar feature flags para ativar/desativar funcionalidades sem redeploy:

| Flag | Efeito |
|------|--------|
| `maintenanceMode` | Bloqueia todas as APIs (exceto auth e master) |
| `disableAi` | Desabilita endpoints de IA |
| `disableWhatsapp` | Desabilita notificações WhatsApp |
| `disablePublicBooking` | Desabilita agendamento online público |
| `maxRequestsPerMinute` | Limite global de requisições |

## 3. Rollback

### 3.1 Rollback via Feature Flags (sem redeploy)

Se uma feature específica causar problemas:
```
PUT /api/master/feature-flags
{ "key": "disableAi", "value": true }
```

Para desabilitar tudo e investigar:
```
PUT /api/master/feature-flags
{ "key": "maintenanceMode", "value": true }
```

### 3.2 Rollback via Replit Checkpoints

1. Acessar o painel do Replit
2. Selecionar checkpoint anterior estável
3. Restaurar (código + banco serão revertidos)

### 3.3 Rollback de Banco de Dados

Se houver corrupção de dados:
```bash
# Listar backups disponíveis
ls -la /tmp/vissmed-backups/

# Restaurar (requer confirmação interativa)
bash scripts/restore.sh /tmp/vissmed-backups/vissmed_backup_YYYYMMDD_HHMMSS.sql.gz
```

### 3.4 Reset de Feature Flags

Se os flags estiverem em estado inconsistente:
```
POST /api/master/feature-flags/reset
```

## 4. Monitoramento Pós-Deploy

### 4.1 Verificações Imediatas (primeiros 5 min)
- `GET /healthz` → deve retornar 200
- `GET /readyz` → deve retornar 200
- `GET /metrics` → verificar error rates
- `GET /metrics/prometheus` → exportar para Grafana/Prometheus

### 4.2 Alertas Automáticos

O sistema envia alertas via webhook (`ALERT_WEBHOOK_URL`) para:
- **SUSPICIOUS_ACCESS**: ≥5 acessos suspeitos/min (possível IDOR)
- **HIGH_ERROR_RATE**: ≥50% de erros em qualquer rota
- **READINESS_FAILURE**: `/readyz` retornando erro

Configurar `ALERT_WEBHOOK_URL` com URL do Slack ou Discord.

### 4.3 Rate Limiting Ativo

| Limiter | Escopo | Limite |
|---------|--------|--------|
| `globalApiLimiter` | IP | 100 req/15min |
| `clinicLimiter` | clinicId | 300 req/min |
| `apiV1Limiter` | API key | 100 req/15min |
| `apiV1WriteLimiter` | API key (POST/PUT/PATCH/DELETE) | 30 req/min |
| `publicLimiter` | IP | 30 req/15min |
| `aiLimiter` | clinicId | 20 req/min |

## 5. Contatos de Emergência

- Webhook de alertas: configurar via `ALERT_WEBHOOK_URL`
- Logs estruturados: `server/logger.ts` (JSON em produção)
- Audit trail: tabela `audit_logs` (LGPD compliance)
