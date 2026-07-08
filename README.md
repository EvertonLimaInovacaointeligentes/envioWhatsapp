Tudo funcionando:

✅ /health → ok (instantâneo)
✅ /status → logged_in: false (aguardando QR scan)
✅ /login/json → qr_code disponível (instantâneo)
Agora abra no navegador: http://localhost:8000/login

Escaneie o QR Code e teste o envio de mensagem. Com o Baileys 6.6.0 + formato @s.whatsapp.net, o erro "No LID for user" não deve acontecer.

O projeto final usa:

Baileys 6.6.0 — comunicação direta via WebSocket (sem browser)
Express — API HTTP
Docker mínimo — apenas Node.js + git (imagem bem leve)
Sem Chromium — não precisa de browser nenhum

# 📱 WhatsApp Automation API

API REST para envio de mensagens via WhatsApp Web, rodando em container Docker.

Utiliza [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js/) para comunicação direta com o protocolo do WhatsApp — sem automação de browser, rápido e confiável.

---

## 🚀 Como rodar

```bash
docker-compose up --build
```

Após iniciar, acesse `http://localhost:8000/login` para escanear o QR Code.

---

## 📋 Endpoints

### `GET /health`

Health check da API.

**Resposta:**
```json
{
  "status": "ok"
}
```

---

### `GET /login`

Página HTML com o QR Code para autenticação do WhatsApp.

- Se ainda não logou: exibe o QR Code para escanear com o celular
- Se já está logado: exibe mensagem de confirmação

**Como usar:**
1. Abra no navegador: `http://localhost:8000/login`
2. No celular: WhatsApp → Dispositivos conectados → Conectar dispositivo
3. Escaneie o QR Code exibido na tela
4. Aguarde a confirmação automática na página

---

### `GET /login/json`

Retorna o QR Code em formato JSON (para integrações programáticas).

**Resposta (aguardando login):**
```json
{
  "status": "qr_code",
  "qr_base64": "data:image/png;base64,..."
}
```

**Resposta (já logado):**
```json
{
  "status": "logged_in"
}
```

**Resposta (QR ainda não gerado):**
```json
{
  "status": "waiting",
  "message": "QR Code ainda não gerado"
}
```

---

### `GET /status`

Verifica se o WhatsApp está conectado.

**Resposta (desconectado):**
```json
{
  "logged_in": false,
  "user": null
}
```

**Resposta (conectado):**
```json
{
  "logged_in": true,
  "user": {
    "name": "Seu Nome",
    "phone": "5581992316097"
  }
}
```

---

### `POST /send-message`

Envia uma mensagem de texto via WhatsApp.

**Headers:**
```
Content-Type: application/json
```

**Body:**
```json
{
  "to": "5581826777666",
  "message": "Olá, tudo bem?"
}
```

| Campo     | Tipo   | Obrigatório | Descrição                                      |
|-----------|--------|-------------|------------------------------------------------|
| `to`      | string | Sim         | Número com código do país (sem + ou espaços)   |
| `message` | string | Sim         | Texto da mensagem                              |

**Resposta (sucesso):**
```json
{
  "success": true,
  "detail": "Mensagem enviada para 5581992316097",
  "messageId": "true_5581992316097@c.us_3A..."
}
```

**Resposta (não logado):**
```json
{
  "success": false,
  "detail": "WhatsApp não está conectado. Acesse /login primeiro."
}
```

**Resposta (erro):**
```json
{
  "success": false,
  "detail": "mensagem de erro"
}
```

---

### `GET /docs`

Página HTML com documentação básica dos endpoints.

---

## 🔄 Fluxo de uso

```
1. docker-compose up
2. GET /login        → escaneia QR Code
3. GET /status       → confirma logged_in: true
4. POST /send-message → envia mensagens
```

---

## 📁 Estrutura do projeto

```
├── src/
│   └── index.js          # API Express + cliente WhatsApp
├── Dockerfile            # Imagem Docker com Node.js + Chrome
├── docker-compose.yml    # Orquestração do container
├── package.json          # Dependências Node.js
├── entrypoint.sh         # Script de inicialização
└── README.md
```

---

## ⚙️ Configuração

| Variável | Padrão | Descrição            |
|----------|--------|----------------------|
| `PORT`   | `8000` | Porta da API         |

---

## 🐳 Docker

- **Volume `sessions-data`**: persiste a sessão do WhatsApp entre restarts (não precisa escanear QR novamente)
- **`shm_size: 1g`**: memória compartilhada para o Chrome headless

---

## 📝 Exemplos com cURL

**Verificar status:**
```bash
curl http://localhost:8000/status
```

**Enviar mensagem:**
```bash
curl -X POST http://localhost:8000/send-message \
  -H "Content-Type: application/json" \
  -d '{"to": "5581992316097", "message": "Olá, teste!"}'
```

---

## ⚠️ Observações

- O número deve incluir o código do país (55 para Brasil) + DDD + número
- O destinatário precisa ter WhatsApp ativo no número informado
- A sessão fica salva no volume Docker — reiniciar o container não perde o login
- Esta é uma API não-oficial que usa engenharia reversa do WhatsApp Web
