package auth

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestLoginCookieAndGuard(t *testing.T) {
	m, e := New("admin", "secure-demo-passphrase-123", "long-random-test-signing-key-1234567890")
	if e != nil {
		t.Fatal(e)
	}
	mux := http.NewServeMux()
	m.Register(mux)
	mux.HandleFunc("POST /api/v1/train", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(202) })
	mux.HandleFunc("GET /api/v1/admin/metrics", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(200) })
	handler := m.Protect(mux)
	request := func(method, url, body string, cookie *http.Cookie) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, url, strings.NewReader(body))
		if cookie != nil {
			req.AddCookie(cookie)
		}
		resp := httptest.NewRecorder()
		handler.ServeHTTP(resp, req)
		return resp
	}
	if r := request("POST", "/api/v1/train", "", nil); r.Code != 401 {
		t.Fatalf("train anonymous status %d", r.Code)
	}
	if r := request("GET", "/api/v1/admin/metrics", "", nil); r.Code != 401 {
		t.Fatalf("metrics anonymous status %d", r.Code)
	}
	if r := request("POST", "/api/v1/auth/login", `{"username":"admin","password":"bad"}`, nil); r.Code != 401 {
		t.Fatalf("invalid credentials %d", r.Code)
	}
	r := request("POST", "/api/v1/auth/login", `{"username":"admin","password":"secure-demo-passphrase-123"}`, nil)
	if r.Code != 200 {
		t.Fatalf("login %d: %s", r.Code, r.Body.String())
	}
	cookies := r.Result().Cookies()
	if len(cookies) != 1 || !cookies[0].HttpOnly || cookies[0].SameSite != http.SameSiteStrictMode {
		t.Fatal("cookie attributes invalid")
	}
	if x := request("POST", "/api/v1/train", "", cookies[0]); x.Code != 202 {
		t.Fatalf("training after auth %d", x.Code)
	}
	if x := request("GET", "/api/v1/admin/metrics", "", cookies[0]); x.Code != 200 {
		t.Fatalf("metrics after auth %d", x.Code)
	}
	var me struct {
		Authenticated bool `json:"authenticated"`
	}
	_ = json.Unmarshal(request("GET", "/api/v1/auth/me", "", cookies[0]).Body.Bytes(), &me)
	if !me.Authenticated {
		t.Fatal("session not recognized")
	}
	tampered := *cookies[0]
	tampered.Value += "x"
	if x := request("POST", "/api/v1/train", "", &tampered); x.Code != 401 {
		t.Fatal("tampering accepted")
	}
	if x := request("POST", "/api/v1/auth/logout", "", cookies[0]); x.Code != 200 || len(x.Result().Cookies()) == 0 {
		t.Fatal("logout failed")
	}
	if !m.valid(cookies[0].Value, time.Now()) {
		t.Fatal("new token invalid")
	}
	if m.valid(cookies[0].Value, time.Now().Add(5*time.Hour)) {
		t.Fatal("expired token accepted")
	}
}
func TestBadConfiguration(t *testing.T) {
	if _, err := New("a", "short", "short"); err == nil {
		t.Fatal("accepted insecure config")
	}
}
