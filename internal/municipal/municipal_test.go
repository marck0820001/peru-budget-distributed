package municipal

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

func loadTestService(t *testing.T) *Service {
	t.Helper()
	s, err := Load(filepath.Join("..", "..", "data", "samples", "tb2", "municipal_profiles.json"))
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestMunicipalDatasetIntegrity(t *testing.T) {
	s := loadTestService(t)
	if len(s.profiles) != 3783 || s.model.K != 3 || s.model.Seed != 42 || s.model.Iterations != 54 {
		t.Fatalf("metadatos inesperados: %+v", s.model)
	}
	counts := map[int]int{}
	for _, p := range s.profiles {
		counts[p.Cluster]++
	}
	for c, n := range []int{2131, 761, 891} {
		if counts[c] != n {
			t.Fatalf("cluster %d: %d", c, counts[c])
		}
	}
}

func TestMunicipalEndpoints(t *testing.T) {
	s := loadTestService(t)
	mux := http.NewServeMux()
	s.Register(mux)
	for _, uri := range []string{"/api/v1/municipal/summary", "/api/v1/municipal/profiles?year=2025&department=AMAZONAS&limit=5", "/api/v1/municipal/profiles?cluster=0&limit=20"} {
		rr := httptest.NewRecorder()
		mux.ServeHTTP(rr, httptest.NewRequest("GET", uri, nil))
		if rr.Code != 200 {
			t.Fatalf("%s: %d %s", uri, rr.Code, rr.Body.String())
		}
	}
	rr := httptest.NewRecorder()
	mux.ServeHTTP(rr, httptest.NewRequest("GET", "/api/v1/municipal/profiles?limit=101", nil))
	if rr.Code != 400 {
		t.Fatalf("filtro inválido obtuvo %d", rr.Code)
	}
}

func TestSimulationMatchesOriginalMunicipalAssignment(t *testing.T) {
	s := loadTestService(t)
	mux := http.NewServeMux()
	s.Register(mux)
	// Use an original eligible municipal profile, whose six features are reproduced
	// from the same raw MEF inputs and the saved robust scaler.
	p := s.profiles[0]
	input := map[string]float64{"pia": p.PIA, "pim": p.PIM, "devengado": p.Devengado, "project_share": p.ProjectShare, "q4_share": p.Q4Share, "monthly_cv": p.MonthlyCV}
	b, _ := json.Marshal(input)
	rr := httptest.NewRecorder()
	mux.ServeHTTP(rr, httptest.NewRequest("POST", "/api/v1/municipal/simulate", bytes.NewReader(b)))
	if rr.Code != 200 {
		t.Fatalf("http %d: %s", rr.Code, rr.Body.String())
	}
	var result struct {
		Cluster  Cluster `json:"cluster"`
		Scenario bool    `json:"scenario"`
	}
	if err := json.Unmarshal(rr.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if result.Cluster.ID != p.Cluster || !result.Scenario {
		t.Fatalf("classificación esperada C%d, recibida C%d", p.Cluster, result.Cluster.ID)
	}
}

func TestRejectBadScenario(t *testing.T) {
	s := loadTestService(t)
	mux := http.NewServeMux()
	s.Register(mux)
	cases := []string{`{}`, `{"pia":0,"pim":0,"devengado":100,"project_share":0,"q4_share":0,"monthly_cv":1}`, `{"pia":1,"pim":2,"devengado":1,"project_share":0.2,"q4_share":0.3,"monthly_cv":0.5,"random":42}`}
	for _, body := range cases {
		rr := httptest.NewRecorder()
		mux.ServeHTTP(rr, httptest.NewRequest("POST", "/api/v1/municipal/simulate", bytes.NewBufferString(body)))
		if rr.Code != 400 {
			t.Fatalf("aceptó escenario inválido %s: %d", body, rr.Code)
		}
	}
}
