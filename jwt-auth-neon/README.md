# 🔐 JWT Auth con Refresh Tokens — Neon PostgreSQL

Sistema de autenticación seguro con Node.js, Express y PostgreSQL (Neon), implementando JWT de corta duración y Refresh Tokens con rotación.

---

## 📋 Características

- ✅ Registro y login de usuarios
- ✅ Contraseñas hasheadas con **bcrypt** (factor 10)
- ✅ **Access Token JWT** de 15 minutos
- ✅ **Refresh Token** de 7 días, almacenado en cookie HTTP-only
- ✅ **Rotación de tokens**: cada refresh genera un nuevo par
- ✅ Hash SHA-256 del refresh token en la base de datos (no se guarda en crudo)
- ✅ Logout que revoca el token en la BD
- ✅ Rutas protegidas con middleware JWT
- ✅ Visualización de sesiones activas por usuario

---

## 🏗️ Estructura del proyecto

```
jwt-auth-neon/
├── server.js              # Punto de entrada
├── .env.example           # Variables de entorno (plantilla)
├── config/
│   └── db.js              # Conexión a Neon + creación de tablas
├── middleware/
│   └── auth.js            # Middleware de verificación JWT
├── routes/
│   ├── auth.js            # /register /login /refresh /logout
│   └── profile.js         # /me /sessions (rutas protegidas)
└── utils/
    └── tokens.js          # Funciones para firmar, guardar y rotar tokens
```

---

## ⚙️ Configuración

### 1. Clonar e instalar dependencias

```bash
git clone <tu-repo>
cd jwt-auth-neon
npm install
```

### 2. Configurar variables de entorno

Copia el archivo de ejemplo y edítalo:

```bash
cp .env.example .env
```

Edita `.env` con tus valores reales:

```env
DATABASE_URL=postgresql://user:password@ep-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=un_secreto_muy_largo_y_aleatorio_aqui
REFRESH_TOKEN_SECRET=otro_secreto_diferente_y_largo_aqui
PORT=5000
NODE_ENV=development
```

