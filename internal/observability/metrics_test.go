package observability

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
)

func TestMeasuredRequests(t *testing.T) {
	m := New()
	handler := m.Wrap(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/bad" {
			http.Error(w, "bad", 500)
			return
		}
		w.WriteHeader(200)
	}))
	var wg sync.WaitGroup
	for i := 0; i < 25; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			path := "/ok"
			if i == 0 {
				path = "/bad"
			}
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, httptest.NewRequest("GET", path, nil))
		}(i)
	}
	wg.Wait()
	rec := httptest.NewRecorder()
	m.ServeHTTP(rec, httptest.NewRequest("GET", "/api/v1/admin/metrics", nil))
	var data map[string]any
	if e := json.Unmarshal(rec.Body.Bytes(), &data); e != nil {
		t.Fatal(e)
	}
	if data["http_requests_total"] != float64(25) || data["http_errors_total"] != float64(1) {
		t.Fatalf("wrong totals %#v", data)
	}
	if data["http_p95_ms"].(float64) < 0 || data["go_goroutines"].(float64) < 1 {
		t.Fatal("invalid metrics")
	}
}
