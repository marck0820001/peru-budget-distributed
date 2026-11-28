// Package observability exposes measured API-process metrics without claiming node-CPU telemetry.
package observability

import (
	"encoding/json"
	"math"
	"net/http"
	"runtime"
	"sort"
	"sync"
	"time"
)

const capacity = 512

type Metrics struct {
	started   time.Time
	mu        sync.Mutex
	latencies [capacity]float64
	count     int
	cursor    int
	requests  uint64
	errors    uint64
}

type recorder struct {
	http.ResponseWriter
	status int
}

func (r *recorder) WriteHeader(status int) {
	if r.status != 0 {
		return
	}
	r.status = status
	r.ResponseWriter.WriteHeader(status)
}
func (r *recorder) Write(b []byte) (int, error) {
	if r.status == 0 {
		r.WriteHeader(http.StatusOK)
	}
	return r.ResponseWriter.Write(b)
}
func New() *Metrics { return &Metrics{started: time.Now()} }
func (m *Metrics) record(ms float64, status int) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.latencies[m.cursor] = ms
	m.cursor = (m.cursor + 1) % capacity
	if m.count < capacity {
		m.count++
	}
	m.requests++
	if status >= 400 {
		m.errors++
	}
}
func (m *Metrics) Wrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		rec := &recorder{ResponseWriter: w}
		next.ServeHTTP(rec, r)
		if rec.status == 0 {
			rec.status = http.StatusOK
		}
		m.record(float64(time.Since(start).Microseconds())/1000, rec.status)
	})
}
func percentile(sorted []float64, fraction float64) float64 {
	if len(sorted) == 0 {
		return 0
	}
	at := int(math.Ceil(float64(len(sorted))*fraction)) - 1
	if at < 0 {
		at = 0
	}
	return sorted[at]
}
func (m *Metrics) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	m.mu.Lock()
	values := make([]float64, m.count)
	copy(values, m.latencies[:m.count])
	requests, errs := m.requests, m.errors
	m.mu.Unlock()
	sort.Float64s(values)
	var mem runtime.MemStats
	runtime.ReadMemStats(&mem)
	stats := map[string]any{
		"source": "api-go-process", "note": "Memoria y goroutines pertenecen a API Go, no a los nodos TCP. Latencia: últimas 512 respuestas HTTP.",
		"uptime_seconds":      int(time.Since(m.started).Seconds()),
		"go_goroutines":       runtime.NumGoroutine(),
		"memory_alloc_mib":    math.Round(float64(mem.Alloc)/1048576*100) / 100,
		"memory_sys_mib":      math.Round(float64(mem.Sys)/1048576*100) / 100,
		"http_requests_total": requests,
		"http_errors_total":   errs,
		"http_sample_size":    len(values),
		"http_median_ms":      percentile(values, 0.5),
		"http_p95_ms":         percentile(values, 0.95),
		"http_max_ms":         percentile(values, 1),
		"measured_at":         time.Now().UTC().Format(time.RFC3339),
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(stats)
}
func (m *Metrics) Register(mux *http.ServeMux) { mux.Handle("GET /api/v1/admin/metrics", m) }