> 💡 Obtén el `DATABASE_URL` desde [console.neon.tech](https://console.neon.tech) → tu proyecto → **Connection Details**

### 3. Iniciar el servidor

```bash
# Producción
npm start

# Desarrollo (con auto-recarga)
npm run dev
```

Las tablas se crean automáticamente en Neon al arrancar.

---

## 🗄️ Esquema de base de datos

### Tabla `users`

| Columna      | Tipo         | Descripción                   |
|--------------|--------------|-------------------------------|
| `id`         | UUID (PK)    | Generado automáticamente      |
| `username`   | VARCHAR(50)  | Único                         |
| `email`      | VARCHAR(255) | Único                         |
| `password`   | VARCHAR(255) | Hash bcrypt                   |
| `created_at` | TIMESTAMP    | Fecha de registro             |

### Tabla `refresh_tokens`

| Columna       | Tipo         | Descripción                        |
|---------------|--------------|------------------------------------|
| `id`          | UUID (PK)    | Generado automáticamente           |
| `user_id`     | UUID (FK)    | Referencia a `users`               |
| `token_hash`  | VARCHAR(64)  | SHA-256 del refresh token          |
| `jti`         | VARCHAR(32)  | Identificador único del token      |
| `expires_at`  | TIMESTAMP    | Cuándo vence                       |
| `revoked_at`  | TIMESTAMP    | Cuándo fue revocado (null = activo)|
| `replaced_by` | VARCHAR(32)  | jti del token que lo reemplazó     |
| `ip`          | VARCHAR(45)  | IP del dispositivo                 |
| `user_agent`  | TEXT         | Navegador/dispositivo              |
| `created_at`  | TIMESTAMP    | Fecha de creación                  |

---

## 🔌 Endpoints

### `POST /api/auth/register`

Registra un nuevo usuario.

**Body:**
```json
{
  "username": "john",
  "email": "john@example.com",
  "password": "mipassword123"
}
```

**Respuesta 201:**
```json
{
  "message": "User registered successfully",
  "user": { "id": "...", "username": "john", "email": "john@example.com" }
}
```

---

### `POST /api/auth/login`

Autentica al usuario. Devuelve un access token y setea una cookie con el refresh token.

**Body:**
```json
{
  "email": "john@example.com",
  "password": "mipassword123"
}
```

**Respuesta 200:**
```json
{
  "message": "Login successful",
  "accessToken": "eyJhbGci...",
  "user": { "id": "...", "username": "john", "email": "john@example.com" }
}
```

> La cookie `refresh_token` se setea automáticamente (HTTP-only, path: `/api/auth/refresh`).

---

### `POST /api/auth/refresh`

Genera un nuevo access token usando el refresh token de la cookie. El refresh token anterior queda revocado (rotación).

**No requiere body.** La cookie se envía automáticamente.

**Respuesta 200:**
```json
{
  "accessToken": "eyJhbGci..."
}
```

---

### `POST /api/auth/logout`

Revoca el refresh token actual y limpia la cookie.

**Respuesta 200:**
```json
{
  "message": "Logged out successfully"
}
```

---

### `GET /api/profile/me` 🔒

Devuelve el perfil del usuario autenticado.

**Header requerido:**
```
Authorization: Bearer <accessToken>
```

**Respuesta 200:**
```json
{
  "user": { "id": "...", "username": "john", "email": "john@example.com", "created_at": "..." }
}
```

---

### `GET /api/profile/sessions` 🔒

Lista las últimas 10 sesiones (tokens de refresh) del usuario.

**Header requerido:**
```
Authorization: Bearer <accessToken>
```

---

## 🔒 Flujo de seguridad

```
Usuario inicia sesión
        │
        ▼
Servidor genera:
  - Access Token (JWT, 15 min) ──────────────► Cliente guarda en memoria
  - Refresh Token (JWT, 7 días) ─────────────► Cookie HTTP-only
        │
        ▼
Cliente hace request con Access Token en header
        │
        ▼
Token expira a los 15 min
        │
        ▼
Cliente llama /api/auth/refresh (cookie enviada automáticamente)
        │
        ▼
Servidor valida, revoca el token viejo, emite nuevo par (ROTACIÓN)
        │
        ▼
Cliente recibe nuevo Access Token → continúa usando la app
```

---

## 🛡️ Medidas de seguridad implementadas

| Medida | Descripción |
|--------|-------------|
| **bcrypt (factor 10)** | Contraseñas nunca se guardan en texto plano |
| **Access Token corto** | Expira en 15 min, limita ventana de abuso si es robado |
| **Refresh Token en cookie HTTP-only** | JavaScript del frontend no puede leerlo (protege de XSS) |
| **Hash SHA-256 en BD** | Aunque la BD se filtre, el token crudo no se expone |
| **Rotación en cada refresh** | Un token viejo robado queda inválido después del siguiente refresh |
| **Secrets separados** | JWT_SECRET ≠ REFRESH_TOKEN_SECRET |
| **sameSite: strict** | Reduce riesgo de CSRF |
| **Registro de IP y User-Agent** | Permite detectar sesiones sospechosas |

---

## 🧪 Prueba con Postman o curl

### Registrar usuario
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","email":"test@test.com","password":"password123"}'
```

### Login
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{"email":"test@test.com","password":"password123"}'
```

### Perfil protegido
```bash
curl http://localhost:5000/api/profile/me \
  -H "Authorization: Bearer TU_ACCESS_TOKEN"
```

### Refresh
```bash
curl -X POST http://localhost:5000/api/auth/refresh \
  -b cookies.txt \
  -c cookies.txt
```

### Logout
```bash
curl -X POST http://localhost:5000/api/auth/logout \
  -b cookies.txt
```

---

## 📚 Referencias

- [freeCodeCamp — How to Build a Secure Authentication System with JWT and Refresh Tokens](https://www.freecodecamp.org/news/how-to-build-a-secure-authentication-system-with-jwt-and-refresh-tokens/)
- [jsonwebtoken docs](https://www.npmjs.com/package/jsonwebtoken)
- [Neon PostgreSQL](https://neon.tech/docs)
- [bcryptjs](https://www.npmjs.com/package/bcryptjs)
