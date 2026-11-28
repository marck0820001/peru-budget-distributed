// Package auth provides a small, locally configured administrator session for the TB2 demo.
// It is intentionally not a replacement for production identity management.
package auth

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

const cookieName = "perubudget_tb2_session"
const sessionTTL = 4 * time.Hour

type Manager struct {
	user     string
	passHash [32]byte
	key      []byte
}

type identity struct {
	User    string `json:"user"`
	Expires int64  `json:"exp"`
	Nonce   string `json:"nonce"`
}

// New validates configuration without storing the cleartext password in the manager.
func New(user, password, key string) (*Manager, error) {
	if len(user) < 3 || len(user) > 64 || strings.TrimSpace(user) != user || strings.ContainsAny(user, " \t\r\n") {
		return nil, errors.New("TB2_AUTH_USER debe tener 3-64 caracteres sin espacios")
	}
	if len(password) < 12 {
		return nil, errors.New("TB2_AUTH_PASS requiere al menos 12 caracteres")
	}
	if len(key) < 32 {
		return nil, errors.New("TB2_SESSION_KEY requiere al menos 32 caracteres")
	}
	return &Manager{user: user, passHash: sha256.Sum256([]byte(password)), key: []byte(key)}, nil
}

// FromEnv returns nil when TB2 authentication was not configured (legacy PC4 compatibility).
func FromEnv() (*Manager, error) {
	u, p, k := os.Getenv("TB2_AUTH_USER"), os.Getenv("TB2_AUTH_PASS"), os.Getenv("TB2_SESSION_KEY")
	if u == "" && p == "" && k == "" {
		return nil, nil
	}
	return New(u, p, k)
}

func (m *Manager) sign(payload string) string {
	h := hmac.New(sha256.New, m.key)
	_, _ = h.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(h.Sum(nil))
}
func (m *Manager) issue(now time.Time) (string, error) {
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return "", err
	}
	raw, err := json.Marshal(identity{User: m.user, Expires: now.Add(sessionTTL).Unix(), Nonce: hex.EncodeToString(nonce[:])})
	if err != nil {
		return "", err
	}
	payload := base64.RawURLEncoding.EncodeToString(raw)
	return payload + "." + m.sign(payload), nil
}
func (m *Manager) valid(token string, now time.Time) bool {
	parts := strings.Split(token, ".")
	if len(parts) != 2 || len(token) > 1024 {
		return false
	}
	provided, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return false
	}
	expected, err := base64.RawURLEncoding.DecodeString(m.sign(parts[0]))
	if err != nil || !hmac.Equal(provided, expected) {
		return false
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil || len(raw) > 512 {
		return false
	}
	var value identity
	if json.Unmarshal(raw, &value) != nil {
		return false
	}
	return value.User == m.user && value.Expires > now.Unix() && value.Expires <= now.Add(sessionTTL).Unix()+60 && len(value.Nonce) == 32
}
func (m *Manager) Authenticated(r *http.Request) bool {
	c, err := r.Cookie(cookieName)
	return err == nil && m.valid(c.Value, time.Now())
}
func jsonResponse(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func cookieSecure(r *http.Request) bool {
	return r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}
func (m *Manager) login(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 2048)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	var credentials struct {
		User     string `json:"username"`
		Password string `json:"password"`
	}
	if err := dec.Decode(&credentials); err != nil {
		jsonResponse(w, 400, map[string]string{"error": "credenciales JSON inválidas"})
		return
	}
	var extra any
	if err := dec.Decode(&extra); err != io.EOF {
		jsonResponse(w, 400, map[string]string{"error": "se requiere un solo objeto JSON"})
		return
	}
	entered := sha256.Sum256([]byte(credentials.Password))
	if subtle.ConstantTimeCompare(entered[:], m.passHash[:]) != 1 || subtle.ConstantTimeCompare([]byte(credentials.User), []byte(m.user)) != 1 {
		jsonResponse(w, 401, map[string]string{"error": "usuario o contraseña incorrectos"})
		return
	}
	token, err := m.issue(time.Now())
	if err != nil {
		jsonResponse(w, 500, map[string]string{"error": "no se pudo iniciar sesión"})
		return
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: token, Path: "/", MaxAge: int(sessionTTL.Seconds()), HttpOnly: true, Secure: cookieSecure(r), SameSite: http.SameSiteStrictMode})
	jsonResponse(w, 200, map[string]any{"authenticated": true, "user": m.user, "role": "admin"})
}
func (m *Manager) me(w http.ResponseWriter, r *http.Request) {
	if m.Authenticated(r) {
		jsonResponse(w, 200, map[string]any{"authenticated": true, "user": m.user, "role": "admin"})
		return
	}
	jsonResponse(w, 200, map[string]any{"authenticated": false})
}
func (m *Manager) logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: "", Path: "/", MaxAge: -1, HttpOnly: true, Secure: cookieSecure(r), SameSite: http.SameSiteStrictMode})
	jsonResponse(w, 200, map[string]any{"authenticated": false})
}
func (m *Manager) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/v1/auth/me", m.me)
	mux.HandleFunc("POST /api/v1/auth/login", m.login)
	mux.HandleFunc("POST /api/v1/auth/logout", m.logout)
}

// Protect secures mutating ML training and administrator metrics; read-only analysis remains public.
func (m *Manager) Protect(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		restricted := (r.URL.Path == "/api/v1/train" && r.Method == http.MethodPost) || (r.URL.Path == "/api/v1/admin/metrics" && r.Method == http.MethodGet)
		if restricted && !m.Authenticated(r) {
			jsonResponse(w, 401, map[string]string{"error": "inicia sesión para realizar esta operación"})
			return
		}
		next.ServeHTTP(w, r)
	})
}
